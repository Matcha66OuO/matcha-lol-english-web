#!/usr/bin/env python3
"""Pre-record TOEIC listening audio with free Microsoft Edge Neural TTS.

One MP3 per listening question (Part 2 prompt; Part 3/4 passage), ONE accent
per question. Manifest accents are fixed. New accents rotate over new units (Part 2 items; Part 3/4 passage groups, so the
questions of one set share the same voice plan). Multi-speaker passages use
different voices of the SAME accent per speaker; speaker labels are never
spoken. Resumable: valid existing outputs are skipped.

Usage: /tmp/tts-venv/bin/python scripts/generate-listening-audio.py [--workers 5] [--force]
"""
import argparse, asyncio, hashlib, json, os, random, shutil, subprocess, sys, tempfile
from pathlib import Path



ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUT = ROOT / "public" / "audio" / "listening"
MANIFEST = DATA / "listeningAudioManifest.json"
WORK = Path("/tmp/toeic-tts-gen/work")

VOICES = {
    "US": {"M": "en-US-AndrewNeural", "F": "en-US-AriaNeural"},
    "UK": {"M": "en-GB-RyanNeural", "F": "en-GB-SoniaNeural"},
    "AU": {"M": "en-AU-WilliamNeural", "F": "en-AU-NatashaNeural"},
    "CA": {"M": "en-CA-LiamNeural", "F": "en-CA-ClaraNeural"},
}
ACCENT_ORDER = ["US", "UK", "AU", "CA"]
SEED = "ods-toeic-listening-v1"
LABELS = ["Woman", "Man", "Announcement", "Speaker", "Manager"]
TURN_GAP = 0.32
# The app's Part 3/4 play button speaks "<passage> <question>", so the
# recording does the same: the question follows the passage after a pause.
QUESTION_GAP = 0.8


def h(s: str) -> int:
    return int(hashlib.sha256(f"{SEED}:{s}".encode()).hexdigest()[:12], 16)


def load():
    p2 = json.loads((DATA / "toeicPart2.json").read_text())
    rows = json.loads((DATA / "toeicListeningFoundation.json").read_text()) + \
        json.loads((DATA / "toeicListeningAdvanced.json").read_text())
    base = {(r.get("groupId") or r["id"]): r["passage"] for r in rows if r.get("passage")}
    return p2, rows, base


def split_turns(passage: str):
    """Split a passage into (label, text) turns. A label only counts at the
    start or after sentence punctuation (mirrors src/engine/speech.ts)."""
    import re
    pat = re.compile(r"(^|[.!?]\s+)(" + "|".join(LABELS) + r"):\s*")
    turns, speaker, cursor = [], None, 0
    for m in pat.finditer(passage):
        before = passage[cursor:m.start() + len(m.group(1))].strip()
        if before:
            turns.append((speaker, before))
        speaker = m.group(2)
        cursor = m.end()
    tail = passage[cursor:].strip()
    if tail:
        turns.append((speaker, tail))
    return turns


def assign_accents(p2, base, rows):
    groups = {r["id"]: r.get("groupId") or r["id"] for r in rows}
    units = [("p2", x["id"]) for x in p2] + [("grp", g) for g in sorted(base)]
    manifest = json.loads(MANIFEST.read_text())
    assigned = {}
    for qid, entry in manifest.items():
        key = ("p2", qid) if qid.startswith("p2_") else ("grp", groups.get(qid, qid))
        if assigned.setdefault(key, entry["accent"]) != entry["accent"]:
            raise ValueError(f"Conflicting accents for {key}")
    # Existing files without metadata have no verified voice. Never infer
    # their accent for playback or include them in the new recording queue.
    missing = [key for key in units if key not in assigned]
    for key in missing:
        if (OUT / f"{key[1]}.mp3").exists():
            # Used only for an explicit --force re-recording.
            assigned[key] = ACCENT_ORDER[h(key[1]) % len(ACCENT_ORDER)]
    for i, key in enumerate(key for key in missing if key not in assigned):
        assigned[key] = ACCENT_ORDER[i % len(ACCENT_ORDER)]
    return assigned


def plan_passage(gid, passage, accent):
    turns = split_turns(passage)
    labels = [l for l, _ in turns]
    v = VOICES[accent]
    distinct = []
    for l in labels:
        if l not in distinct:
            distinct.append(l)
    voice_of = {}
    if len(distinct) <= 1:
        l = distinct[0] if distinct else None
        if l == "Woman":
            g = "F"
        elif l in ("Man", "Manager"):
            g = "M"
        else:  # Announcement / Speaker: alternate gender deterministically
            g = "F" if h(gid) % 2 else "M"
        voice_of[l] = v[g]
    else:
        # Two (or more) speakers: Woman -> female, Man -> male, anything
        # else takes the gender not yet used by the other speaker.
        for l in distinct:
            if l == "Woman":
                voice_of[l] = v["F"]
            elif l == "Man":
                voice_of[l] = v["M"]
        for l in distinct:
            if l in voice_of:
                continue
            used = set(voice_of.values())
            if l == "Manager":
                voice_of[l] = v["M"] if v["M"] not in used else v["F"]
            else:
                voice_of[l] = v["F"] if v["F"] not in used else v["M"]
    return [(voice_of[l], text, l) for l, text in turns]


