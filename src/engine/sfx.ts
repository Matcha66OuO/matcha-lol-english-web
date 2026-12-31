import { soundVoice } from "./sound";

export type Sound = "unlock" | "tap" | "shake" | "spark" | "correct" | "wrong" | "combo" | "rankUp" | "reveal" | "achievement" | "chest" | "victory" | "defeat" | "tick" | "nav" | "toggle" | "press" | "battle" | "equip" | "flip" | "burst" | "open" | "close" | "next" | "hit" | "blast"
  | "meow" | "purr" | "dress" | "buy" | "wish" | "prize" | "claw" | "seal" | "slash" | "maul" | "roar" | "topple"
  | "printer" | "stamp" | "shredder" | "crash" | "glitch" | "powerOff" | "chalk" | "eraser" | "bell" | "inkCut" | "drip" | "sliced"
  | "aircon" | "puff" | "melt" | "redPen" | "chisel" | "stone" | "wave" | "plop" | "sink" | "paint" | "squish" | "sold" | "smash" | "crack" | "shatter";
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
  // 魔王對決. The cat's claw: three quick rips and the thud of landing.
  claw: [[2600, 0, .09, "noise", 900, .5], [3000, .035, .09, "noise", 1100, .45], [3400, .07, .11, "noise", 1200, .4], [170, .05, .16, "triangle", 62, .2], [330, .09, .17, "sawtooth", 190, .035]],
  // The seal: a crack, falling splinters of wax and a bright ring.
  seal: [[1500, 0, .05, "noise", 500, .7], [2093, .02, .12, "triangle", undefined, .07], [2637, .05, .12, "triangle", undefined, .06], [3322, .09, .14, "triangle", undefined, .05], [4186, .14, .2, "sine", undefined, .05], [4200, .05, .22, "noise", 2600, .16]],
  // The cat's sword behind the cut-in: a long swing, steel, then the landing with the damage number.
  slash: [[500, .1, .36, "noise", 4200, .55], [1240, .34, .5, "triangle", undefined, .04], [1864, .34, .42, "sine", undefined, .045], [2600, .6, .12, "noise", 700, .8], [120, .62, .34, "triangle", 44, .32], [420, .66, .22, "sawtooth", 170, .05]],
  // The boss strikes back: a heavier, lower rake and the hit on the player.
  maul: [[260, 0, .2, "noise", 900, .5], [1500, .2, .1, "noise", 420, .75], [1200, .25, .13, "noise", 320, .7], [96, .22, .3, "triangle", 40, .34], [147, .24, .26, "sawtooth", 82, .06]],
  // It loses its temper.
  roar: [[92, 0, .75, "sawtooth", 58, .12], [138, .02, .7, "sawtooth", 78, .07], [340, 0, .8, "noise", 150, .6], [900, .08, .5, "noise", 380, .22]],
  // It goes down: wobbling, falling, and the floor shakes.
  topple: [[300, 0, .12, "sawtooth", 240, .05], [300, .16, .12, "sawtooth", 220, .05], [420, .34, .62, "sawtooth", 70, .06], [900, .4, .55, "noise", 160, .3], [78, .95, .55, "triangle", 34, .42], [240, .95, .4, "noise", 90, .9]],
  // Bosses that fight in their own style. A till printing the bill, a rubber stamp, a paper shredder.
  printer: [...Array.from({ length: 9 }, (_, i): Note => [i % 2 ? 1900 : 1500, .2 + i * .05, .036, "noise", undefined, .5]), [230, .2, .46, "square", 250, .03], [3200, 1.1, .12, "noise", 1200, .5]],
  stamp: [[150, .08, .13, "triangle", 60, .34], [900, .08, .05, "noise", 300, .6]],
  shredder: [[105, .1, 1.15, "sawtooth", 96, .06], [210, .1, 1.15, "square", 190, .02], ...Array.from({ length: 12 }, (_, i): Note => [2400, .14 + i * .09, .06, "noise", 1300, .4])],
  // Three error beeps; a skipping picture; a screen going dark.
  crash: [[440, .2, .1, "square", undefined, .05], [440, .38, .1, "square", undefined, .05], [330, .56, .3, "square", undefined, .06], [90, .56, .3, "sawtooth", 60, .06]],
  glitch: [[880, .06, .04, "square", undefined, .035], [220, .11, .05, "square", undefined, .045], [1320, .17, .04, "square", undefined, .03], [160, .22, .09, "square", 90, .045]],
  powerOff: [[1500, .1, .5, "square", 60, .045], [6000, .1, .42, "noise", 300, .22], [2400, .62, .06, "sine", undefined, .06], [55, .1, .6, "sawtooth", 34, .06]],
  // Chalk on a board, the felt eraser, and the bell everybody waited for.
  chalk: [[1700, .2, .03, "noise", undefined, .9], [2000, .27, .03, "noise", undefined, .9], [1500, .34, .03, "noise", undefined, .9], [2900, .44, .1, "noise", 2300, .32], [2600, .54, .1, "noise", 3100, .32], [3000, .64, .1, "noise", 2400, .32], [2200, .82, .07, "noise", 1300, .8], [1800, .92, .09, "noise", 1000, .8]],
  eraser: [[700, .04, .16, "noise", 1100, .4], [1000, .2, .13, "noise", 600, .4], [650, .33, .18, "noise", 1200, .35]],
  bell: [[659.25, .1, .5, "sine", undefined, .16], [523.25, .42, .5, "sine", undefined, .16], [587.33, .74, .5, "sine", undefined, .16], [392, 1.06, .8, "sine", undefined, .18], [1318.5, .1, .3, "sine", undefined, .03], [1046.5, .42, .3, "sine", undefined, .03], [1174.66, .74, .3, "sine", undefined, .03]],
  // One long cut and what it throws; a drop of water; two halves parting.
  inkCut: [[1200, .18, .16, "noise", 5200, .6], [2960, .24, .5, "triangle", undefined, .035], [420, .36, .2, "noise", 160, .9], [700, .46, .09, "noise", 300, .5], [560, .58, .1, "noise", 240, .4], [150, .52, .14, "triangle", 60, .28]],
  drip: [[520, .14, .09, "sine", 1250, .14], [380, .24, .1, "sine", 820, .07]],
  // The remote beeps and the wind comes; stuffing pops out; a warm puddle.
  aircon: [[2100, .16, .07, "sine", undefined, .1], [2100, .3, .07, "sine", undefined, .1], [1575, .44, .16, "sine", undefined, .1], [260, .3, 1, "noise", 1500, .7], [70, .4, .9, "triangle", 64, .12]],
  puff: [[500, .06, .1, "noise", 180, .9], [330, .07, .1, "sine", 150, .16], [900, .16, .07, "noise", 400, .35]],
  melt: [[620, .1, 1.1, "sine", 120, .13], [310, .1, 1.1, "triangle", 60, .12], ...[.5, .72, .9, 1.04].map((at, i): Note => [420 + i * 60, at, .08, "sine", 900 + i * 90, .1])],
  // A felt pen crossing it out twice; a chisel on stone; a statue set down for good.
  redPen: [[1900, .18, .17, "noise", 2900, .5], [2600, .44, .1, "noise", 1700, .75], [2300, .6, .1, "noise", 1500, .75], [140, .82, .12, "triangle", 62, .32]],
  chisel: [[2637, .06, .12, "triangle", undefined, .07], [3951, .06, .07, "sine", undefined, .04], [1500, .06, .04, "noise", 700, .8], [700, .15, .09, "noise", 300, .3]],
  stone: [[400, .08, .5, "noise", 140, .7], [95, .5, .4, "triangle", 34, .45], [260, .5, .22, "noise", 90, 1], [1100, .74, .05, "noise", 600, .4], [900, .9, .05, "noise", 500, .3]],
  // A breaker, a bubble, and a long way down.
  wave: [[240, .16, .5, "noise", 1700, .7], [1900, .6, .75, "noise", 320, .85], [80, .5, .6, "triangle", 44, .2]],
  plop: [[240, .07, .08, "sine", 760, .2], [420, .17, .07, "sine", 1050, .12]],
  sink: [[1300, .06, .5, "noise", 240, .7], [230, .2, 1.1, "sine", 62, .16], ...[.45, .62, .75, .92, 1.06].map((at, i): Note => [300 - i * 26, at, .09, "sine", 640 - i * 60, .1])],
  // Three loads of paint, one wet touch, and the hammer comes down.
  paint: [[520, .18, .15, "noise", 200, .9], [470, .36, .15, "noise", 180, .9], [420, .54, .18, "noise", 150, 1], [120, .54, .16, "triangle", 60, .25]],
  squish: [[330, .06, .11, "noise", 900, .7], [210, .08, .11, "sine", 90, .16]],
  sold: [[190, .1, .09, "triangle", 90, .4], [1200, .1, .03, "noise", 500, .8], [190, .4, .1, "triangle", 90, .45], [1200, .4, .03, "noise", 500, .9], [1046.5, .62, .5, "sine", undefined, .08], [1318.5, .74, .5, "sine", undefined, .08], [1568, .86, .7, "sine", undefined, .08]],
  // Glass: one crack, a pane, a whole window.
  crack: [[3800, .06, .05, "noise", 2400, .9], [2793, .07, .16, "triangle", undefined, .05], [3520, .13, .12, "triangle", undefined, .035]],
  smash: [[70, .14, .5, "sawtooth", 38, .09], [5200, .2, .24, "noise", 1900, .9], ...[2637, 3520, 3136, 4186, 2960].map((f, i): Note => [f, .24 + i * .075, .22, "triangle", undefined, .04])],
  shatter: [[4600, .28, .5, "noise", 1300, .9], [90, .28, .4, "triangle", 40, .3], ...[3951, 3136, 4699, 2637, 3520, 2093, 4186, 3322].map((f, i): Note => [f, .34 + i * .1, .26, "triangle", undefined, .04])],
  sliced: [[1400, 0, .2, "noise", 6000, .5], [2793, .06, .8, "triangle", undefined, .04], [4186, .06, .6, "sine", undefined, .025], [500, .75, .4, "noise", 130, .6], [82, .8, .45, "triangle", 36, .36]],
};

// 單字亂鬥 climbs a five-note scale for two octaves, then keeps circling its top,
// so a long combo stays exciting without turning into a whistle.
const SCALE = [0, 2, 4, 7, 9];
function hitPitch(combo: number) {
  const step = combo <= 10 ? combo - 1 : 10 + (combo - 11) % 5;
  return 2 ** ((12 * Math.floor(step / 5) + SCALE[step % 5]) / 12);
}

let context: AudioContext | undefined;
let master: GainNode | undefined;
const volume = .36;
let muted = false;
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
      navigator.vibrate?.(sound === "wrong" ? 28 : sound === "maul" ? [0, 200, 45] : sound === "slash" ? [0, 600, 30] : sound === "topple" ? [0, 950, 60] : sound === "correct" && level >= 3 ? [12, 30, 18] : 8);
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!context || context.state === "closed") {
      context = new Audio();
      master = context.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(context.destination);
    }
    // Retry inside each gesture even if an earlier iOS resume is still pending.
    if (context.state !== "running") await context.resume();
    if (muted || !master) return;
    const now = context.currentTime;
    const voice = preview ?? pack;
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

/** Where sounds that build themselves (brawlSound.ts) go; nothing while muted or locked. */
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
