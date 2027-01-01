// V2.54: background music. Runs the player on a stand-in audio clock to check
// that it stays silent when it must (switched off, listening questions, spoken
// words, reading and exams), never plays two tunes at once, and loops cleanly.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createServer } from "vite";

const listeners = {};
globalThis.window = globalThis;
globalThis.document = { hidden: false, addEventListener: (name, run) => (listeners[name] ??= []).push(run) };
class Param {
  value = 0;
  setValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime() {}
  linearRampToValueAtTime() {}
  setTargetAtTime(value) { assert.ok(Number.isFinite(value) && value >= 0); this.value = value; }
}
const sources = [];
const node = () => ({ gain: new Param(), frequency: new Param(), connect(next) { this.next = next; return next; }, start() {}, stop() {} });
class FakeContext {
  state = "suspended"; currentTime = 1; destination = { speaker: true }; changed = [];
  createGain() { return node(); }
  createOscillator() { return node(); }
  createBufferSource() {
    const source = { ...node(), start: (at, from) => { source.from = from; sources.push(source); }, stop: () => { source.over = true; } };
    return source;
  }
  addEventListener(_, run) { this.changed.push(run); }
  to(state) { this.state = state; for (const run of this.changed) run(); }
  async resume() { this.to("running"); }
  async suspend() { this.to("suspended"); }
  async decodeAudioData(file) { return { file }; }
}
let context;
globalThis.AudioContext = class extends FakeContext { constructor() { super(); context = this; } };
const asked = [];
let offline = false, slow;
globalThis.fetch = async url => {
  const file = url.match(/audio\/music\/(.+)\.mp3$/)[1];
  asked.push(file);
  if (slow) await slow;
  return { ok: !offline, arrayBuffer: async () => file };
};
const tick = () => new Promise(done => setTimeout(done, 5));
const live = () => sources.filter(source => !source.over);
const names = () => live().map(source => source.buffer.file);
/** What reaches the speaker from the tunes that are playing. */
const heard = () => live().reduce((sum, { next }) => sum + next.gain.value * next.next.gain.value, 0);

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}

