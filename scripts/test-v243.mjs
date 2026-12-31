// V2.43: the daily shop. Nothing on the shelf can be rerolled, bought twice or
// had for less, a wish always comes, and older saves open it without a scratch.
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
  const { COLLECTIBLES, chestPool, unlockedCollectibles } = await load("engine/duel.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { GEAR } = await load("engine/cat.ts");
  const { dress, gearOwned, growthOf } = await load("engine/growth.ts");
  const { sourceOf } = await load("engine/profile.ts");
  const s = await load("engine/shop.ts");
  const { Shop } = await load("views/Shop.tsx");
  const { AvatarSkin } = await load("components/AvatarSkin.tsx");
  const { CatRoom } = await load("components/MatchaCat.tsx");
  const DAY = 86400000, start = new Date(2027, 0, 8, 10).getTime();
  const player = (seed = 1, more = {}) => ({ ...initialProgress(start - seed * 1234567), onboarded: true, coins: 5000, ...more });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const kinds = items => items.map(id => s.goodOf(id).fresh);

  await check("four a day: two made for the shop, two from the old collection, nothing owned", () => {
    for (let seed = 1; seed <= 60; seed++) {
      let p = player(seed), before = [];
      for (let day = 0; day < 12; day++) {
        p = s.openShop(p, start + day * DAY);
        const { items } = p.shop;
        assert.equal(new Set(items).size, 4);
        assert.deepEqual(kinds(items), [true, true, false, false]);
        const left = new Set(s.goodsLeft(p).map(item => item.id));
        assert.ok(items.every(id => left.has(id)));
        // V2.47 keeps one place for an outfit or a room: the last one left stays on it.
        const dressing = [...left].filter(id => ["outfit", "scene"].includes(s.goodOf(id).kind));
        assert.ok(!items.some(id => before.includes(id) && !(dressing.length === 1 && dressing[0] === id)), "yesterday's four take a rest");
        before = items;
        p = s.buy(p, items[day % 4], start + day * DAY);
      }
    }
  });

  await check("badges, titles and every other limited reward are never for sale", () => {
    const sold = new Set(s.GOODS.map(item => item.id));
    for (const item of COLLECTIBLES) if (item.limited && !item.sale || ["badge", "title"].includes(item.kind)) assert.ok(!sold.has(item.id), item.id);
    for (const item of GEAR) assert.equal(sold.has(item.id), !!item.sale, item.id);
    const fresh = s.GOODS.filter(item => item.fresh);
    assert.equal(fresh.length, 30, "16 of V2.43, the music room of V2.45, the dress of V2.47, the raincoat and kimono of V2.47.3, ten special editions of V2.49.1");
    const chest = new Set(chestPool(player()).map(item => item.id));
    assert.equal(chest.size, 51, "the chest is what it was");
    for (const item of fresh) {
      assert.ok(!chest.has(item.id), "a chest never opens to something new");
      const entry = COLLECTIBLES.find(other => other.id === item.id);
      if (entry) assert.equal(sourceOf(entry), "商城");
    }
  });

  await check("rarity on the shelf follows the published odds", () => {
    // Place 0 is the one for outfits and rooms since V2.47; the next is open to everything.
    const seen = {};
    for (let seed = 1; seed <= 4000; seed++) { const rarity = s.goodOf(s.openShop(player(seed), start).shop.items[1]).rarity; seen[rarity] = (seen[rarity] ?? 0) + 1; }
    for (const [rarity, odds] of Object.entries(s.SHOP_ODDS)) assert.ok(Math.abs(seen[rarity] / 40 - odds) < 3.5, `${rarity} ${seen[rarity] / 40}`);
  });

  await check("reloading, chests, purchases and the clock do not reroll the shelf", () => {
    const p = s.openShop(player(), start);
    assert.equal(s.openShop(p, start + 3600000), p);
    assert.equal(s.shopIsNew(p, start), false);
    assert.deepEqual(reload(p).shop, p.shop);
    assert.deepEqual(s.openShop(player(), start).shop, p.shop, "the same save draws the same four");
    const richer = { ...p, inventory: [...p.inventory, "avatar-fox"] };
    assert.deepEqual(s.openShop(richer, start + 60000).shop.items, p.shop.items);
    const tomorrow = s.openShop(p, start + DAY);
    assert.notDeepEqual(tomorrow.shop.items, p.shop.items);
    assert.equal(s.openShop(tomorrow, start - 5 * DAY), tomorrow, "a clock turned back shows the same shelf");
    const bought = s.buy(p, p.shop.items[0], start);
    assert.deepEqual(bought.shop.items, p.shop.items, "the others stay");
  });

  await check("a purchase costs the price once and only for what is on the shelf", () => {
    const p = s.openShop(player(), start), id = p.shop.items[1], price = s.PRICE[s.goodOf(id).rarity];
    const next = s.buy(p, id, start);
    assert.equal(next.coins, p.coins - price);
    assert.equal(next.shop.spent, price);
    assert.ok(next.inventory.includes(id));
    assert.equal(s.buy(next, id, start), next, "not twice");
    const poor = { ...p, coins: price - 1 };
    assert.equal(s.buy(poor, id, start), poor);
    const other = s.GOODS.find(item => !p.shop.items.includes(item.id) && s.goodsLeft(p).includes(item)).id;
    assert.equal(s.buy(p, other, start), p);
    assert.equal(s.buy(p, "title-990", start), p);
    // Bought at five to midnight, tapped at one past: yesterday's shelf is gone.
    const late = s.buy(p, id, start + DAY);
    assert.ok(late === p || late.shop.day !== p.shop.day);
  });

  await check("a wish comes within seven days and waits to be bought", () => {
    const days = new Set();
    for (let seed = 1; seed <= 150; seed++) {
      const id = ["frame-dragon", "avatar-ninetails", "avatar-fox", "scene-market"][seed % 4];
      let p = s.makeWish(player(seed, { coins: 0 }), id, start);
      assert.equal(s.makeWish(p, id, start), p);
      let day = 0;
      do p = s.openShop(p, start + ++day * DAY); while (!p.shop.items.includes(id) && day < 20);
      const { due, last } = s.wishOf(p);
      assert.ok(day <= s.WISH_DAYS && due <= last, `${day}`);
      days.add(day);
      const promised = [...Array(5)].every((_, i) => s.openShop(p, start + (day + i) * DAY).shop.items.includes(id));
      assert.ok(promised, "stays while there are no coins");
      const got = s.buy({ ...p, coins: 3000 }, id, start + day * DAY);
      assert.equal(got.shop.wish, undefined);
      assert.ok(!s.openShop(got, start + (day + 1) * DAY).shop.items.includes(id));
    }
    assert.ok(days.size >= 6, "not always the same wait");
    // Asking again for the same thing later the same day gives the same date.
    const first = s.makeWish(player(9), "frame-dragon", start), back = s.makeWish(s.makeWish(first, "frame-boba", start), "frame-dragon", start);
    assert.equal(s.wishOf(first).due, s.wishOf(back).due);
    assert.equal(s.makeWish(player(9), "badge-first", start).shop, undefined);
  });

  await check("one side sold out, everything sold out", () => {
    const fresh = s.GOODS.filter(item => item.fresh).map(item => item.id), old = s.GOODS.filter(item => !item.fresh).map(item => item.id);
    assert.deepEqual(kinds(s.openShop(player(1, { inventory: fresh }), start).shop.items), [false, false, false, false]);
    assert.deepEqual(kinds(s.openShop(player(1, { inventory: old }), start).shop.items), [true, true, true, true]);
    assert.equal(s.openShop(player(1, { inventory: [...old, ...fresh.slice(1)] }), start).shop.items.length, 1);
    assert.deepEqual(s.openShop(player(1, { inventory: [...old, ...fresh] }), start).shop.items, []);
  });

  await check("fur and rooms from the shop are worn like the rest, and kept", () => {
    const p = player();
    assert.equal(dress(p, "fur", "fur-neon"), p);
    const own = { ...p, inventory: ["fur-neon", "scene-beach"] };
    const worn = dress(dress(own, "fur", "fur-neon"), "scene", "scene-beach");
    assert.deepEqual([growthOf(reload(worn)).wear.fur, growthOf(reload(worn)).wear.scene], ["fur-neon", "scene-beach"]);
    assert.ok(gearOwned(reload(worn), "fur-neon") && !gearOwned(worn, "fur-calico"));
    assert.equal(growthOf(reload({ ...worn, inventory: [] })).wear.fur, undefined, "not without buying it");
    const skin = { ...p, inventory: ["avatar-shiba", "frame-boba"], equipped: { ...p.equipped, avatar: "avatar-shiba", frame: "frame-boba" } };
    assert.deepEqual([reload(skin).equipped.avatar, reload(skin).equipped.frame], ["avatar-shiba", "frame-boba"]);
  });

  await check("older and damaged saves, and two devices", () => {
    const { shop: _none, ...old } = player();
    assert.equal(reload(old).shop, undefined);
    assert.equal(reload(old).coins, 5000);
    for (const bad of [7, [], "x", { day: "soon", items: ["title-990"], spent: -3, wish: { id: "nope", day: "2027-1-8" } }]) {
      const p = reload({ ...player(), shop: bad });
      assert.equal(p.coins, 5000);
      assert.equal(s.openShop(p, start).shop.items.length, 4);
    }
    const a = s.openShop(player(), start), phone = s.buy(a, a.shop.items[0], start), pad = s.makeWish(s.openShop(a, start + DAY), "frame-dragon", start + DAY);
    for (const merged of [mergeSaves(phone, pad), mergeSaves(pad, phone)]) {
      assert.equal(merged.shop.day, pad.shop.day);
      assert.equal(merged.shop.spent, phone.shop.spent);
      assert.equal(merged.shop.wish.id, "frame-dragon");
      assert.ok(unlockedCollectibles(merged).length >= unlockedCollectibles(phone).length);
      const again = s.buy(merged, phone.shop.items[0], start + DAY);
      assert.equal(again, merged);
    }
  });

  await check("the page says what a thing costs and what is missing", () => {
    const noop = () => {};
    const page = (p, locked = false) => renderToStaticMarkup(createElement(Shop, { p, at: start, gear: p.equipped, locked, onVisit: noop, onBuy: noop, onWish: noop, onEquip: noop }, null)).replace(/<[^>]+>/g, "");
    const p = s.openShop(player(), start);
    for (const id of p.shop.items) assert.ok(page(p).includes(s.goodOf(id).name));
    assert.match(page(p), /今日上架14 小時後換新貨/);
    assert.match(page({ ...p, coins: 0 }), /還差/);
    assert.match(page(s.buy(p, p.shop.items[0], start)), /已買到/);
    assert.match(page(s.makeWish(p, "frame-dragon", start)), /許願中：金龍盤繞框最晚 1\/15 上架/);
    for (const item of s.GOODS.filter(item => item.fresh)) {
      const plain = item.kind === "scene" ? createElement(CatRoom, {}) : createElement(AvatarSkin, {});
      const art = item.kind === "scene" ? createElement(CatRoom, { scene: item.id }) : item.kind === "avatar" ? createElement(AvatarSkin, { id: item.id }) : createElement(AvatarSkin, { frame: item.id });
      if (item.kind !== "fur" && item.kind !== "outfit") assert.notEqual(renderToStaticMarkup(art), renderToStaticMarkup(plain), `${item.id} has its own picture`);
    }
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1); }
console.log("Daily shop checks passed.");
