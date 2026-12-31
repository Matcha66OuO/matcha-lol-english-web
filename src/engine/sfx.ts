import { loadSamples, playSample, vary } from "./samples";
import { soundVoice } from "./sound";

export type Sound = "unlock" | "tap" | "shake" | "spark" | "correct" | "wrong" | "combo" | "rankUp" | "reveal" | "achievement" | "chest" | "victory" | "defeat" | "tick" | "nav" | "toggle" | "press" | "battle" | "equip" | "flip" | "burst" | "open" | "close" | "next" | "hit" | "blast"
  | "meow" | "purr" | "dress" | "buy" | "wish" | "prize";
// `to` slides the note there; "noise" is a rush of air around that frequency.
type Note = [frequency: number, delay: number, duration: number, shape?: OscillatorType | "noise", to?: number, gain?: number];

const effects: Record<Sound, Note[]> = {
  unlock: [],
  nav: [[410, 0, .075], [820, .024, .095, "sine"]],
  toggle: [[630, 0, .077, "sine"]],
  press: [[235, 0, .1], [940, .015, .086, "sine"]],
  battle: [[125, 0, .32], [370, .045, .29], [1120, .19, .22, "sine"]],
  equip: [[345, 0, .15], [1035, .045, .22, "sine"], [1552, .095, .25, "sine"]],
  flip: [[530, 0, .11], [270, .072, .09]],
  burst: [[190, 0, .28], [870, .022, .19], [1740, .045, .18, "sine"]],
  open: [[360, 0, .14, "sine"]],
  close: [[480, 0, .115, "sine"]],
  next: [[470, 0, .09], [705, .036, .1, "sine"]],
  tap: [[340, 0, .045, "sine"]],
  shake: [[190, 0, .14], [620, .043, .07], [240, .12, .12], [710, .157, .06]],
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
  hit: [[523.25, 0, .085], [1046.5, .012, .13, "sine"]],
  // A note with a last number glides to that pitch.
  meow: [[560, 0, .17, "triangle", 930], [930, .15, .34, "triangle", 470], [1860, .15, .24, "sine", 940]],
  purr: Array.from({ length: 12 }, (_, i): Note => [i % 2 ? 150 : 172, i * .058, .07]),
  dress: [[320, 0, .24, "sine", 1280], [1567.98, .15, .2, "sine"], [2093, .22, .2, "sine"], [2637, .29, .36, "sine"]],
  buy: [[987.77, 0, .09], [1318.51, .075, .34], [2637, .075, .2, "sine"]],
  wish: [[659.25, 0, .3, "sine"], [880, .1, .3, "sine"], [1174.66, .2, .32, "sine"], [1760, .32, .6, "sine"]],
  prize: [[392, 0, .16], [523.25, .1, .16], [659.25, .2, .18], [783.99, .32, .7], [1046.5, .34, .7, "sine"], [261.63, .32, .7, "sine"], [2093, .5, .3, "sine"], [2637, .6, .3, "sine"], [3135.96, .7, .5, "sine"]],
  blast: [[130.81, 0, .34], [523.25, 0, .12], [659.25, .05, .12], [783.99, .1, .14], [1046.5, .15, .2], [1567.98, .21, .42, "sine"]],
};

// 單字亂鬥 climbs a five-note scale for two octaves, then keeps circling its top,
// so a long combo stays exciting without turning into a whistle.
const SCALE = [0, 2, 4, 7, 9];
function hitPitch(combo: number) {
  const step = combo <= 10 ? combo - 1 : 10 + (combo - 11) % 5;
  return 2 ** ((12 * Math.floor(step / 5) + SCALE[step % 5]) / 12);
}

// The recorded sounds of the whole app. Those of 單字亂鬥 and 魔王對決 come with their page.
export const EVERYDAY = ["tap", "press", "nav", "toggle", "open", "close", "next", "flip", "tick", "correct", "wrong", "streak3", "streak5", "streak10",
  "note1", "note2", "note3", "blast", "battle", "victory", "defeat", "reveal", "achievement", "chest", "rankUp", "shake", "burst",
  "spark1", "spark2", "spark3", "spark4", "equip", "buy", "wish", "prize", "dress", "meow1", "meow2", "purr"];
