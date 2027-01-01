// The recorded sounds: every one the app asks for is in src/assets/sfx, none is
// left over, they start and end where the screen needs them, they play through
// the mute switch, and the built-in notes stand in until they have arrived.
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { createServer } from "vite";

globalThis.window = Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
const folder = new URL("../src/assets/sfx/", import.meta.url);
const files = readdirSync(folder).map(name => name.replace(/\.mp3$/, ""));

// A stand-in for the browser's audio: remembers what was played, how loud and how fast.
const played = [];
let notes = 0;
const param = () => ({ value: 1, setValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0); }, linearRampToValueAtTime() {} });
const node = extra => ({ connect: to => to, frequency: param(), gain: param(), Q: param(), playbackRate: param(), stop() {}, ...extra });
globalThis.AudioContext = class {
  state = "running"; sampleRate = 8_000; destination = {}; currentTime = 0;
  createGain() { return node(); } createBiquadFilter() { return node(); }
  createOscillator() { return node({ start() { notes++; } }); }
  createBufferSource() { return node({ start(at, from = 0) { if (this.buffer.file) played.push({ name: this.buffer.file, at, from, rate: this.playbackRate.value }); else notes++; } }); }
  createBuffer(_, length) { return { sampleRate: 8_000, getChannelData: () => new Float32Array(length) }; }
  async resume() {}
};
let online = true, fetched = 0;
globalThis.fetch = async path => {
  fetched++;
  if (!online) throw new TypeError("offline");
  return { ok: true, arrayBuffer: async () => path };
};
globalThis.OfflineAudioContext = class { async decodeAudioData(path) { return { file: /([\w]+)\.mp3/.exec(path)[1] }; } };
const heard = async run => { played.length = 0; notes = 0; await run(); await new Promise(done => setTimeout(done)); return played.map(one => one.name); };

try {
  const sfx = await load("engine/sfx.ts"), brawl = await load("engine/brawlSound.ts"), king = await load("engine/kingSound.ts"), samples = await load("engine/samples.ts");
  const { ALL_KINGS } = await load("engine/kingList.ts");
  const { hasStrike } = await load("components/KingStrike.tsx");
  const bosses = ALL_KINGS.map(boss => boss.id);

  await check("every sound asked for is there, and none is left over", () => {
    const wanted = new Set([...sfx.EVERYDAY, ...brawl.BRAWL_SAMPLES, ...bosses.flatMap(king.kingSamples)]);
    assert.deepEqual([...wanted].filter(name => !files.includes(name)), []);
    assert.deepEqual(files.filter(name => !wanted.has(name)), []);
    assert.deepEqual([...samples.SAMPLE_NAMES].sort(), [...files].sort());
  });
  await check("small enough to come with the app", () => {
    const sizes = files.map(name => statSync(new URL(`${name}.mp3`, folder)).size);
    assert.ok(Math.max(...sizes) < 30_000, "one sound");
    assert.ok(sizes.reduce((a, b) => a + b) < 1_000_000, "all of them");
  });
  await check("a boss with its own tricks also has its own three sounds", () => {
    const own = bosses.map(id => king.kingSamples(id).slice(11));
    bosses.forEach((id, i) => assert.equal(own[i].length, hasStrike(id) ? 3 : 0, id));
    assert.equal(new Set(own.flat()).size, own.flat().length, "no two bosses share one");
  });
  await check("the built-in notes stand in until the recordings arrive", async () => {
    online = false;
    await samples.loadSamples(["correct"]);
    await heard(() => sfx.playSound("tap"));
    assert.deepEqual(await heard(() => sfx.playSound("correct")), []);
    assert.ok(notes > 0);
    online = true;
    await samples.loadSamples(files);
    const before = fetched;
    await samples.loadSamples(files);
    assert.equal(fetched, before, "fetched once");
    assert.deepEqual(await heard(() => sfx.playSound("correct")), ["correct"]);
    assert.equal(notes, 0);
  });
  await check("a streak, a combo and a rare prize are heard as such", async () => {
    assert.deepEqual((await heard(() => sfx.playSound("correct", 5))).sort(), ["correct", "streak5"]);
    let pitch = 0;
    for (let combo = 1; combo <= 10; combo++) {
      const [name] = await heard(() => sfx.playSound("hit", combo));
      const now = 2 ** (Number(name.at(-1)) - 1) * played[0].rate;
      assert.ok(now > pitch, `combo ${combo} climbs`);
      assert.ok(played[0].rate < 2, "never sped up to a chirp");
      pitch = now;
    }
    for (let rarity = 0; rarity < 4; rarity++) assert.deepEqual(await heard(() => sfx.playSound("spark", rarity)), [`spark${rarity + 1}`]);
  });
  await check("the sound packs keep their own timbre", async () => {
    sfx.setSoundPack("sound-piano");
    assert.deepEqual(await heard(() => sfx.playSound("correct")), []);
    assert.ok(notes > 0);
    sfx.setSoundPack();
    assert.deepEqual(await heard(() => sfx.playSound("correct", 1, "sound-arcade")), []);
  });
  await check("every blow of every boss is heard", async () => {
    for (const id of bosses) {
      const own = king.kingSamples(id).slice(11);
      const plain = await heard(() => king.soundKingHit(id, { burst: false, broke: false, combo: 1 }));
      assert.ok(plain.some(name => name.startsWith("hit")) && plain.includes("note1"), id);
      const strong = await heard(() => king.soundKingHit(id, { burst: false, broke: false, combo: 5 }));
      assert.ok(strong.some(name => name.startsWith("heavy")), id);
      const cut = await heard(() => king.soundKingHit(id, { burst: true, broke: true, combo: 3 }));
      assert.ok(["seal", "slash", "blast"].every(name => cut.includes(name)), id);
      const struck = await heard(() => king.soundKingStrike(id, false)), raging = await heard(() => king.soundKingStrike(id, true));
      assert.ok(struck.includes("maul") && raging.includes("smash"), id);
      const fall = await heard(() => king.soundKingFall(id));
      assert.deepEqual(fall, [own[2] ?? "topple"]);
      if (own.length) assert.ok(plain.includes(own[1]) && struck.includes(own[0]), id);
    }
  });
  await check("mute means mute", async () => {
    sfx.setSoundMuted(true);
    assert.deepEqual(await heard(() => { king.soundKingHit("storm", { burst: true, broke: true, combo: 3 }); king.soundKingStrike("storm", true); king.soundKingFall("storm"); king.soundKingRage(); brawl.soundBlow(3); brawl.soundHurt(); brawl.soundFinale(); return sfx.playSound("tap"); }), []);
    assert.equal(notes, 0);
    sfx.setSoundMuted(false);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("sounds: every recorded sound is there, plays where it should and keeps quiet when asked");
