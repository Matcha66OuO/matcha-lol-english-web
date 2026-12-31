// The recorded sounds in src/assets/sfx, built by scripts/sound/make.py. They are
// fetched ahead of time and played through the same output as every other sound,
// so the mute switch covers them. A sound that has not arrived yet is not played
// late: play() says so and the caller falls back on the small built-in one.
const FILES = import.meta.glob<string>("../assets/sfx/*.mp3", { eager: true, query: "?no-inline", import: "default" });
const url = (name: string) => FILES[`../assets/sfx/${name}.mp3`];
export const SAMPLE_NAMES = Object.keys(FILES).map(path => path.slice(path.lastIndexOf("/") + 1, -4));

const ready = new Map<string, AudioBuffer>();
const asked = new Set<string>();
type Output = { context: AudioContext; master: AudioNode };
export type Take = { gain?: number; rate?: number; at?: number; from?: number };

/** Fetches these sounds; one that fails can be asked for again. */
export async function loadSamples(names: readonly string[]) {
  if (typeof OfflineAudioContext === "undefined") return;
  // Decoding does not need the live output, which stays locked until the first tap.
  const decoder = new OfflineAudioContext(2, 1, 44100);
  await Promise.all(names.map(async name => {
    if (asked.has(name) || !url(name)) return;
    asked.add(name);
    try {
      const response = await fetch(url(name));
      if (!response.ok) throw new Error(String(response.status));
      ready.set(name, await decoder.decodeAudioData(await response.arrayBuffer()));
    } catch { asked.delete(name); }
  }));
}

/** Plays it `at` seconds from now, leaving out its first `from` seconds. False when it is not there. */
export function playSample({ context, master }: Output, name: string, { gain = 1, rate = 1, at = 0, from = 0 }: Take = {}) {
  const buffer = ready.get(name);
  if (!buffer) return false;
  const source = context.createBufferSource(), level = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  level.gain.value = gain;
  source.connect(level).connect(master);
  source.start(context.currentTime + at, from);
  return true;
}
/** A little higher or lower each time, so repeated blows do not sound copied. */
export const vary = (by = .05) => 1 + (Math.random() * 2 - 1) * by;