let meows = 0;
function playRecorded(output: { context: AudioContext; master: AudioNode }, sound: Sound, level: number) {
  switch (sound) {
    case "correct":
      if ([3, 5, 10].includes(level)) playSample(output, `streak${level}`, { at: .13, gain: .8 });
      return playSample(output, "correct", { rate: 1 + .042 * Math.min(level - 1, 10) });
    case "hit": {
      // One recording for each octave; in between, the speed makes the note.
      const pitch = hitPitch(Math.max(1, level)), octave = Math.min(2, Math.floor(Math.log2(pitch) + .001));
      return playSample(output, `note${octave + 1}`, { rate: pitch / 2 ** octave });
    }
    case "blast": return playSample(output, "blast", { rate: 1 + .06 * (level - 1) });
    case "spark": return playSample(output, `spark${Math.max(0, Math.min(3, level)) + 1}`);
    case "meow": return playSample(output, `meow${meows++ % 2 + 1}`, { rate: vary(.06) });
    case "tap": case "press": case "shake": return playSample(output, sound, { rate: vary(.04) });
    default: return playSample(output, sound);
  }
}

let context: AudioContext | undefined;
let master: GainNode | undefined;
const volume = .36;
let muted = false;
let ready: (() => void) | undefined;
/** Background music (music.ts) shares this context but not its mute switch. */
export const soundContext = () => context;
export function onSoundReady(listener: () => void) { ready = listener; }
let effectSerial = 0;
let air: AudioBuffer | undefined;
function noise(audio: AudioContext) {
  if (!air) {
    air = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return air;
}
let pack = "sound-classic";
export function setSoundPack(id?: string) { pack = id ?? "sound-classic"; }

export function setSoundMuted(value: boolean) {
  muted = value;
  if (!value) void loadSamples(EVERYDAY);
  if (!context || !master) return;
  master.gain.setValueAtTime(value ? 0 : volume, context.currentTime);
}

export async function playSound(sound: Sound, level = 1, preview?: string) {
  if (sound !== "unlock") {
    if (muted) return;
    effectSerial++;
  }
  try {
    if (sound !== "unlock" && sound !== "tick" && navigator.userActivation?.hasBeenActive)
      navigator.vibrate?.(sound === "wrong" ? 28 : sound === "correct" && level >= 3 ? [12, 30, 18] : 8);
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!context || context.state === "closed") {
      context = new Audio();
      master = context.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(context.destination);
      context.addEventListener("statechange", () => { if (context?.state === "running") ready?.(); });
    }
    // Retry inside each gesture even if an earlier iOS resume is still pending.
    if (context.state !== "running") await context.resume();
    if (muted || !master) return;
    if (sound === "unlock") return;
    const now = context.currentTime;
    const voice = preview ?? pack;
    // The other sound packs are timbres of the built-in notes below, which also
    // stand in until the recorded sound has arrived.
    if (voice === "sound-classic" && playRecorded({ context, master }, sound, level)) return;
    const notes = effects[sound].slice();
    if (sound === "correct" && [3, 5, 10].includes(level)) {
      const count = level === 3 ? 2 : level === 5 ? 3 : 4;
      for (const [hz, delay, length] of effects.combo.slice(-count))
        notes.push([hz, delay + .12, length * .75, "sine"]);
    }
    if (sound === "spark") {
      // Rarity adds facets to the impact as well as raising its pitch.
      for (let i = 0; i < level; i++) notes.push([515 + i * 180, .08 + i * .065, .24]);
    }
    const pitch = sound === "correct" ? 1 + .042 * Math.min(level - 1, 10)
      : sound === "hit" ? hitPitch(Math.max(1, level))
      : sound === "blast" ? 1 + .12 * (level - 1)
      : sound === "spark" ? .52 + level * .14 : 1;
    for (const [frequency, delay, duration, shape = "triangle", to, loud] of notes) {
      if (shape === "noise") {
        const source = context.createBufferSource(), band = context.createBiquadFilter(), swell = context.createGain(), from = now + delay;
        source.buffer = noise(context);
        band.type = "bandpass";
        band.Q.value = .9;
        band.frequency.setValueAtTime(frequency, from);
        if (to) band.frequency.exponentialRampToValueAtTime(to, from + duration);
        swell.gain.setValueAtTime(.0001, from);
        swell.gain.exponentialRampToValueAtTime(loud ?? .3, from + Math.min(.03, duration * .25));
        swell.gain.exponentialRampToValueAtTime(.0001, from + duration);
        source.connect(band).connect(swell).connect(master);
        // A different stretch of air each time, so repeated blows do not sound copied.
        source.start(from, Math.random() * .1, duration + .02);
        continue;
      }
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = now + delay;
      const tone = soundVoice(voice, shape, frequency * pitch);
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.frequency, start);
      if (to) oscillator.frequency.exponentialRampToValueAtTime(tone.frequency * to / frequency, start + duration * .9);
      if (sound === "battle" || sound === "open")
        oscillator.frequency.exponentialRampToValueAtTime(tone.frequency * 2, start + duration * .7);
      if (["tap", "wrong", "shake", "close", "flip", "burst"].includes(sound))
        oscillator.frequency.exponentialRampToValueAtTime(48, start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      const peak = loud ?? (tone.type === "square" ? .052 : sound === "tap" ? .085 : .135);
      envelope.gain.exponentialRampToValueAtTime(peak, start + .006);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope).connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  } catch {
    // Audio remains optional when the browser restricts playback.
  }
}

