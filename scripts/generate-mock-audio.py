#!/usr/bin/env python3
"""Record the listening half of the mock exams with Kokoro-82M (Apache-2.0).

One MP3 per unit, paced like the real test: the script is read once, every
Part 3 and 4 question is read aloud, and the pauses for answering are part of
the recording. The exam therefore keeps time even if the page stutters.

`cues` in the manifest are the seconds at which each question starts, so the
page can point at the question being asked. The last cue is where the last
question has been read.

Needs: pip install kokoro-onnx soundfile, ffmpeg, and from the kokoro-onnx
"model-files-v1.0" release: kokoro-v1.0.onnx, voices-v1.0.bin.

Usage: python scripts/generate-mock-audio.py <model-dir> [exam-id ...]
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data" / "mock"
OUT = ROOT / "public" / "audio" / "listening" / "mock"
MANIFEST = ROOT / "src" / "data" / "mockAudio.json"
VOICES = {"US": {"W": "af_heart", "W2": "af_bella", "M": "am_michael", "M2": "am_puck", "N": "am_fenrir"},
          "UK": {"W": "bf_emma", "W2": "bf_isabella", "M": "bm_george", "M2": "bm_fable", "N": "am_fenrir"}}
LANG = {"US": "en-us", "UK": "en-gb"}
SPOKEN = {"Ms.": "Miz", "Mr.": "Mister", "Dr.": "Doctor", "P.M.": "P M", "A.M.": "A M"}
SPEED = .95
GAP = {1: 5, 2: 5, 3: 8, 4: 8}  # seconds to answer, as in the real test
NUMBER = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
          "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two",
          "twenty-three", "twenty-four", "twenty-five"]


def main():
    models, only = Path(sys.argv[1]), sys.argv[2:]
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    kokoro = Kokoro.from_session(ort.InferenceSession(str(models / "kokoro-v1.0.onnx"), options),
                                 str(models / "voices-v1.0.bin"))
    OUT.mkdir(parents=True, exist_ok=True)
    rate = 24000
    quiet = lambda seconds: np.zeros(int(rate * seconds), np.float32)

    def say(text, accent, who):
        voice = VOICES[accent][who]
        for written, spoken in SPOKEN.items():
            text = text.replace(written, spoken)
        clips = []
        for sentence in re.split(r"(?<=[.!?])\s+", text):
            audio, _ = kokoro.create(sentence, voice=voice, speed=SPEED, lang="en-us" if who == "N" else LANG[accent])
            clips += [audio, quiet(.16)]
        return np.concatenate(clips)

    for path in sorted(DATA.glob("*.json")):
        exam = json.loads(path.read_text())
        if only and exam["id"] not in only:
            continue
        entries, number = {}, 0
        for unit in exam["units"]:
            part, asked = unit["part"], unit["q"]
            if part > 4:
                break
            first, number = number + 1, number + len(asked)
            accent, _, solo = unit["voice"].partition("-")
            solo = {"F": "W", "M": "M", "": "W"}[solo]
            pieces, cues = [], []
            seconds = lambda: round(sum(map(len, pieces)) / rate, 1)
            if part < 3:
                pieces += [say(f"Number {NUMBER[first - 1]}." + (" Look at the picture." if part == 1 else ""), accent, "N"), quiet(.5)]
                cues.append(seconds())
                if part == 2:
                    # The answers come from a second person, as in the test.
                    pieces += [say(asked[0]["ask"], accent, solo), quiet(.5)]
                reader = solo if part == 1 else {"W": "M", "M": "W"}[solo]
                for letter, option in zip("ABCD", asked[0]["o"]):
                    pieces += [say(f"{letter}.", accent, reader), quiet(.1), say(option, accent, reader), quiet(.35)]
                cues.append(seconds())
                pieces.append(quiet(GAP[part]))
            else:
                kind = "conversation" if part == 3 else unit["kind"]
                extra = " and schedule" if part == 4 and unit.get("graphic") else " and table" if unit.get("graphic") else ""
                pieces += [say(f"Questions {NUMBER[first - 1]} through {NUMBER[number - 1]} refer to the following {kind}{extra}.", accent, "N"), quiet(.8)]
                if part == 3:
                    for line in unit["text"].split("\n"):
                        who, text = line.split(": ", 1)
                        pieces += [say(text, accent, who), quiet(.15)]
                else:
                    pieces.append(say(unit["text"], accent, solo))
                pieces.append(quiet(1))
                for i, item in enumerate(asked):
                    cues.append(seconds())
                    pieces += [say(f"Number {NUMBER[first - 1 + i]}. {item['ask']}", accent, "N")]
                    if i == len(asked) - 1:
                        cues.append(seconds())
                    pieces.append(quiet(GAP[part]))
            sound = np.concatenate(pieces)
            name = asked[0]["id"]
            with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
                sf.write(wav.name, sound, rate)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-ac", "1", "-ar", "24000",
                                "-af", "loudnorm=I=-18:TP=-2", "-b:a", "40k", str(OUT / f"{name}.mp3")], check=True)
            entries[name] = {"seconds": round(len(sound) / rate, 1), "cues": cues}
            print(name, entries[name], flush=True)
        Path(f"/tmp/mock-audio-{exam['id']}.json").write_text(json.dumps(entries))
    done = {}
    for path in sorted(DATA.glob("*.json")):
        part = Path(f"/tmp/mock-audio-{path.stem}.json")
        if part.exists():
            done |= json.loads(part.read_text())
    MANIFEST.write_text(json.dumps(done, indent=1) + "\n")


if __name__ == "__main__":
    main()
