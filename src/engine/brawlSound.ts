import { loadSamples, playSample, vary } from "./samples";
import { soundOutput } from "./sfx";

// The blows of 單字亂鬥 and the beat that runs through the fever. They go through
// the same output as every other sound, so the mute switch covers them too. The
// crack and the drum built here only stand in until the recordings have arrived.
export const BRAWL_SAMPLES = ["hit1", "hit2", "hit3", "heavy1", "heavy2", "hurt", "finale", "kick", "snare", "hat", "clap", "bass"];
export const loadBrawlSounds = () => loadSamples(BRAWL_SAMPLES);
type Output = NonNullable<ReturnType<typeof soundOutput>>;
let air: AudioBuffer | undefined;

function crack({ context, master }: Output, at: number, from: number, to: number, length: number, peak: number) {
  if (!air || air.sampleRate !== context.sampleRate) {
    air = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    const data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource(), band = context.createBiquadFilter(), envelope = context.createGain();
  source.buffer = air;
  source.loop = true;
  band.type = "bandpass";
  band.Q.value = .7;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + length);
  envelope.gain.setValueAtTime(peak, at);
  envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
  source.connect(band).connect(envelope).connect(master);
  source.start(at);
  source.stop(at + length + .02);
}

function drum({ context, master }: Output, at: number, from: number, to: number, length: number, peak: number, shape: OscillatorType = "sine") {
  const oscillator = context.createOscillator(), envelope = context.createGain();
  oscillator.type = shape;
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + length * .4);
  envelope.gain.setValueAtTime(peak, at);
  envelope.gain.exponentialRampToValueAtTime(peak * .06, at + length);
  envelope.gain.linearRampToValueAtTime(0, at + length + .02);
  oscillator.connect(envelope).connect(master);
  oscillator.start(at);
  oscillator.stop(at + length + .03);
}

function strike(play: (output: Output, now: number) => void) {
  try {
    const output = soundOutput();
    if (output) play(output, output.context.currentTime);
  } catch {
    // Audio remains optional when the browser restricts playback.
  }
}

let blows = 0;
/** A right answer: `tier` 0 to 3 is how far the combo has come. */
export const soundBlow = (tier: number) => strike((output, now) => {
  const name = tier > 1 ? `heavy${1 + blows++ % 2}` : `hit${1 + blows++ % 3}`;
  // The recordings begin with the swing; here the blow lands with the tap.
  if (playSample(output, name, { from: .045, gain: [.8, .95, .9, 1][tier] ?? 1, rate: vary() * (tier > 2 ? .92 : 1) })) return;
  crack(output, now, 3200, 900, .07 + tier * .02, .5 + tier * .08);
  drum(output, now, 190 + tier * 15, 52, .15 + tier * .03, .36 + tier * .06);
  if (tier > 1) crack(output, now + .02, 1500, 260, .2, .24);
});
export const soundHurt = () => strike((output, now) => {
  if (playSample(output, "hurt", { rate: vary() })) return;
  drum(output, now, 120, 38, .3, .5);
  crack(output, now, 900, 180, .18, .4);
});
export const soundFinale = () => strike((output, now) => {
  if (playSample(output, "finale")) return;
  drum(output, now, 200, 34, .7, .7);
  crack(output, now, 5000, 300, .8, .55);
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) => drum(output, now + .22 + i * .08, hz, hz, .5, .1, "triangle"));
});

const BASS = [98, 98, 116.54, 98, 130.81, 130.81, 116.54, 87.31];
let ticker = 0, step = 0, due = 0;
let rushing = false;
function schedule() {
  const output = soundOutput();
  // Muted or in the background: skip ahead instead of catching up later.
  if (!output) { due = 0; return; }
  const { context } = output;
  if (due < context.currentTime) due = context.currentTime + .03;
  while (due < context.currentTime + .22) {
    const at = due - context.currentTime;
    if (step % 2) { if (!playSample(output, "hat", { at, gain: .8 })) crack(output, due, 9000, 7000, .035, .16); }
    else if (!playSample(output, "kick", { at, gain: .8 })) drum(output, due, 130, 48, .14, .24);
    if (step % 4 === 2 && !playSample(output, rushing ? "clap" : "snare", { at, gain: .7 })) crack(output, due, 2600, 1300, .09, .22);
    const hz = BASS[Math.floor(step / 2) % BASS.length] * (step % 2 ? 2 : 1), length = 30 / (rushing ? 168 : 138);
    if (!playSample(output, "bass", { at, gain: .8, rate: hz / 98 })) drum(output, due, hz, hz, length * .9, .07, "triangle");
    due += length;
    step++;
  }
}
/** The beat of the fever. It gets faster for the last ten seconds. */
export const setBeatPace = (fast: boolean) => { rushing = fast; };
export function startBeat() {
  if (ticker) return;
  step = 0;
  due = 0;
  ticker = window.setInterval(() => { try { schedule(); } catch { stopBeat(); } }, 90);
}
export function stopBeat() {
  if (ticker) window.clearInterval(ticker);
  ticker = 0;
}
