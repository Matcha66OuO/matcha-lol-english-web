#!/usr/bin/env python3
"""Record the long and the starter listening questions with Kokoro-82M.

Long sets come from src/data/toeicLong.json. With --starter it records the
Part 2 questions and short talks of src/data/toeicStarter.json instead, more
slowly, for people who know only a few words. --bridge does the same for
src/data/toeicBridge.json, at a pace between the two, and --more for
src/data/toeicMore.json, at the pace of the rank each row was written for.

Kokoro is Apache-2.0, so these recordings carry no service terms. Each
question gets one MP3: the whole passage, a pause, then the question, the
same shape as generate-listening-audio.py. A set's passage is synthesized
once and reused by its questions.

Needs: pip install kokoro-onnx soundfile, ffmpeg, and from the kokoro-onnx
"model-files-v1.0" release: kokoro-v1.0.onnx, voices-v1.0.bin.

The entries go to /tmp/long-audio-*.json; --merge adds them to the manifest.

Usage: python scripts/generate-long-audio.py <model-dir> [--starter | --bridge | --more] [--merge] [group-id ...]
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio" / "listening"
MANIFEST = ROOT / "src" / "data" / "listeningAudioManifest.json"
VOICES = {"US": {"F": "af_heart", "M": "am_michael"}, "UK": {"F": "bf_emma", "M": "bm_george"}}
LANG = {"US": "en-us", "UK": "en-gb"}
SPOKEN = {"Mrs.": "Missus", "Ms.": "Miz", "Mr.": "Mister", "Dr.": "Doctor"}
# Checked by speech recognition; these came out clearer in the other accent.
SWITCHED = {"p2_3007", "p2_3018", "p34_500008"}
# A line may end with a closing quote; without it the label is read aloud.
TURN = re.compile(r"(?:^|(?<=[.!?]\s)|(?<=[.!?][\"”]\s))(Woman|Man|Announcement|Speaker): ")


def turns(passage):
    parts = TURN.split(passage)
    return list(zip(parts[1::2], (text.strip() for text in parts[2::2])))


def main():
    models, args = Path(sys.argv[1]), sys.argv[2:]
    starter, bridge, more, merge = (flag in args for flag in ("--starter", "--bridge", "--more", "--merge"))
    only = {arg for arg in args if not arg.startswith("--")}
    if starter or bridge or more:
        bank = json.loads((ROOT / "src/data" / ("toeicStarter.json" if starter else "toeicBridge.json" if bridge else "toeicMore.json")).read_text())
        rows = bank["part2"] + [r for r in bank["passages"] if r["kind"] == "listening"]
    else:
        rows = [r for r in json.loads((ROOT / "src/data/toeicLong.json").read_text()) if r["kind"] == "listening"]
    speed = .85 if starter else .92 if bridge else .97
    groups = {}
    for row in rows:
        groups.setdefault(row.get("groupId", row["id"]), []).append(row)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    kokoro = Kokoro.from_session(ort.InferenceSession(str(models / "kokoro-v1.0.onnx"), options),
                                 str(models / "voices-v1.0.bin"))
    entries = {}
    counted = {"part2": 0, "talk": 0}
    for group, questions in groups.items():
        # Counted per kind, so new rows never change the voice of an old one.
        kind = "talk" if questions[0].get("passage") else "part2"
        index = counted[kind]
        counted[kind] += 1
        if more:
            speed = {"iron": .85, "bronze": .88, "silver": .92, "gold": .94}.get(questions[0]["rank"], .97)
        accent = "US" if (index % 2 == 0) != (group in SWITCHED) else "UK"
        if only and group not in only:
            continue
        # A Part 2 question is a single line with no speaker label.
        text = questions[0].get("passage")
        script = turns(text) if text else [("Speaker", questions[0]["question"])]
        solo = "F" if index % 4 < 2 else "M"
        voice = lambda label: VOICES[accent][{"Woman": "F", "Man": "M"}.get(label, solo)]

        def say(line, name):
            # Sentence by sentence: long inputs are cut off by the model.
            # Kokoro spells out "Ms." letter by letter and pauses after "Dr.".
            for written, spoken in SPOKEN.items():
                line = line.replace(written, spoken)
            clips = []
            for sentence in re.split(r"(?<=[.!?])\s+", line):
                audio, rate = kokoro.create(sentence, voice=name, speed=speed, lang=LANG[accent])
                clips += [audio, np.zeros(int(rate * .18), np.float32)]
            return np.concatenate(clips), rate

        pieces = []
        for label, line in script:
            audio, rate = say(line, voice(label))
            pieces += [audio, np.zeros(int(rate * .22), np.float32)]
        passage = np.concatenate(pieces)
        for row in questions:
            full = passage
            if text:
                asked, rate = say(row["question"], voice(script[0][0]))
                full = np.concatenate([passage, np.zeros(int(rate * .7), np.float32), asked])
            with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
                sf.write(wav.name, full, rate)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-ac", "1", "-ar", "24000",
                                "-af", "loudnorm=I=-18:TP=-2", "-b:a", "40k", str(OUT / f"{row['id']}.mp3")], check=True)
            entries[row["id"]] = {"accent": accent, "voices": sorted({voice(label) for label, _ in script}),
                                  "duration": round(len(full) / rate, 2)}
        print(group, accent, round(len(passage) / rate, 1), "s", flush=True)
    name = "-".join(sorted(only))[:80] or ("starter" if starter else "bridge" if bridge else "more" if more else "all")
    Path(f"/tmp/long-audio-{name}.json").write_text(json.dumps(entries))
    if merge:
        manifest = json.loads(MANIFEST.read_text()) | entries
        MANIFEST.write_text(json.dumps(manifest, separators=(",", ":")))


if __name__ == "__main__":
    main()
