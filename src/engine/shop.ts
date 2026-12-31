import type { Progress, Shop } from "../types";
import { dayNumber, localDay } from "./activity";
import { GEAR, stored, type Slot } from "./cat";
import { COLLECTIBLES, unlockedCollectibles, type Collectible } from "./duel";
import { seeded } from "./gifts";

// The daily shop (V2.43): four things a day, two made for the shop and two from
// the old collection, at a price that only depends on how rare they are. One of
// the four is always an outfit or a room (V2.47). Titles,
// badges and everything won from a boss, a rank or a mode are never sold.
export const PRICE: Record<string, number> = { "普通": 200, "稀有": 400, "史詩": 900, "傳說": 2000 };
// An outfit changes the whole cat in every pose, so it costs about twice as much.
export const OUTFIT_PRICE: Record<string, number> = { "稀有": 900, "史詩": 1800, "傳說": 3000 };
// A special edition of an avatar costs about half as much again as the original.
export const SPECIAL_PRICE: Record<string, number> = { "史詩": 1400, "傳說": 3000 };
export const SHOP_ODDS: Record<string, number> = { "普通": 50, "稀有": 32, "史詩": 14, "傳說": 4 };
export const SHELF = 4;
const FRESH = 2;
// A wish turns up on one of the next seven days and then stays until it is bought.
export const WISH_DAYS = 7;

export type Good = { id: string; kind: Collectible["kind"] | Slot; name: string; rarity: string; fresh: boolean; special?: boolean };
export const GOODS: Good[] = [
  ...COLLECTIBLES.filter(item => item.sale || !item.limited && item.kind !== "title" && item.kind !== "badge").map(({ id, kind, name, rarity, sale, special }) => ({ id, kind, name, rarity, fresh: !!sale, special })),
  ...GEAR.filter(item => item.sale).map(({ id, slot, name, sale }) => ({ id, kind: slot, name, rarity: sale!, fresh: true })),
];
export const priceOf = (item: Good) => (item.kind === "outfit" ? OUTFIT_PRICE : item.special ? SPECIAL_PRICE : PRICE)[item.rarity];
const dressing = (item: Good) => item.kind === "outfit" || item.kind === "scene";
export const goodOf = (id?: string) => GOODS.find(item => item.id === id);
export function goodsLeft(p: Progress) {
  const owned = new Set([...(p.inventory ?? []), ...unlockedCollectibles(p).map(item => item.id)]);
  // Nobody pays for a coat that cannot be worn yet.
  return GOODS.filter(item => !owned.has(item.id) && !stored(item.kind));
}

export const newShop = (): Shop => ({ day: "", items: [], spent: 0 });
const shopOf = (p: Progress): Shop => p.shop ?? newShop();
const later = (a: string, b: string) => !b || (!!a && dayNumber(a) >= dayNumber(b)) ? a : b;

// When the wish arrives is settled the moment it is made, so neither reloading
// nor asking for the same thing twice in a day changes it.
export function wishOf(p: Progress) {
  const wish = shopOf(p).wish;
  const item = wish && goodsLeft(p).find(entry => entry.id === wish.id);
  if (!wish || !item) return null;
  const from = dayNumber(wish.day);
  return { item, due: from + 1 + Math.floor(seeded(p, `wish:${wish.id}:${wish.day}`)() * WISH_DAYS), last: from + WISH_DAYS };
}

// On today's shelf and paid for with what is in the purse: worth a sign.
export function wishArrived(p: Progress, at = Date.now()) {
  const wish = p.shop?.wish && wishOf(p);
  return !!wish && (p.coins ?? 0) >= priceOf(wish.item) && openShop(p, at).shop!.items.includes(wish.item.id);
}

function draw(pool: Good[], random: () => number) {
  const rarities = Object.keys(SHOP_ODDS).filter(rarity => pool.some(item => item.rarity === rarity));
  let ticket = random() * rarities.reduce((sum, rarity) => sum + SHOP_ODDS[rarity], 0);
  const rarity = rarities.find(entry => (ticket -= SHOP_ODDS[entry]) < 0) ?? rarities.at(-1);
  const items = pool.filter(item => item.rarity === rarity);
  return items[Math.floor(random() * items.length)];
}

