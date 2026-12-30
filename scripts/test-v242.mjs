// V2.42: the cat changes at 30, 60, 120 and 200. Checks that nobody loses a look,
// a level or a coin in the change, and that nothing is given twice.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { unlockedCollectibles } = await load("engine/duel.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { FORMS, GEAR, catItems } = await load("engine/cat.ts");
  const g = await load("engine/growth.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { MatchaPage, LevelUp } = await load("components/Matcha.tsx");
  const start = new Date(2027, 0, 11, 10).getTime();
  const fresh = () => ({ ...initialProgress(start), onboarded: true });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const noop = () => {};
  const wrap = child => text(renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop, openMatcha: noop, claimLevels: noop, dress: noop } }, child)));

  // The curve every version from V2.19 to V2.41 used.
  const oldXp = level => { let sum = 0; for (let i = 1; i < level; i++) sum += Math.min(320, 40 + 8 * (i - 1)); return sum; };
  const oldSave = (level, claimed = level, wear = {}) => ({ ...fresh(), coins: 500, growth: { xp: oldXp(level), claimed, day: "", today: 0, wear } });

  await check("the forms Julius chose", () => {
    assert.deepEqual(FORMS.map(form => form.level), [1, 30, 60, 120, 200]);
    for (const item of [...GEAR, ...catItems]) assert.ok(item.level === Infinity || item.level <= 200, item.id);
    const stops = [...GEAR, ...catItems, ...FORMS].filter(item => item.level < Infinity).map(item => item.level);
    assert.ok(new Set(stops).size >= 22, "rewards are spread out, not piled on a few levels");
  });

  await check("an old level only ever turns into a higher one", () => {
    for (let level = 1; level <= 600; level++) assert.ok(g.levelAt(oldXp(level)).level >= level, `Lv.${level}`);
    assert.equal(g.levelAt(oldXp(10)).level, 22);
  });

  await check("everything an old save had opened stays open", () => {
    for (const level of [1, 4, 10, 24, 25, 30, 49, 50, 70, 99, 100, 150, 200]) {
      const p = reload(oldSave(level));
      assert.deepEqual([p.growth.xp, p.growth.claimed, p.growth.kept, p.coins], [oldXp(level), level, level, 500]);
      for (const item of GEAR) if (item.was <= level) assert.ok(g.gearOwned(p, item.id), `${item.id} at old Lv.${level}`);
      const have = unlockedCollectibles(p).map(item => item.id);
      for (const item of catItems) assert.equal(have.includes(item.id), item.was <= level || item.level <= level, `${item.id} at old Lv.${level}`);
      assert.equal(g.growthStatus(p).form, FORMS.findLastIndex(form => form.was <= level), `form at old Lv.${level}`);
      assert.deepEqual(reload(p), p, "and converting happens once");
    }
    assert.ok(g.growthStatus(reload(oldSave(150))).stars >= 2, "a star is not taken back");
    const worn = reload(oldSave(50, 50, { form: 2, hat: "hat-scholar", neck: "neck-scarf", fur: "fur-hojicha", scene: "scene-bamboo" }));
    assert.deepEqual(worn.growth.wear, { form: 2, hat: "hat-scholar", neck: "neck-scarf", fur: "fur-hojicha", scene: "scene-bamboo" });
  });

  await check("an unopened old level is not opened for free", () => {
    // Reached Lv.25 the old way but never tapped the gift past Lv.9.
    const p = reload(oldSave(25, 9));
    assert.equal(p.growth.kept, 9);
    assert.equal(g.growthStatus(p).form, 0);
    assert.ok(!g.gearOwned(p, "hat-headset"));
  });

  await check("the new levels pay once and never announce what is already owned", () => {
    for (const level of [10, 25, 50]) {
      let p = reload(oldSave(level));
      const waiting = g.waitingRewards(p);
      assert.equal(waiting.length, g.levelAt(oldXp(level)).level - level);
      for (const reward of waiting) {
        assert.ok(reward.form === undefined || FORMS[reward.form].was > level);
        for (const item of [...reward.gear, ...reward.items]) assert.ok(item.was > level, item.id);
      }
      p = g.claimLevels(p);
      assert.equal(p.coins, 500 + waiting.reduce((sum, reward) => sum + reward.coins, 0));
      assert.equal(g.claimLevels(reload(p)).coins, p.coins);
      assert.equal(p.growth.kept, level, "what was kept stays known");
      // A form that was kept does not play its transformation again.
      p = { ...p, growth: { ...p.growth, xp: g.xpFor(level === 10 ? 30 : level === 25 ? 60 : 120) } };
      assert.ok(g.waitingRewards(p).every(reward => reward.form === undefined || FORMS[reward.form].was > level));
    }
  });

  await check("a new player opens things at the new levels only", () => {
    let p = { ...fresh(), growth: g.newGrowth(g.xpFor(29)) };
    p = g.claimLevels(p);
    assert.equal(p.growth.kept, 1);
    assert.equal(g.growthStatus(reload(p)).form, 0);
    p = g.claimLevels({ ...p, growth: { ...p.growth, xp: g.xpFor(30) } });
    assert.equal(g.growthStatus(p).form, 1);
    assert.ok(!g.gearOwned(p, "scene-bamboo"));
  });

  await check("two devices: one converted, one not", () => {
    const old = reload(oldSave(50)), young = reload({ ...fresh(), growth: g.newGrowth(200) });
    for (const merged of [mergeSaves(old, young), mergeSaves(young, old)]) {
      const p = reload(merged);
      assert.deepEqual([p.growth.kept, p.growth.claimed], [50, 50]);
      assert.equal(g.growthStatus(p).form, 3);
    }
  });

  await check("the page explains the jump once", () => {
    const page = p => wrap(createElement(MatchaPage, { p, at: start }));
    const p = reload(oldSave(10));
    assert.match(page(p), /升級變快了.*領取 12 級的獎勵/);
    assert.doesNotMatch(page(g.claimLevels(p)), /升級變快了/);
    assert.doesNotMatch(page({ ...fresh(), growth: g.newGrowth(g.xpFor(12)) }), /升級變快了/);
    const before = { ...p, growth: { ...p.growth, xp: g.xpFor(60) } };
    assert.match(wrap(createElement(LevelUp, { rewards: g.waitingRewards(before), p: g.claimLevels(before), close: noop, onWardrobe: noop })), /Matcha 的樣子不太對勁/);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.42: the cat changes at 30, 60, 120 and 200, and every old save keeps what it had");
