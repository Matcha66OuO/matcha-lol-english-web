import { useEffect } from "react";
import { onSoundReady, soundContext } from "./sfx";
import { onSpeech } from "./speech";

// Background music (V2.54). Every screen plays the same tune in another
// arrangement; scripts/music/build.py writes the files. Nothing downloads
// until its screen opens, and nothing plays before the first tap.
export type Scene = "theme" | "cat" | "battle" | "brawl" | "king";
type Request = { scene: Scene | null; id?: string; rage?: boolean };
type Track = { bpm: number; gain: number; beats?: number; rage?: boolean };
export const TRACKS: Record<string, Track> = {
  theme: { bpm: 110, beats: 128, gain: 1.2 },
  cat: { bpm: 74, gain: 1.5 },
  // Softer: somebody is reading a question over it.
  battle: { bpm: 126, beats: 128, gain: 1.1 },
  brawl: { bpm: 156, gain: .95 },
  king: { bpm: 150, gain: 1, rage: true },
  // A king with its own tune is a key here; every other one plays "king".
  ink: { bpm: 140, gain: 1, rage: true },
  slime: { bpm: 118, gain: 1, rage: true },
  worm: { bpm: 144, gain: 1, rage: true },
  mummy: { bpm: 122, gain: 1, rage: true },
  fox: { bpm: 130, gain: 1, rage: true },
  hydra: { bpm: 156, gain: 1, rage: true },
  gargoyle: { bpm: 116, gain: 1, rage: true },
  shade: { bpm: 162, gain: 1, rage: true },
  vampire: { bpm: 126, gain: 1, rage: true },
  ghost: { bpm: 134, gain: 1, rage: true },
  kraken: { bpm: 126, gain: 1, rage: true },
  lava: { bpm: 112, gain: 1, rage: true },
  storm: { bpm: 160, gain: 1, rage: true },
};
export const trackFor = ({ scene, id }: Request) => scene === "king" && id && TRACKS[id]?.rage ? id : scene;
// 16 bars of 4 unless `beats` says otherwise. The file starts a quarter of a second before the
// loop and ends as much after it, so padding added by MP3 never reaches the seam.
const LEAD = .25, LOOP_FROM = .1;
export const loopSeconds = (track: string) => (TRACKS[track].beats ?? 64) * 60 / TRACKS[track].bpm;

// The files are at about -16 LUFS, so this leaves -30 under a fight and -27 in
// the lobby: 10 dB below the blows, and low enough that the two never clip.
const VOLUME = .21;
/** How loud the music may be right now, from 0 to 1. */
export function musicLevel(state: { hushed: boolean; speaking: boolean; ducked: boolean }) {
  return state.hushed ? 0 : state.speaking ? .06 : state.ducked ? .5 : 1;
}

let enabled = false;
let base: Request = { scene: null };
const overlays: Request[] = [];
const hushes = new Set<object>();
let speaking = false, duckUntil = 0, duckTimer = 0;
let graph: { context: AudioContext; level: GainNode } | undefined;
type Voice = { source: AudioBufferSourceNode; gain: GainNode };
let playing: { track: string; calm: Voice; rage?: Voice } | undefined;
let loading: string | undefined;
let queued = false;
const buffers = new Map<string, AudioBuffer>();

const wanted = () => overlays.at(-1) ?? base;

async function load(context: AudioContext, file: string) {
  const known = buffers.get(file);
  // Decoded music is large, up to 27 MB a file. Keep the three most recent.
  if (known) { buffers.delete(file); buffers.set(file, known); return known; }
  const response = await fetch(`${import.meta.env.BASE_URL}audio/music/${file}.mp3`);
  if (!response.ok) throw new Error(file);
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  buffers.set(file, buffer);
  for (const old of [...buffers.keys()].slice(0, -3)) buffers.delete(old);
  return buffer;
}

function fade(gain: AudioParam, to: number, seconds: number, now: number) {
  gain.setTargetAtTime(to, now, seconds / 3);
}

