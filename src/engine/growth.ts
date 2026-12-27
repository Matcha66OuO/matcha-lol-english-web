import type { Growth, GrowthWear, Progress } from "../types";
import { dayNumber, localDay } from "./activity";
import { beaten } from "./bosses";
import { brawlHalf } from "./brawl";
import { catItems, FORMS, GEAR, type Slot } from "./cat";

// Matcha the cat is the account level. Experience comes from practice, win or
// lose, so it keeps moving when the rank is stuck. It never drops, and it never
// touches matchmaking, LP, the predicted score or which questions are drawn.
export const XP = { answer: 1, correct: 1, card: 1, match: 10, win: 5, campaign: 40, step: 5, mastery: 25, placement: 40 } as const;

// Past this much in one day the rest counts for a fifth, so a marathon cannot
// replace coming back tomorrow. Mastering a weak point is always paid in full.
export const DAILY_FULL = 300;
const OVERTIME = 5;

// Quick at first, then never more than about three days for one short daily visit.
const FIRST = 40, STEP = 8, MOST = 320;
export const levelCost = (level: number) => Math.min(MOST, FIRST + STEP * (level - 1));
const RAMP = Math.ceil((MOST - FIRST) / STEP) + 1;

export function levelAt(xp: number) {
  let level = 1, into = xp;
  while (level < RAMP && into >= levelCost(level)) into -= levelCost(level++);
  if (level === RAMP) { level += Math.floor(into / MOST); into %= MOST; }
  return { level, into, need: levelCost(level) };
}
export function xpFor(level: number) {
  let total = MOST * Math.max(0, level - RAMP);
  for (let i = 1; i < Math.min(level, RAMP); i++) total += levelCost(i);
  return total;
}

// From Lv.100 on the number keeps rising and a star marks every fifty levels.
export const starsAt = (level: number) => level < 100 ? 0 : 1 + Math.floor((level - 100) / 50);
export const formAt = (level: number) => FORMS.findLastIndex(form => level >= form.level);

export function rewardAt(level: number) {
  const form = FORMS.findIndex(entry => entry.level === level);
  return { level, coins: level % 10 ? 20 : 200, form: form > 0 ? form : undefined,
    star: level >= 100 && level % 50 === 0 ? starsAt(level) : undefined,
    gear: GEAR.filter(item => item.level === level), items: catItems.filter(item => item.level === level) };
}
export type LevelReward = ReturnType<typeof rewardAt>;
// The next level that gives something to look at, not only coins.
export function nextTreat(level: number) {
  let next = level + 1;
  for (; ; next++) {
    const reward = rewardAt(next);
    if (reward.form || reward.star || reward.gear.length || reward.items.length) return reward;
  }
}

const answers = (p: Progress) => p.played + (p.casualPlayed ?? 0);
const rights = (p: Progress) => p.wins + (p.casualWins ?? 0);

// Saves from before V2.19 start from what they already did, at the same rates.
export function pastXp(p: Pick<Progress, "played" | "casualPlayed" | "wins" | "casualWins" | "weakSteps" | "masteredWeakPoints" | "campaigns" | "placements" | "duelStats">) {
  return Math.min(Number.MAX_SAFE_INTEGER, answers(p as Progress) * XP.answer + rights(p as Progress) * XP.correct
    + (p.duelStats?.matches ?? 0) * XP.match + (p.duelStats?.wins ?? 0) * XP.win + (p.campaigns ?? 0) * XP.campaign
    + p.weakSteps * XP.step + p.masteredWeakPoints * XP.mastery + Math.min(1, p.placements.length) * XP.placement);
}
export const newGrowth = (xp = 0): Growth => ({ xp, claimed: 1, day: "", today: 0, wear: {} });
export const growthOf = (p: Progress): Growth => p.growth ?? newGrowth(pastXp(p));

const paid = (raw: number) => Math.min(raw, DAILY_FULL) + Math.floor(Math.max(0, raw - DAILY_FULL) / OVERTIME);

