#!/usr/bin/env python3
"""Record the long listening sets (src/data/toeicLong.json) with Kokoro-82M.

Kokoro is Apache-2.0, so these recordings carry no service terms. Each
question gets one MP3: the whole passage, a pause, then the question, the
same shape as generate-listening-audio.py. A set's passage is synthesized
once and reused by its questions.

Needs: pip install kokoro-onnx soundfile, ffmpeg, and from the kokoro-onnx
"model-files-v1.0" release: kokoro-v1.0.onnx, voices-v1.0.bin.

Usage: python scripts/generate-long-audio.py <model-dir> [group-id ...]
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
TURN = re.compile(r"(?:^|(?<=[.!?]\s))(Woman|Man|Announcement|Speaker): ")


def turns(passage):
    parts = TURN.split(passage)
    return list(zip(parts[1::2], (text.strip() for text in parts[2::2])))


def main():
    models, only = Path(sys.argv[1]), set(sys.argv[2:])
    rows = [r for r in json.loads((ROOT / "src/data/toeicLong.json").read_text()) if r["kind"] == "listening"]
    groups = {}
    for row in rows:
        groups.setdefault(row["groupId"], []).append(row)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    kokoro = Kokoro.from_session(ort.InferenceSession(str(models / "kokoro-v1.0.onnx"), options),
                                 str(models / "voices-v1.0.bin"))
    entries = {}
    for index, (group, questions) in enumerate(groups.items()):
        accent = "US" if index % 2 == 0 else "UK"
        if only and group not in only:
            continue
        script = turns(questions[0]["passage"])
        solo = "F" if index % 4 < 2 else "M"
        voice = lambda label: VOICES[accent][{"Woman": "F", "Man": "M"}.get(label, solo)]

        def say(text, name):
            # Sentence by sentence: long inputs are cut off by the model.
            clips = []
            for sentence in re.split(r"(?<=[.!?])\s+", text):
                audio, rate = kokoro.create(sentence, voice=name, speed=0.97, lang=LANG[accent])
                clips += [audio, np.zeros(int(rate * .18), np.float32)]
            return np.concatenate(clips), rate

        pieces = []
        for label, text in script:
            audio, rate = say(text, voice(label))
            pieces += [audio, np.zeros(int(rate * .22), np.float32)]
        passage = np.concatenate(pieces)
        for row in questions:
            asked, rate = say(row["question"], voice(script[0][0]))
            full = np.concatenate([passage, np.zeros(int(rate * .7), np.float32), asked])
            with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
                sf.write(wav.name, full, rate)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-ac", "1", "-ar", "24000",
                                "-af", "loudnorm=I=-18:TP=-2", "-b:a", "40k", str(OUT / f"{row['id']}.mp3")], check=True)
            entries[row["id"]] = {"accent": accent, "voices": sorted({voice(label) for label, _ in script}),
                                  "duration": round(len(full) / rate, 2)}
        print(group, accent, round(len(passage) / rate, 1), "s", flush=True)
    print(json.dumps(entries), file=open(f"/tmp/long-audio-{'-'.join(sorted(only)) or 'all'}.json", "w"))


if __name__ == "__main__":
    main()