function restock(p: Progress, day: string): string[] {
  const random = seeded(p, `shop:${day}`);
  const before = shopOf(p).items;
  const left = goodsLeft(p), picked: Good[] = [];
  const wish = wishOf(p);
  // It may have been drawn before its day: once on the shelf, it stays.
  if (wish && (dayNumber(day) >= wish.due || before.includes(wish.item.id))) picked.push(wish.item);
  const take = (pool: Good[]) => {
    const open = pool.filter(item => !picked.includes(item));
    // Yesterday's four rest for a day while there is anything else to show.
    const other = open.filter(item => !before.includes(item.id));
    const item = draw(other.length ? other : open, random);
    if (item) picked.push(item);
  };
  // While there is one to sell, even if it was here yesterday.
  if (!picked.some(dressing)) take(left.filter(dressing));
  for (const fresh of [true, false]) {
    const pool = left.filter(item => item.fresh === fresh);
    while (picked.filter(item => item.fresh === fresh).length < Math.min(FRESH, pool.length)) take(pool);
  }
  // One side is sold out: the other fills the shelf.
  while (picked.length < Math.min(SHELF, left.length)) take(left);
  return picked.sort((a, b) => Number(b.fresh) - Number(a.fresh)).map(item => item.id);
}

// Today's shelf. It is written down on the first visit, so buying or opening a
// chest does not swap the rest, and a clock turned back shows the same four.
export function openShop(p: Progress, at = Date.now()): Progress {
  const shop = shopOf(p), today = localDay(at);
  if (shop.day && dayNumber(today) <= dayNumber(shop.day)) return p;
  return { ...p, shop: { ...shop, day: today, items: restock(p, today) } };
}
export const shopIsNew = (p: Progress, at = Date.now()) => openShop(p, at) !== p;

export function buy(p: Progress, id: string, at = Date.now()): Progress {
  const open = openShop(p, at), shop = shopOf(open);
  const item = goodsLeft(open).find(entry => entry.id === id);
  if (!item || !shop.items.includes(id) || (p.coins ?? 0) < priceOf(item)) return p;
  const { wish, ...rest } = shop;
  return { ...open, coins: (p.coins ?? 0) - priceOf(item), inventory: [...(p.inventory ?? []), id],
    shop: { ...rest, spent: shop.spent + priceOf(item), ...(wish && wish.id !== id ? { wish } : {}) } };
}

// Changing your mind is free, but the wait starts again.
export function makeWish(p: Progress, id: string, at = Date.now()): Progress {
  const open = openShop(p, at), shop = shopOf(open);
  if (shop.wish?.id === id || !goodsLeft(open).some(item => item.id === id)) return p;
  return { ...open, shop: { ...shop, wish: { id, day: later(shop.day, localDay(at)) } } };
}

const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(value);
export function cleanShop(value: unknown): Shop | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const raw = value as Record<string, unknown>;
  const wish = raw.wish as { id?: unknown; day?: unknown } | undefined;
  const day = isDay(raw.day) ? raw.day : "";
  return { day, items: day && Array.isArray(raw.items) ? [...new Set(raw.items.filter(id => goodOf(id)))].slice(0, SHELF) : [],
    spent: Number.isSafeInteger(raw.spent) && (raw.spent as number) >= 0 ? raw.spent as number : 0,
    ...(wish && typeof wish === "object" && goodOf(wish.id as string) && isDay(wish.day) ? { wish: { id: wish.id as string, day: wish.day } } : {}) };
}

export function mergeShop(a?: Shop, b?: Shop): Shop | undefined {
  if (!a || !b) return a ?? b;
  const shelf = later(a.day, b.day) === a.day ? a : b;
  const wish = !a.wish || !b.wish ? a.wish ?? b.wish : later(a.wish.day, b.wish.day) === a.wish.day ? a.wish : b.wish;
  return { day: shelf.day, items: shelf.items, spent: Math.max(a.spent, b.spent), ...(wish ? { wish } : {}) };
}