function settle() {
  if (!graph) return;
  const now = graph.context.currentTime, left = duckUntil - Date.now();
  const to = musicLevel({ hushed: hushes.size > 0, speaking, ducked: left > 0 });
  // Out of the way at once, back in gently.
  fade(graph.level.gain, to * VOLUME, to < 1 ? .15 : 1.2, now);
  window.clearTimeout(duckTimer);
  if (left > 0) duckTimer = window.setTimeout(settle, left + 10);
}

function mixRage(seconds: number) {
  if (!playing?.rage || !graph) return;
  const now = graph.context.currentTime, on = !!wanted().rage, { gain } = TRACKS[playing.track];
  fade(playing.calm.gain.gain, on ? 0 : gain, seconds, now);
  fade(playing.rage.gain.gain, on ? gain : 0, seconds, now);
}

function silence() {
  if (!playing || !graph) return;
  const now = graph.context.currentTime;
  for (const voice of [playing.calm, playing.rage]) if (voice) {
    fade(voice.gain.gain, 0, .5, now);
    voice.source.stop(now + .8);
  }
  playing = undefined;
}

async function follow() {
  const context = soundContext();
  if (!context || context.state !== "running") return;
  if (graph?.context !== context) {
    const level = context.createGain();
    level.gain.value = 0;
    level.connect(context.destination);
    graph = { context, level };
    playing = undefined;
    settle();
  }
  const track = enabled ? trackFor(wanted()) : null;
  if (track === (playing?.track ?? null)) {
    loading = undefined;
    return mixRage(.3);
  }
  silence();
  if (!track) { loading = undefined; return; }
  if (loading === track) return;
  loading = track;
  try {
    const files = TRACKS[track].rage ? [track, `${track}-rage`] : [track];
    const [calm, rage] = await Promise.all(files.map(file => load(context, file)));
    // The player moved on, or switched the music off, while it downloaded.
    if (loading !== track) return;
    loading = undefined;
    if (graph?.context !== context || context.state !== "running") return;
    const { level } = graph, start = context.currentTime + .05;
    const voice = (buffer: AudioBuffer): Voice => {
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = LOOP_FROM;
      source.loopEnd = LOOP_FROM + loopSeconds(track);
      gain.gain.value = 0;
      source.connect(gain).connect(level);
      source.start(start, LEAD);
      return { source, gain };
    };
    playing = { track, calm: voice(calm), rage: rage && voice(rage) };
    if (rage) mixRage(.3);
    else fade(playing.calm.gain.gain, TRACKS[track].gain, .3, start);
  } catch {
    // Offline or blocked: stay silent and try again on the next screen.
    if (loading === track) loading = undefined;
  }
}

// One screen change can drop one request and add another; answer them together.
function sync() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; void follow().catch(() => {}); });
}

export function setMusicOn(value: boolean) { enabled = value; sync(); }
/** The music of the screen underneath. `null` is silence. */
export function setMusic(scene: Scene | null) { base = { scene }; sync(); }
/** Make room for a heavy blow: about 6 dB down, then back by itself. */
export function duckMusic(ms: number) {
  duckUntil = Math.max(duckUntil, Date.now() + ms);
  settle();
}

/** Music of a screen that lies on top of another, until the returned call. */
export function holdMusic(request: Request) {
  overlays.push(request);
  sync();
  return () => { overlays.splice(overlays.indexOf(request), 1); sync(); };
}
/** No music at all until the returned call. */
export function hushMusic() {
  const token = {};
  hushes.add(token);
  settle();
  return () => { hushes.delete(token); settle(); };
}
export function useMusic(scene: Scene | null, { id, rage = false }: { id?: string; rage?: boolean } = {}) {
  useEffect(() => holdMusic({ scene, id, rage }), [scene, id, rage]);
}
/** Silence while `quiet`, such as during a listening question. */
export function useHush(quiet: boolean) {
  useEffect(() => quiet ? hushMusic() : undefined, [quiet]);
}

onSoundReady(sync);
onSpeech(active => { speaking = active; settle(); });
// Nobody wants a phone that sings in the pocket. sfx.ts resumes on return.
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
  const context = soundContext();
  if (document.hidden && context?.state === "running") void context.suspend().catch(() => {});
});
