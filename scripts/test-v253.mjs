// V2.53: 單字亂鬥 gets its fight and its beat. Plays thousands of blows on a
// stand-in canvas, and the sounds on a stand-in audio clock, to check that the
// fight never runs dry, piles up or draws nonsense, and that mute means mute.
import assert from "node:assert/strict";
import { createServer } from "vite";

let ratio = 3;
globalThis.window = Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} });
Object.defineProperty(globalThis, "devicePixelRatio", { get: () => ratio, configurable: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}

// Every number handed to the canvas has to be a real one.
const used = new Set();
function fakeCanvas(width = 390, height = 260) {
  const context = new Proxy({}, {
    get: (_, name) => (...args) => {
      used.add(name);
      for (const value of args) if (typeof value === "number") assert.ok(Number.isFinite(value), `${String(name)}(${args})`);
      if (name === "arc") assert.ok(args[2] >= 0, "a circle with a negative radius stops the drawing");
      return { addColorStop() {} };
    },
    set: (_, name, value) => { assert.ok(typeof value !== "number" || Number.isFinite(value), `${String(name)} = ${value}`); return true; },
  });
  return { width: 0, height: 0, getContext: () => context, getBoundingClientRect: () => ({ width, height }) };
}
globalThis.Image = class { complete = true; naturalWidth = 200; width = 200; height = 200; };
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

try {
  const { BrawlArena, blowTier, loadArena } = await load("components/brawlArena.ts");
  const { isBurst } = await load("engine/brawl.ts");
  loadArena();

  await check("the blows grow with the combo", () => {
    assert.deepEqual([0, 4, 5, 9, 10, 19, 20, 200].map(blowTier), [0, 0, 1, 1, 2, 2, 3, 3]);
    for (const [combo, burst, downed] of [[1, 0, 1], [5, 0, 1], [12, 0, 2], [21, 0, 3], [30, 30, 4]]) {
      const arena = new BrawlArena(fakeCanvas(), false, random);
      arena.hit(combo, 10, burst);
      assert.equal(arena.kills, downed, `${combo} combo`);
    }
  });

  await check("a long, fast round never runs out of monsters or piles up", () => {
    for (const [width, height] of [[390, 260], [360, 130], [548, 420]]) {
      const arena = new BrawlArena(fakeCanvas(width, height), false, random);
      let combo = 0;
      for (let i = 0; i < 2_000; i++) {
        // Ten answers a second at worst, with a miss now and then.
        if (random() < .03) { combo = 0; arena.miss(); }
        else { combo++; arena.hit(combo, 1_000, isBurst(combo) ? combo : 0); }
        arena.hurry = i % 200 > 150;
        for (let f = 0; f < 6; f++) arena.tick(.0167);
        assert.equal(arena.queue.length, 4);
        assert.ok(arena.effects.length <= 90 && arena.flying.length <= 10, `${arena.effects.length} effects, ${arena.flying.length} flying`);
      }
      arena.finale();
      for (let f = 0; f < 120; f++) arena.tick(.0167);
      assert.equal(arena.queue.length + arena.effects.length + arena.flying.length, 0, "the last blow leaves nothing behind");
    }
    assert.ok(!used.has("filter"), "Safari has no canvas filters");
  });

  await check("a slow phone gets a smaller picture, a battery saver only one step", () => {
    const sizeAfter = seconds => {
      const canvas = fakeCanvas(), arena = new BrawlArena(canvas, false, random);
      for (let f = 0; f < 400; f++) arena.tick(seconds);
      return canvas.width / 390;
    };
    assert.deepEqual([.0167, .0333, .06].map(sizeAfter), [2, 1.5, 1]);
    ratio = 1;
    assert.equal(sizeAfter(.0167), 1);
    ratio = 3;
  });

  await check("less motion: no shaking and no white flash", () => {
    let moved = 0;
    const canvas = fakeCanvas(), context = canvas.getContext();
    canvas.getContext = () => new Proxy(context, {
      get: (target, name) => name === "fillRect" || name === "translate" ? (...args) => { if (name === "fillRect" && args[2] === 390 && args[0] === 0) moved++; } : target[name],
      set: () => true });
    const arena = new BrawlArena(canvas, true, random);
    arena.hit(50, 100, 50);
    for (let f = 0; f < 10; f++) arena.tick(.0167);
    assert.equal(moved, 0);
  });

  // --- Sound ---------------------------------------------------------------------------
  await check("the beat follows the mute switch and stops when told", async () => {
    let started = 0, now = 0;
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0); }, linearRampToValueAtTime() {} });
    const node = extra => ({ connect: to => to, frequency: param(), gain: param(), Q: param(), start(at) { assert.ok(at >= now, "never in the past"); started++; }, stop() {}, ...extra });
    globalThis.AudioContext = class {
      state = "running"; sampleRate = 8_000; destination = {};
      get currentTime() { return now; }
      createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); }
      createBuffer(_, length) { return { sampleRate: 8_000, getChannelData: () => new Float32Array(length) }; }
      async resume() {}
    };
    let beat;
    const { setInterval: realStart, clearInterval: realStop } = globalThis;
    globalThis.setInterval = run => { beat = run; return 9; };
    globalThis.clearInterval = () => { beat = undefined; };
    try {
      const { playSound, setSoundMuted } = await load("engine/sfx.ts");
      const sound = await load("engine/brawlSound.ts");
      const during = seconds => { const before = started; for (let t = 0; t < seconds; t += .09) { now += .09; beat?.(); } return started - before; };
      sound.soundBlow(3);
      assert.equal(started, 0, "nothing before the first tap unlocks sound");
      await playSound("tap");
      started = 0;
      sound.soundBlow(3); sound.soundHurt(); sound.soundFinale();
      assert.ok(started > 5);
      sound.startBeat();
      const normal = during(6);
      assert.ok(normal > 20, `${normal} notes`);
      sound.setBeatPace(true);
      assert.ok(during(6) > normal * 1.1, "faster at the end");
      setSoundMuted(true);
      assert.equal(during(3), 0);
      sound.soundBlow(1); sound.soundHurt(); sound.soundFinale();
      started = 0;
      assert.equal(during(3), 0);
      setSoundMuted(false);
      assert.ok(during(1) < 25, "no pile of late notes after the sound comes back");
      sound.stopBeat();
      assert.equal(beat, undefined);
      assert.equal(during(2), 0);
    } finally { Object.assign(globalThis, { setInterval: realStart, clearInterval: realStop }); }
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.53: the fight in the word brawl keeps going, and keeps quiet when asked");