def build_jobs():
    p2, rows, base = load()
    accents = assign_accents(p2, base, rows)
    jobs = {}
    for x in p2:
        accent = accents[("p2", x["id"])]
        g = "F" if h(x["id"]) % 2 else "M"
        jobs[x["id"]] = {"accent": accent, "kind": "part2",
                         "turns": [(VOICES[accent][g], x["question"].strip(), None)]}
    for r in rows:
        gid = r.get("groupId") or r["id"]
        accent = accents[("grp", gid)]
        turns = plan_passage(gid, base[gid], accent)
        turns.append((turns[0][0], r["question"].strip(), "Question"))
        jobs[r["id"]] = {"accent": accent, "kind": "part34", "group": gid, "turns": turns}
    return jobs


def valid(path: Path) -> bool:
    if not path.exists() or path.stat().st_size <= 1024:
        return False
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                              "-of", "csv=p=0", str(path)], capture_output=True, text=True, timeout=30)
        return out.returncode == 0 and float(out.stdout.strip() or 0) > 0.4
    except Exception:
        return False


async def synth(text, voice, dest: Path, sem):
    import edge_tts
    delay = 1.5
    for attempt in range(7):
        try:
            async with sem:
                await edge_tts.Communicate(text, voice).save(str(dest))
            if dest.exists() and dest.stat().st_size > 512:
                return
            raise RuntimeError("empty output")
        except Exception as e:  # noqa
            if attempt == 6:
                raise RuntimeError(f"{voice}: {e}")
            await asyncio.sleep(delay + random.random())
            delay *= 2


def silence(path: Path, seconds: float):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                    "anullsrc=r=24000:cl=mono", "-t", str(seconds), "-c:a", "pcm_s16le", str(path)], check=True)


def normalize(src: Path, dst: Path):
    # decode to uniform wav so concatenation never depends on mp3 headers
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-ac", "1", "-ar", "24000",
                    "-c:a", "pcm_s16le", str(dst)], check=True)


async def make(qid, job, sem, force, gap, qgap):
    final = OUT / f"{qid}.mp3"
    if not force and final.exists() and not valid(final):
        raise RuntimeError("Existing audio failed validation; inspect before replacing")
    if not force and final.exists():
        return "skip"
    tmp = Path(tempfile.mkdtemp(prefix=f"{qid}-", dir=WORK))
    try:
        parts = []
        for i, (voice, text, _) in enumerate(job["turns"]):
            raw = tmp / f"t{i}.mp3"
            await synth(text, voice, raw, sem)
            wav = tmp / f"t{i}.wav"
            normalize(raw, wav)
            if parts:
                parts.append(qgap if job["turns"][i][2] == "Question" else gap)
            parts.append(wav)
        lst = tmp / "list.txt"
        lst.write_text("".join(f"file '{p}'\n" for p in parts))
        out = tmp / "final.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
                        "-ac", "1", "-ar", "24000", "-b:a", "48k", "-c:a", "libmp3lame", str(out)], check=True)
        if not valid(out):
            raise RuntimeError("final failed validation")
        shutil.move(str(out), str(final))
        return "done"
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=5)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--pending", action="store_true", help="Process just unrecorded manifest entries")
    ap.add_argument("--register", action="store_true", help="Register missing jobs without synthesizing")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    jobs = build_jobs()
    manifest = json.loads(MANIFEST.read_text())
    for qid, job in jobs.items():
        if (OUT / f"{qid}.mp3").exists():
            continue
        manifest.setdefault(qid, {"accent": job["accent"], "voices": sorted({t[0] for t in job["turns"]}),
                                  "pending": True})
    ids = args.only or list(jobs)
    if args.pending:
        ids = [qid for qid in ids if manifest.get(qid, {}).get("pending")]
    def save_manifest():
        tmp = MANIFEST.with_suffix(".tmp")
        tmp.write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
        tmp.replace(MANIFEST)
    if args.dry_run:
        from collections import Counter
        print(len(ids), Counter(jobs[q]["accent"] for q in ids))
        for q in (ids if args.only else ids[:3]):
            print(q, json.dumps(jobs[q], ensure_ascii=False))
        return
    if args.register:
        save_manifest()
        return
    OUT.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    gap = WORK / "gap.wav"
    silence(gap, TURN_GAP)
    qgap = WORK / "qgap.wav"
    silence(qgap, QUESTION_GAP)
    sem = asyncio.Semaphore(args.workers)
    results, errors = {}, {}

    async def run(qid):
        try:
            results[qid] = await make(qid, jobs[qid], sem, args.force, gap, qgap)
        except Exception as e:  # noqa
            errors[qid] = str(e)

    await asyncio.gather(*(run(q) for q in ids))
    for qid, status in results.items():
        if status == "done" or manifest.get(qid, {}).get("pending"):
            duration = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                "format=duration", "-of", "csv=p=0", str(OUT / f"{qid}.mp3")])
            manifest[qid] = {"accent": jobs[qid]["accent"],
                             "voices": sorted({t[0] for t in jobs[qid]["turns"]}),
                             "duration": round(float(duration), 2)}
    save_manifest()
    print("done", sum(v == "done" for v in results.values()), "skipped",
          sum(v == "skip" for v in results.values()), "errors", len(errors))
    for q, e in list(errors.items())[:20]:
        print("ERR", q, e)
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
