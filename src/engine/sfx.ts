import { soundVoice } from "./sound";

type Sound = "unlock" | "tap" | "shake" | "spark" | "correct" | "wrong" | "combo" | "rankUp" | "reveal" | "achievement" | "chest" | "victory" | "defeat" | "tick";
type Note = [frequency: number, delay: number, duration: number, shape?: OscillatorType];

const effects: Record<Sound, Note[]> = {
  unlock: [],
  tap: [[340, 0, .045, "sine"]],
  shake: [[85, 0, .24], [115, .36, .16], [95, .61, .24], [120, .8, .25]],
  spark: [[1400, 0, .32, "sine"], [2130, .045, .32, "sine"]],
  correct: [[659.25, 0, 0.12], [987.77, 0.075, 0.24, "sine"]],
  wrong: [[146.83, 0, 0.21, "triangle"], [98, 0.045, 0.28, "sine"]],
  combo: [[523.25, 0, 0.12], [659.25, 0.06, 0.12], [783.99, 0.12, 0.15], [1046.5, 0.18, 0.4, "sine"]],
  rankUp: [[392, 0, 0.24], [523.25, 0.12, 0.26], [659.25, 0.24, 0.28], [783.99, 0.36, 0.55], [1046.5, 0.38, 0.65, "sine"], [261.63, 0.38, 0.65, "sine"]],
  reveal: [[220, 0, 0.5, "sine"], [440, 0.18, 0.26], [659.25, 0.32, 0.24], [880, 0.44, 0.65], [1318.5, 0.51, 0.55, "sine"]],
  achievement: [[880, 0, 0.16], [1174.66, 0.09, 0.28, "sine"]],
  chest: [[523.25, 0, 0.14], [659.25, 0.1, 0.14], [783.99, 0.2, 0.18], [1046.5, 0.32, 0.42, "sine"]],
  victory: [[523.25, 0, 0.2], [659.25, 0.14, 0.2], [783.99, 0.28, 0.24], [1046.5, 0.44, 0.6, "sine"]],
  defeat: [[392, 0, 0.24, "triangle"], [329.63, 0.18, 0.28, "triangle"], [261.63, 0.38, 0.45, "sine"]],
  tick: [[1046.5, 0, 0.07, "sine"]],
};

let context: AudioContext | undefined;
let master: GainNode | undefined;
let muted = false;
let pack = "sound-classic";
export function setSoundPack(id?: string) { pack = id ?? "sound-classic"; }

export function setSoundMuted(value: boolean) {
  muted = value;
  if (!context || !master) return;
  master.gain.setTargetAtTime(value ? 0 : 0.55, context.currentTime, 0.02);
}

export async function playSound(sound: Sound, level = 1, preview?: string) {
  if (muted) return;
  try {
    if (sound !== "unlock" && sound !== "tick" && navigator.userActivation?.hasBeenActive)
      navigator.vibrate?.(sound === "wrong" ? 28 : sound === "correct" && level >= 3 ? [12, 30, 18] : 8);
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!context || context.state === "closed") {
      context = new Audio();
      master = context.createGain();
      master.gain.value = 0.55;
      master.connect(context.destination);
    }
    if (context.state !== "running") await context.resume();
    if (muted || !master) return;
    const now = context.currentTime;
    const voice = preview ?? pack;
    const notes = effects[sound].slice();
    if (sound === "correct" && level >= 3) {
      // Add a short root/fifth impact beneath the existing chime.
      notes.push([165, 0, .23], [247.5, 0, .2]);
      if (level >= 5) notes.push([82.5, 0, .38], [330, 0, .32]);
    }
    const pitch = sound === "correct" ? 1 + .055 * Math.min(level - 1, 10)
      : sound === "spark" ? .65 + level * .32 : 1;
    for (const [frequency, delay, duration, shape = "triangle"] of notes) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = now + delay;
      const tone = soundVoice(voice, shape, frequency * pitch);
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.frequency, start);
      if (sound === "tap" || sound === "wrong" || sound === "shake")
        oscillator.frequency.exponentialRampToValueAtTime(48, start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(0.15, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope).connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  } catch {
    // Audio remains optional when the browser restricts playback.
  }
}

export function unlockSound() {
  if (context?.state !== "running") void playSound("unlock");
}

export function answerSound(streak: number) {
  void playSound(streak ? "correct" : "wrong", streak);
}

export function comboCount(answers: readonly { correct: boolean }[]) {
  return answers.reduce((count, answer) => answer.correct ? count + 1 : 0, 0);
}
