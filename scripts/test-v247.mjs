import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

// Outfits: how each one is got, what it costs, and that it only changes the look.
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const load = path => server.ssrLoadModule(`/src/${path}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const g = await load("engine/growth.ts");
  const s = await load("engine/shop.ts");
  const { GEAR } = await load("engine/cat.ts");
  const { chestPool } = await load("engine/duel.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { MatchaGain, MatchaPage } = await load("components/Matcha.tsx");
  const { RewardRoad } = await load("components/RewardRoad.tsx");
  const { Shop } = await load("views/Shop.tsx");
  const painted = await load("components/PaintedCat.tsx");
  const { PrizeReveal } = await load("components/PrizeReveal.tsx");
  const start = new Date(2027, 0, 11, 10).getTime(), DAY = 86400000, noop = () => {};
  const player = (seed = 7, more = {}) => ({ ...initialProgress(start), onboarded: true, giftSeed: seed, coins: 5000, ...more });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const outfits = GEAR.filter(item => item.slot === "outfit");
  const dress = "outfit-pink-dress", armor = "outfit-silver-armor";
  const worn = p => reload(p).growth.wear.outfit;
  const html = (type, props) => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop, openMatcha: noop, claimLevels: noop, dress: noop } }, createElement(type, props)));

  await check("every outfit says where it comes from, and none is in a chest", () => {
    const chest = new Set(chestPool(player()).map(item => item.id));
    for (const item of outfits) {
      assert.ok(item.from === "shop" ? item.sale && !item.rank : item.from === "rank" ? item.rank && !item.sale : item.from === "level" && item.level <= 200 && !item.sale && !item.rank, item.id);
      assert.ok(!chest.has(item.id), item.id);
      // V2.47.3: only the cat without clothes is there from the start.
      assert.equal(g.gearOwned(player(), item.id), item.id === "outfit-bare", item.id);
      assert.equal(g.dress(player(), "outfit", item.id).growth?.wear.outfit, item.id === "outfit-bare" ? item.id : undefined);
    }
  });

  await check("a bought dress is worn, kept, taken off and put back", () => {
    const p = { ...s.openShop(player(), start) };
    p.shop = { ...p.shop, items: [dress, ...p.shop.items.slice(1)] };
    assert.equal(s.buy({ ...p, coins: 1799 }, dress, start).coins, 1799, "not for the price of a frame");
    const own = s.buy(p, dress, start);
    assert.deepEqual([own.coins, own.shop.spent], [3200, 1800]);
    const on = g.dress(own, "outfit", dress);
    assert.equal(worn(on), dress);
    assert.equal(worn(g.dress(on, "scene", "scene-cafe")), dress, "changing the room leaves it on");
    assert.equal(worn(g.dress(on, "outfit")), undefined);
    assert.ok(g.gearOwned(reload(g.dress(on, "outfit")), dress));
    assert.equal(worn({ ...on, inventory: [] }), undefined, "not without having it");
    assert.equal(worn(mergeSaves(reload(on), reload(own))), dress, "two devices");
  });

  await check("the armour comes with the knight rank, also to whoever was there before", () => {
    const at = (step, more = {}) => player(7, { rank: { ...player().rank, step }, ...more });
    assert.ok(!g.gearOwned(at(15), armor) && g.gearOwned(at(16), armor));
    assert.ok(g.gearOwned(reload(at(16)), armor));
    const down = at(9, { peakStep: 20 });
    assert.equal(worn(g.dress(down, "outfit", armor)), armor, "a lost rank does not take it back");
    assert.ok(!g.gearOwned(at(16, { roadStep: 8, peakStep: 16 }), armor), "a placement hands its rewards over one win at a time");
    assert.match(html(RewardRoad, { p: at(16) }), /銀白盔甲/);
    assert.match(html(MatchaPage, { p: at(3), at: start }).replace(/<[^>]+>/g, ""), /銀白盔甲升到騎士貓/);
  });

  await check("whatever gives an outfit later, the save already carries it", () => {
    const gift = reload(player(7, { inventory: [armor, "outfit-from-a-newer-build"] }));
    assert.ok(g.gearOwned(gift, armor), "an id in the inventory is enough");
    assert.ok(gift.inventory.includes("outfit-from-a-newer-build"));
    const older = reload({ ...gift, growth: { ...g.growthOf(gift), wear: { outfit: "outfit-from-a-newer-build", scene: "scene-cafe" } } });
    assert.deepEqual(older.growth.wear, { scene: "scene-cafe" });
  });

  await check("an outfit or a room is on the shelf every day while one is left", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let p = player(seed, { coins: 99999 });
      for (let day = 0; day < 12; day++) {
        p = s.openShop(p, start + day * DAY);
        const left = s.goodsLeft(p).some(item => ["outfit", "scene"].includes(item.kind));
        const item = p.shop.items.find(id => ["outfit", "scene"].includes(s.goodOf(id).kind));
        assert.equal(!!item, left);
        assert.equal(new Set(p.shop.items).size, 4);
        assert.equal(p.shop.items.filter(id => s.goodOf(id).fresh).length, 2);
        if (item && day % 3 === 2) p = s.buy(p, item, start + day * DAY);
      }
    }
  });

  await check("a dress can be wished for, and every page asks the same price", () => {
    let p = s.makeWish(player(3, { coins: 1800 }), dress, start), day = 0;
    do p = s.openShop(p, start + ++day * DAY); while (!p.shop.items.includes(dress) && day < 10);
    assert.ok(day <= s.WISH_DAYS);
    const page = html(Shop, { p, at: start + day * DAY, gear: p.equipped, locked: false, onVisit: noop, onBuy: noop, onWish: noop, onEquip: noop }).replace(/<[^>]+>/g, "");
    assert.match(page, /粉色洋裝貓咪服裝 · 史詩🪙 1,800/);
    assert.equal(s.buy(p, dress, start + day * DAY).coins, 0);
  });

  await check("the same clothes at home, in the brawl and on the results", () => {
    const p = g.dress(player(7, { inventory: [dress] }), "outfit", dress), plain = player();
    for (const [type, props] of [[MatchaPage, { at: start }], [MatchaGain, { xp: 3 }]]) {
      assert.match(html(type, { ...props, p }), /outfits\/dress-(stand|sleep)/);
    }
    assert.match(html(MatchaGain, { p: plain }), /cat\/stand/);
  });

  await check("a wish that can be paid for shows on the coins, and goes with the purchase", () => {
    let p = s.makeWish(player(3, { coins: 1799 }), dress, start), day = 0;
    assert.equal(s.wishArrived(p, start), false);
    do p = s.openShop(p, start + ++day * DAY); while (!p.shop.items.includes(dress));
    assert.equal(s.wishArrived(p, start + day * DAY), false, "not while the coins are short");
    p = { ...p, coins: 1800 };
    assert.equal(s.wishArrived(p, start + day * DAY), true);
    assert.equal(s.wishArrived(s.buy(p, dress, start + day * DAY), start + day * DAY), false);
  });

  await check("an outfit and the room it goes with get an effect, and only together", () => {
    const page = (outfit, scene) => html(MatchaPage, { at: start, p: player(7, { inventory: GEAR.map(item => item.id), growth: { ...g.newGrowth(0), wear: { outfit, scene } } }) });
    for (const item of outfits) {
      if (!item.match) { for (const scene of [undefined, "scene-attic", "scene-music"]) assert.doesNotMatch(page(item.id, scene), /cat-set|cat-match/, item.id); continue; }
      const room = item.match === "plain" ? { name: "晨光茶屋" } : GEAR.find(entry => entry.id === item.match && entry.slot === "scene");
      assert.ok(room, item.id);
      const away = room.id ? undefined : "scene-attic";
      assert.match(page(item.id, room.id), /cat-set/);
      assert.match(page(item.id, room.id), /成套了/);
      assert.doesNotMatch(page(item.id, away), /cat-set/);
      assert.ok(page(item.id, away).includes(`配上房間「${room.name}」`));
      assert.doesNotMatch(page(undefined, room.id), /cat-set/);
    }
    assert.ok(outfits.filter(item => item.match).length >= 4);
  });

  await check("whatever is bought steps out with its picture and name", () => {
    for (const good of s.GOODS) {
      const view = html(PrizeReveal, { good, tag: "買到了！", gear: {}, onEquip: noop, close: noop });
      assert.ok(view.includes(good.name) && /<(img|svg|span class="swatch|span class="[a-z-]*(art|frame|preview|glyph|title|swatch))/.test(view), good.id);
    }
  });

  await check("an outfit never makes anyone stronger", () => {
    const own = player(7, { inventory: [dress] });
    const { growth: _a, ...rest } = g.dress(own, "outfit", dress), { growth: _b, ...base } = own;
    assert.deepEqual(rest, base);
    for (const item of outfits) assert.ok(!["power", "attack", "stats"].some(key => key in item), item.id);
  });

  await check("hats go on every outfit, collars only on a bare neck, in every pose", () => {
    const { layers, WearArt } = painted, poses = ["stand", "wave", "tea", "stretch", "jump", "sad", "sleep"];
    const names = (wear, pose) => layers(wear, pose).map(layer => { assert.ok(layer.src, JSON.stringify([wear, pose])); return layer.src.split("/").pop(); });
    const looks = [undefined, ...outfits.map(item => item.id)];
    for (const item of GEAR.filter(entry => ["hat", "neck"].includes(entry.slot))) {
      assert.match(html(WearArt, { id: item.id, size: 40 }), new RegExp(`${item.id}-small`), item.id);
      for (const outfit of looks) for (const pose of poses) {
        const seen = names({ outfit, [item.slot]: item.id }, pose), on = seen.includes(`${item.id}.webp`);
        assert.equal(on, item.slot === "hat" ? !["outfit-mage", "outfit-knight", "outfit-king"].includes(outfit) : outfit === "outfit-bare" && pose !== "sleep", `${item.id} ${outfit} ${pose}`);
        // Only one hat at a time: the painted bow and headset make room.
        if (item.slot === "hat" && on && outfit !== "outfit-bare") {
          const two = layers({ outfit, hat: item.id }, pose), [base, head] = outfit === "outfit-silver-armor" ? [two[1], two[0]] : two;
          assert.match(base.style.mask, /url\("[^"]+"\)/); assert.match(head.src, /head-/);
        }
      }
    }
    for (const outfit of looks) for (const pose of poses) assert.equal(names({ outfit }, pose).length, 1, "nothing extra without a hat");
  });

  await check("a hat put on before the new cat is back on, and starters are free", () => {
    const p = player(7, { growth: { ...g.newGrowth(g.xpFor(80)), claimed: 80, kept: 80, wear: { hat: "hat-scholar", neck: "neck-tie", fur: "fur-hojicha" } } });
    assert.deepEqual(reload(p).growth.wear, { hat: "hat-scholar", neck: "neck-tie", fur: "fur-hojicha" });
    assert.match(html(MatchaPage, { p, at: start }), /hat-scholar\.webp/);
    for (const [slot, id] of [["hat", "hat-bow"], ["neck", "neck-bandana"], ["outfit", "outfit-bare"]]) assert.equal(reload(g.dress(player(), slot, id)).growth.wear[slot], id);
    const jobs = ["outfit-warrior", "outfit-mage", "outfit-archer", "outfit-thief"];
    assert.equal(painted.layers({ outfit: "outfit-bare", hat: "hat-bow" }, "stand").length, 2, "a bare head only gets the hat");
    const ranger = claimed => g.gearOwned(player(7, { growth: { ...g.newGrowth(0), claimed } }), "outfit-ranger");
    assert.deepEqual([ranger(59), ranger(60)], [false, true], "the ranger comes with the form of that name");
    const knight = claimed => g.gearOwned(player(7, { growth: { ...g.newGrowth(0), claimed } }), "outfit-knight");
    assert.deepEqual([knight(119), knight(120)], [false, true], "so does the knight");
    const king = claimed => g.gearOwned(player(7, { growth: { ...g.newGrowth(0), claimed } }), "outfit-king");
    assert.deepEqual([king(199), king(200)], [false, true], "and the king");
    for (const [claimed, mine] of [[9, false], [10, true]]) for (const id of jobs) assert.equal(g.gearOwned(player(7, { growth: { ...g.newGrowth(0), claimed } }), id), mine);
  });

  await check("the pictures stay light enough for a phone", () => {
    const folder = new URL("../src/art/cat/outfits/", import.meta.url);
    for (const file of readdirSync(folder)) assert.ok(statSync(new URL(file, folder)).size < (file.includes("-small") ? 25_000 : 60_000), file);
    const chests = new URL("../src/art/chest/", import.meta.url);
    for (const kind of ["daily", "weekly", "shop"]) for (const state of ["closed", "open"])
      assert.ok(statSync(new URL(`${kind}-${state}.webp`, chests)).size < 60_000, `${kind} chest ${state}`);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1); }
console.log("v2.47: Matcha has clothes, and every one says where it came from");
