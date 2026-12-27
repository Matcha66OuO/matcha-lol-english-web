import { CAMPAIGN_CLAIM } from "./campaign";
import { chestPool, type Collectible } from "./duel";
import { dayNumber, latestDay, localDay } from "./activity";
import type { Progress } from "../types";

// Free chests: one a day for finishing the campaign, one a week for the
// three weekly goals. The contents are drawn from the date and the save, so
// reloading or opening on a second device gives the same prize.
export const DAILY_CHEST_CLAIM = 4;
export const DAILY_ITEM_CHANCE = .15;
export const DAILY_COINS = [[30, .55], [50, .33], [100, .12]] as const;
export const WEEKLY_FALLBACK = 150;

// Saves from before V2.16 have no seed of their own. Everything it is derived
// from is already in the backup, so restoring that backup cannot reroll.
export const giftSeedOf = (placements: Progress["placements"]) => placements.at(-1)?.date ?? 0;

export function seeded(p: Progress, key: string) {
  let state = 2166136261;
  for (const char of `${key}:${p.giftSeed ?? giftSeedOf(p.placements)}`)
    state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  return () => {
    state = Math.imul(state ^ state >>> 15, 2246822507) + 0x6d2b79f5 | 0;
    const mixed = Math.imul(state ^ state >>> 13, 3266489909);
    return ((mixed ^ mixed >>> 16) >>> 0) / 4294967296;
  };
}

const WEIGHT: Record<string, number> = { "普通": 55, "稀有": 30, "史詩": 12, "傳說": 3 };
function drawItem(pool: Collectible[], random: () => number): Collectible | undefined {
  const rarities = Object.keys(WEIGHT).filter(rarity => pool.some(item => item.rarity === rarity));
  let ticket = random() * rarities.reduce((sum, rarity) => sum + WEIGHT[rarity], 0);
  const rarity = rarities.find(entry => (ticket -= WEIGHT[entry]) < 0) ?? rarities.at(-1);
  const items = pool.filter(item => item.rarity === rarity);
  return items[Math.floor(random() * items.length)];
}

export function dailyChest(p: Progress, at = Date.now()) {
  const today = localDay(at);
  const claimed = p.quests.date === today ? p.quests.claimed : [];
  const opened = claimed.includes(DAILY_CHEST_CLAIM);
  return { opened, ready: !opened && claimed.includes(CAMPAIGN_CLAIM) && dayNumber(today) >= latestDay(p) };
}

export function openDailyChest(p: Progress, at = Date.now()): Progress {
  if (!dailyChest(p, at).ready) return p;
  const random = seeded(p, `day:${p.quests.date}`);
  const lucky = random() < DAILY_ITEM_CHANCE;
  const item = lucky ? drawItem(chestPool(p), random) : undefined;
  let ticket = random();
  const coins = item ? 0 : (DAILY_COINS.find(([, chance]) => (ticket -= chance) < 0) ?? DAILY_COINS[0])[0];
  return { ...p, coins: (p.coins ?? 0) + coins,
    ...(item ? { inventory: [...(p.inventory ?? []), item.id] } : {}),
    quests: { ...p.quests, claimed: [...p.quests.claimed, DAILY_CHEST_CLAIM] } };
}

// 稀有 or better while any is left, then 普通, then coins.
export function weeklyPrize(p: Progress, key: string) {
  const pool = chestPool(p);
  const better = pool.filter(item => item.rarity !== "普通");
  return drawItem(better.length ? better : pool, seeded(p, `week:${key}`));
}