try {
  const music = await load("engine/music.ts"), sfx = await load("engine/sfx.ts"), speech = await load("engine/speech.ts");

  await check("nothing downloads or plays before the first tap", async () => {
    music.setMusicOn(true);
    music.setMusic("theme");
    await tick();
    assert.deepEqual([asked, sources], [[], []]);
    await sfx.playSound("unlock");
    await tick();
    assert.deepEqual(names(), ["theme"]);
    assert.ok(heard() > 0);
  });

  await check("music plays with the sound effects switched off", async () => {
    sfx.setSoundMuted(true);
    assert.ok(heard() > 0, "the two switches are separate");
    assert.ok(live()[0].next.next.next.speaker, "music does not pass the effects' mute");
    sfx.setSoundMuted(false);
  });

  await check("one tune at a time, and the same one never restarts", async () => {
    music.setMusic("theme");
    await tick();
    assert.equal(sources.length, 1);
    music.setMusic("battle");
    await tick();
    assert.deepEqual(names(), ["battle"]);
    const leave = music.holdMusic({ scene: "brawl" });
    await tick();
    assert.deepEqual(names(), ["brawl"]);
    leave();
    await tick();
    assert.deepEqual(names(), ["battle"]);
    music.setMusic(null);
    await tick();
    assert.deepEqual(names(), [], "reading and exams are silent");
  });

  await check("a slow download never starts a tune the player already left", async () => {
    let arrive;
    slow = new Promise(done => { arrive = done; });
    music.setMusic("cat");
    await tick();
    music.setMusic("theme");
    await tick();
    music.setMusic("cat");
    await tick();
    music.setMusic(null);
    await tick();
    arrive();
    slow = undefined;
    await tick();
    assert.deepEqual(names(), []);
    music.setMusic("cat");
    await tick();
    assert.deepEqual(names(), ["cat"]);
  });

  await check("offline stays silent, then recovers", async () => {
    offline = true;
    const leave = music.holdMusic({ scene: "king" });
    await tick();
    assert.deepEqual(names(), []);
    offline = false;
    leave();
    await tick();
    assert.deepEqual(names(), ["cat"]);
  });

  await check("a king: two layers in step, rage swaps them without a restart", async () => {
    let leave = music.holdMusic({ scene: "king", id: "nobody" });
    await tick();
    assert.deepEqual(names(), ["king", "king-rage"], "a king without its own tune plays the common one");
    const [calm, rage] = live();
    assert.ok(calm.next.gain.value > 0 && rage.next.gain.value === 0);
    leave();
    leave = music.holdMusic({ scene: "king", id: "nobody", rage: true });
    await tick();
    assert.deepEqual(live(), [calm, rage]);
    assert.ok(calm.next.gain.value === 0 && rage.next.gain.value > 0);
    leave();
    for (const id of ["ink", "slime", "worm", "mummy", "fox", "hydra", "gargoyle", "shade", "vampire", "ghost", "kraken", "lava", "storm"]) {
      leave = music.holdMusic({ scene: "king", id });
      await tick();
      assert.deepEqual(names(), [id, `${id}-rage`], "its own tune");
      leave();
    }
    await tick();
  });

  await check("listening questions are silent, spoken words push the music away", async () => {
    const full = heard();
    const one = music.hushMusic(), two = music.hushMusic();
    assert.equal(heard(), 0);
    one();
    assert.equal(heard(), 0, "two reasons to be quiet need two releases");
    two();
    assert.equal(heard(), full);
    globalThis.Audio = class { playbackRate = 1; preservesPitch = true; play() { return Promise.resolve(); } pause() {} load() {} removeAttribute() {} };
    speech.speakListening("a.mp3", "Hello.", "US", false, null, {});
    assert.ok(heard() > 0 && heard() < full * .1, "a voice is at least 20 dB clearer");
    speech.stopSpeech();
    assert.equal(heard(), full);
  });

  await check("a heavy blow lowers the music about 6 dB and lets it back", async () => {
    const full = heard();
    music.duckMusic(30);
    assert.ok(Math.abs(heard() / full - .5) < .01);
    await new Promise(done => setTimeout(done, 70));
    assert.equal(heard(), full);
  });

  await check("the switch and the background stop it", async () => {
    music.setMusicOn(false);
    await tick();
    assert.deepEqual(names(), []);
    music.setMusicOn(true);
    await tick();
    assert.deepEqual(names(), ["cat"]);
    document.hidden = true;
    for (const run of listeners.visibilitychange) run();
    await tick();
    assert.equal(context.state, "suspended", "no music in the pocket");
    document.hidden = false;
  });

  await check("every tune has its files, and each file is longer than its loop", async () => {
    const wanted = Object.entries(music.TRACKS).flatMap(([name, { rage }]) => rage ? [name, `${name}-rage`] : [name]);
    assert.deepEqual(readdirSync("public/audio/music").sort(), wanted.map(name => `${name}.mp3`).sort());
    for (const file of wanted) {
      // Constant 128 kbit/s: 16,000 bytes are one second.
      const seconds = readFileSync(`public/audio/music/${file}.mp3`).length / 16_000, loop = music.loopSeconds(file.replace("-rage", ""));
      assert.ok(seconds > loop + .45 && seconds < loop + .75, `${file}: ${seconds} seconds for a loop of ${loop}`);
    }
    for (const source of sources) assert.ok(source.loop && source.from > source.loopStart && source.loopEnd > source.loopStart + 20);
  });

  await check("offline install leaves the music out; the switch survives in the save", async () => {
    assert.ok(/listening\|music/.test(readFileSync("vite.config.ts", "utf8")));
    if (existsSync("dist/sw.js")) assert.ok(!readFileSync("dist/sw.js", "utf8").includes("audio/music/"));
    const { initialProgress, parseProgress } = await load("engine/storage.ts");
    const fresh = initialProgress();
    assert.equal(fresh.music, true);
    const old = structuredClone(fresh);
    delete old.music;
    assert.equal(parseProgress(JSON.stringify(old), false).music, true, "saves from before V2.54 start with music");
    assert.equal(parseProgress(JSON.stringify({ ...fresh, music: false }), false).music, false);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`V2.54：${failures.length} 項沒過`); process.exit(1); }
console.log("V2.54 背景音樂：全部通過");
process.exit(0);
