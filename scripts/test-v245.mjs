// V2.45: the painted Matcha. Checks that nobody loses what the drawn one was
// wearing, that nothing unwearable is sold, and that the pictures stay small.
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

  const { GEAR, stored } = await load("engine/cat.ts");
  const shop = await load("engine/shop.ts");
  const { Shop } = await load("views/Shop.tsx");
  const text = html => html.replace(/<[^>]+>/g, "");

  await check("everyone sees the painted cat, and nothing leaves the save", () => {
    const worn = { form: 1, hat: "hat-headset", neck: "neck-scarf", fur: "fur-hojicha", scene: "scene-bamboo" };
    const p = reload(at(60, worn));
    assert.deepEqual(wear(p), worn, "the old outfit waits in the save");
    for (const save of [p, at(60), at(1)]) { assert.match(page(save), /painted-cat/); assert.doesNotMatch(page(save), /matcha-cat/); }
    assert.match(text(page(p)), /翠玉騎士/, "the name goes by the level, not by an old choice");
    assert.deepEqual(wear(reload(g.dress(p, "scene", "scene-attic"))), { ...worn, scene: "scene-attic" }, "changing the room touches nothing else");
    for (const item of GEAR.filter(item => item.level <= 60)) assert.ok(g.gearOwned(p, item.id), item.id);
  });

  await check("the shop sells nothing that has to wait", () => {
    const rich = { ...at(30), coins: 99999 };
    assert.ok(!shop.goodsLeft(rich).some(item => stored(item.kind)));
    for (let day = 0; day < 60; day++) assert.ok(!shop.openShop(rich, start + day * 86400000).shop.items.some(id => stored(shop.goodOf(id).kind)));
    assert.equal(shop.makeWish(rich, "fur-neon", start).shop?.wish, undefined);
    // Stocked by V2.43 this morning, with a coat on the shelf and one wished for.
    const today = shop.openShop(rich, start);
    const old = reload({ ...today, shop: { ...today.shop, items: ["fur-neon", ...today.shop.items.slice(1)], wish: { id: "fur-calico", day: today.shop.day } } });
    assert.equal(shop.buy(old, "fur-neon", start), old, "not for sale any more");
    const view = p => text(renderToStaticMarkup(createElement(Shop, { p, at: start, gear: p.equipped, locked: false, onVisit: noop, onBuy: noop, onWish: noop, onEquip: noop }, null)));
    assert.doesNotMatch(view(old), /霓虹色|三花色/);
    const bought = reload({ ...old, inventory: ["fur-neon"] });
    assert.match(view(bought), /霓虹色.*已買到 · 收在衣櫃/);
    assert.ok(g.gearOwned(bought, "fur-neon"));
  });

  await check("the pose follows the day", () => {
    const today = { ...at(30) };
    // V2.47.2: sleep follows the clock, so a day without practice is only mentioned.
    assert.match(page(today), /今天還沒練習.*data-pose="stand"/);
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
    for (const p of [at(30), at(30, { hat: "hat-headset" })]) assert.match(small(p), /painted-figure/);
  });

  await check("the cat avatars are painted pictures, also for an id the game no longer knows", () => {
    const draw = id => renderToStaticMarkup(createElement(AvatarSkin, { id }));
    for (const id of ["avatar-matcha", "avatar-cat-10", "avatar-cat-25", undefined, "gone"]) assert.match(draw(id), /<image href="[^"]+\.webp/, `${id}`);
  });

  await check("the pictures stay light enough for a phone", () => {
    const folder = new URL("../src/art/cat/", import.meta.url);
    const sizes = readdirSync(folder).map(file => [file, statSync(new URL(file, folder)).size]);
    for (const [file, size] of sizes) assert.ok(size < (file.startsWith("room-") ? 180_000 : 60_000), `${file} ${size}`);
    // Only the room she is in is downloaded in full, so the rest are not part of the sum (ten rooms since V2.49.1).
    assert.ok(sizes.filter(([file]) => !file.startsWith("room-") || file.endsWith("-small.webp")).reduce((sum, [, size]) => sum + size, 0) < 500_000);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1); }
console.log("v2.45: the painted Matcha moves in and nobody's outfit is lost");