// What one step of play was worth. Counters only ever rise through real
// answers, so claiming, spending, equipping or reopening the app pays nothing.
export function creditGrowth(before: Progress, after: Progress, at = Date.now()): Progress {
  const gain = (read: (p: Progress) => number) => Math.max(0, read(after) - read(before));
  const answered = gain(answers);
  const reviews = after.quests.reviews - (after.quests.date === before.quests.date ? before.quests.reviews : 0);
  const raw = answered * XP.answer + gain(rights) * XP.correct
    + (answered ? 0 : Math.max(0, reviews)) * XP.card
    + gain(p => p.duelStats?.matches ?? 0) * XP.match + gain(p => p.duelStats?.wins ?? 0) * XP.win
    + gain(p => p.campaigns ?? 0) * XP.campaign + gain(p => p.weakSteps) * XP.step + gain(brawlHalf);
  const always = gain(p => p.masteredWeakPoints) * XP.mastery
    + (before.placements.length ? 0 : Math.min(1, after.placements.length)) * XP.placement;
  if (!raw && !always) return after;
  const growth = growthOf(before);
  const today = localDay(at);
  // Turning the clock back does not open a second allowance.
  const later = !growth.day || dayNumber(today) > dayNumber(growth.day);
  const spent = later ? 0 : growth.today;
  return { ...after, growth: { ...growthOf(after), xp: growth.xp + always + paid(spent + raw) - paid(spent),
    day: later ? today : growth.day, today: spent + raw } };
}

export function growthStatus(p: Progress) {
  const growth = growthOf(p);
  const { level, into, need } = levelAt(growth.xp);
  return { level, into, need, left: need - into, claimed: growth.claimed, waiting: Math.max(0, level - growth.claimed),
    // The new look waits for the ceremony, so opening it is never spoiled.
    form: Math.min(formAt(growth.claimed), growth.wear.form ?? Infinity), stars: starsAt(level), wear: growth.wear };
}

export function waitingRewards(p: Progress) {
  const { level, claimed } = growthStatus(p);
  return Array.from({ length: Math.max(0, level - claimed) }, (_, i) => rewardAt(claimed + 1 + i));
}

export function claimLevels(p: Progress): Progress {
  const rewards = waitingRewards(p);
  if (!rewards.length) return p;
  const growth = growthOf(p);
  // A transformation is shown right away, even to someone who kept an old look.
  const { form: _old, ...wear } = growth.wear;
  return { ...p, coins: (p.coins ?? 0) + rewards.reduce((sum, reward) => sum + reward.coins, 0),
    growth: { ...growth, claimed: rewards.at(-1)!.level, wear: rewards.some(reward => reward.form) ? wear : growth.wear } };
}

export const gearOwned = (p: Progress, id: string) => GEAR.some(item => item.id === id
  && (item.bosses ? beaten(p.trophies) >= item.bosses : item.level <= growthOf(p).claimed));

// Passing nothing takes the slot back to how Matcha looks by default.
export function dress(p: Progress, slot: Slot | "form", choice?: string | number): Progress {
  const growth = growthOf(p);
  if (slot === "form" ? choice !== undefined && !(typeof choice === "number" && FORMS[choice] && FORMS[choice].level <= growth.claimed)
    : choice !== undefined && !(typeof choice === "string" && gearOwned(p, choice) && GEAR.some(item => item.id === choice && item.slot === slot))) return p;
  const wear = { ...growth.wear, [slot]: choice };
  if (choice === undefined) delete wear[slot];
  return { ...p, growth: { ...growth, wear: wear as GrowthWear } };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

// Repairs field by field: a damaged entry can cost a hat, never the level.
export function cleanGrowth(value: unknown, past: number, bosses = 0): Growth {
  if (!value || typeof value !== "object" || Array.isArray(value)) return newGrowth(past);
  const raw = value as Record<string, unknown>;
  const xp = whole(raw.xp) ? raw.xp : past;
  const claimed = Math.min(levelAt(xp).level, whole(raw.claimed) && raw.claimed ? raw.claimed : 1);
  const saved = raw.wear && typeof raw.wear === "object" ? raw.wear as Record<string, unknown> : {};
  const wear: GrowthWear = {};
  if (whole(saved.form) && FORMS[saved.form] && FORMS[saved.form].level <= claimed) wear.form = saved.form;
  for (const item of GEAR) if (saved[item.slot] === item.id && (item.bosses ? bosses >= item.bosses : item.level <= claimed)) wear[item.slot] = item.id;
  const day = typeof raw.day === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day) ? raw.day : "";
  return { xp, claimed, day, today: day && whole(raw.today) ? raw.today : 0, wear };
}

// Two devices: the further one counts, and a claimed level stays claimed.
export function mergeGrowth(a: Progress, b: Progress): Growth {
  const x = growthOf(a), y = growthOf(b);
  const days = [x, y].map(growth => growth.day ? dayNumber(growth.day) : 0);
  return { xp: Math.max(x.xp, y.xp), claimed: Math.max(x.claimed, y.claimed), wear: x.wear,
    ...(days[0] === days[1] ? { day: x.day, today: Math.max(x.today, y.today) }
      : days[0] > days[1] ? { day: x.day, today: x.today } : { day: y.day, today: y.today }) };
}
