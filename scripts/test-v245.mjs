// V2.45: the painted Matcha. Checks that nobody loses what the drawn one was
// wearing, that the choice survives a reload, and that the pictures stay small.
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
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
  const g = await load("engine/growth.ts");
  const { localDay } = await load("engine/activity.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { AvatarSkin } = await load("components/AvatarSkin.tsx");
  const { MatchaGain, MatchaPage } = await load("components/Matcha.tsx");
  const start = new Date(2027, 0, 11, 10).getTime();
  const at = (level, wear = {}) => ({ ...initialProgress(start), onboarded: true, growth: { ...g.newGrowth(g.xpFor(level)), claimed: level, kept: level, wear } });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const wear = p => p.growth.wear;
  const noop = () => {};
  const page = p => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop, openMatcha: noop, claimLevels: noop, dress: noop } }, createElement(MatchaPage, { p, at: start })));

  await check("an old save keeps its outfit and its drawn cat", () => {
    for (const worn of [{ hat: "hat-headset" }, { neck: "neck-bell" }, { fur: "fur-hojicha" }, { form: 0 }, { form: 1, hat: "hat-headset", neck: "neck-scarf", fur: "fur-hojicha", scene: "scene-bamboo" }]) {
      const p = reload(at(60, worn));
      assert.deepEqual(wear(p), worn);
      assert.equal(g.painted(wear(p)), false);
      assert.doesNotMatch(page(p), /painted-cat/);
    }
    assert.ok(g.painted(wear(reload(at(60)))), "nothing on: the painted one");
    assert.ok(g.painted(wear(reload(at(60, { scene: "scene-bamboo" })))), "a room is not clothing");
  });

  await check("switching back and forth loses nothing and survives a reload", () => {
    const worn = { hat: "hat-headset", fur: "fur-hojicha", scene: "scene-bamboo" };
    const paint = g.dress(at(60, worn), "look");
    assert.deepEqual(wear(reload(paint)), { ...worn, look: "paint" });
    assert.match(page(reload(paint)), /painted-cat/);
    assert.equal(wear(g.dress(paint, "scene", "scene-attic")).look, "paint", "a new room keeps the look");
    const back = g.dress(paint, "neck", "neck-scarf");
    assert.deepEqual(wear(reload(back)), { ...worn, neck: "neck-scarf" });
    let bare = at(60, { hat: "hat-headset" });
    bare = g.dress(bare, "hat");
    assert.equal(g.painted(wear(reload(bare))), false, "a hat off does not swap the cat");
    assert.deepEqual(wear(g.dress(bare, "look")), {});
    for (const junk of ["x", 3, null, {}]) assert.deepEqual(wear(reload(at(60, { look: junk, hat: "hat-headset" }))), { hat: "hat-headset" });
  });

  await check("the pose follows the day", () => {
    const today = { ...at(30) };
    assert.match(page(today), /data-pose="sleep"/);
    today.growth = { ...today.growth, day: localDay(start), today: 20 };
    assert.match(page(today), /data-pose="stand"/);
    assert.match(page({ ...today, log: { ...today.log, matches: [[start - 60000, 1, 5, -1]] } }), /data-pose="sad"/);
    assert.match(page({ ...today, log: { ...today.log, matches: [[start - 3 * 86400000, 1, 5, -1]] } }), /data-pose="stand"/, "an old loss is forgotten");
  });

  await check("rooms: two are open to everyone, one is earned, one is sold", () => {
    assert.ok(g.gearOwned(at(1), "scene-cafe"));
    assert.ok(!g.gearOwned(at(29), "scene-attic") && g.gearOwned(at(30), "scene-attic"));
    assert.ok(!g.gearOwned(at(200), "scene-music") && g.gearOwned({ ...at(1), inventory: ["scene-music"] }, "scene-music"));
  });

  await check("word brawl and results show the same cat as its room", () => {
    const small = p => renderToStaticMarkup(createElement(MatchaGain, { p, xp: 3 }));
    assert.match(small(at(30)), /painted-figure/);
    assert.doesNotMatch(small(at(30, { hat: "hat-headset" })), /painted-figure/);
  });

  await check("the cat avatars are pictures the shared card can carry, the rest are untouched", () => {
    const draw = id => renderToStaticMarkup(createElement(AvatarSkin, { id }));
    for (const id of ["avatar-matcha", "avatar-cat-10", "avatar-cat-25", undefined, "gone"]) assert.match(draw(id), /<image href="data:image\/webp;base64,/, `${id}`);
    for (const id of ["avatar-fox", "avatar-mooncat", "avatar-cat-50", "avatar-cat-100"]) assert.doesNotMatch(draw(id), /<image/, id);
  });

  await check("the pictures stay light enough for a phone", () => {
    const folder = new URL("../src/art/cat/", import.meta.url);
    const sizes = readdirSync(folder).map(file => [file, statSync(new URL(file, folder)).size]);
    for (const [file, size] of sizes) assert.ok(size < (file.startsWith("room-") ? 180_000 : 60_000), `${file} ${size}`);
    assert.ok(sizes.reduce((sum, [, size]) => sum + size, 0) < 900_000);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1); }
console.log("v2.45: the painted Matcha moves in and nobody's outfit is lost");
