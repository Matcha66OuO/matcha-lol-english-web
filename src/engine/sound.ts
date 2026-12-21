type Sound = "correct" | "wrong" | "combo" | "rankUp" | "reveal";
type Note = [frequency: number, delay: number, duration: number, shape?: OscillatorType];

const effects: Record<Sound, Note[]> = {
  correct: [[659.25, 0, 0.12], [987.77, 0.075, 0.24, "sine"]],
  wrong: [[146.83, 0, 0.21, "triangle"], [98, 0.045, 0.28, "sine"]],
  combo: [[523.25, 0, 0.12], [659.25, 0.06, 0.12], [783.99, 0.12, 0.15], [1046.5, 0.18, 0.4, "sine"]],
  rankUp: [[392, 0, 0.24], [523.25, 0.12, 0.26], [659.25, 0.24, 0.28], [783.99, 0.36, 0.55], [1046.5, 0.38, 0.65, "sine"], [261.63, 0.38, 0.65, "sine"]],
  reveal: [[220, 0, 0.5, "sine"], [440, 0.18, 0.26], [659.25, 0.32, 0.24], [880, 0.44, 0.65], [1318.5, 0.51, 0.55, "sine"]],
};

let context: AudioContext | undefined;
let master: GainNode | undefined;
let muted = false;

export function setSoundMuted(value: boolean) {
  muted = value;
  if (!context || !master) return;
  master.gain.setTargetAtTime(value ? 0 : 0.55, context.currentTime, 0.02);
}

export async function playSound(sound: Sound) {
  if (muted) return;
  try {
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
    for (const [frequency, delay, duration, shape = "triangle"] of effects[sound]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = now + delay;
      oscillator.type = shape;
      oscillator.frequency.value = frequency;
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