/** For a page that makes its own sound on a tap: the button's click stays out of the way, and the phone buzzes. */
export function feel(pattern: number | number[]) {
  if (muted) return;
  effectSerial++;
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern);
}
/** Where the blows of brawlSound.ts and kingSound.ts go; nothing while muted or locked. */
export const soundOutput = () => context?.state === "running" && master && !muted ? { context, master } : undefined;

export function unlockSound() {
  if (context?.state !== "running") void playSound("unlock");
}

export function answerSound(streak: number) {
  void playSound(streak ? "correct" : "wrong", streak);
}

export { comboCount } from "./activity";

// Installed by the entry module, outside React's StrictMode mount cycle.
export function installSoundUnlock() {
  for (const name of ["pointerdown", "touchstart", "touchend", "click", "keydown"])
    window.addEventListener(name, unlockSound, { capture: true, passive: true });
  document.addEventListener("cancel", event => {
    if (event.target instanceof HTMLDialogElement) void playSound("close");
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (context && !document.hidden) unlockSound();
  });
}

// React can forward the same native click through multiple capture paths.
const handledClicks = new WeakSet<MouseEvent>();

const pendingControls = new WeakMap<MouseEvent, () => void>();

export function finishControlSound(event: MouseEvent) {
  const play = pendingControls.get(event);
  pendingControls.delete(event);
  play?.();
}

export function controlSound(event: MouseEvent) {
  if (handledClicks.has(event)) return;
  handledClicks.add(event);
  const { target } = event;
  if (muted || !(target instanceof Element)) return;
  const button = target.closest("button:enabled, summary, [role=button], .ceremony");
  if (!button || button.closest('[aria-disabled="true"], .sound-toggle, .brawl-options, .exam-quiet')) return;
  const dialog = button.closest("dialog");
  const sound = button.matches(".flip-trigger") ? "flip"
    : button.matches(".next-action") ? "next"
    : button.closest(".bottom-nav, .segmented, .collection-filters") ? "nav"
    : button.matches("[aria-expanded=true], details[open] > summary") ? "close"
    : button.matches("[aria-expanded=false], summary") ? "open"
    : button.matches("[aria-pressed], .training-chip, [role=switch]") ? "toggle"
    : button.matches(".action-primary") ? "press" : "tap";
  // Let a contextual effect (reward, preview, battle, etc.) own this click.
  const serial = effectSerial;
  const play = () => {
    if (serial !== effectSerial) return;
    void playSound(dialog && !dialog.open ? "close"
      : !dialog && document.querySelector("dialog[open]") ? "open" : sound);
  };
  // Resolve navigation and filters after their handler, before another tap
  // or background effect can invalidate this click's fallback.
  if (sound === "nav" || sound === "toggle") pendingControls.set(event, play);
  else window.setTimeout(play, 0);
}
