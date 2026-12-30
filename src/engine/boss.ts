import { ITEM_BY_ID } from "../data/wordBank";
import type { BossRun, Progress } from "../types";
import { dayNumber, latestDay, localDay } from "./activity";
import { BOSS_BY_ID, BOSSES, SEASON_START, SEASON_YEAR, tierOf, type Trophies } from "./bosses";
import { weeklyPrize, WEEKLY_FALLBACK } from "./gifts";
import { weekIndex, weekKey } from "./weekly";

// One boss a month. Everything the player already does in a day hurts it, and
// every Monday it is back at full health: each week it can be beaten once, for
// the weekly chest and the next grade of its frame.
//
// The pressure is the week running out, never harder questions, and a week
// without a win costs nothing.
export const BOSS_HP = 13000;
export const HIT = { right: 200, theme: 100, match: 1000, opener: 1000, campaign: 1500, step: 300, mastery: 1000, card: 100, brawl: 10 } as const;
// The first part of a day hits in full and the rest for a third: five short
// days win, three keen days win, and one evening alone does not.
export const DAILY_FULL = 3200;
const OVERTIME = 3;
export const HALF_GOLD = 100;
export const BOSS_GOLD = 250;

const effective = (raw: number) => Math.min(raw, DAILY_FULL) + Math.floor(Math.max(0, raw - DAILY_FULL) / OVERTIME);

const weekNumber = (day: string) => Math.floor((dayNumber(day) - dayNumber(SEASON_START)) / 7);
// The opening boss is already waiting for anyone who arrives before its week.
const SEASON_KEY = weekKey(new Date(SEASON_START.replaceAll("-", "/")).getTime());
const runKey = (at: number) => { const key = weekKey(at); return key > SEASON_KEY ? key : SEASON_KEY; };
// A week belongs to the month its Thursday is in, as in weekKey, so a boss
// always arrives on a Monday and never changes half-way through a week.
function monthAt(at: number) {
  const day = dayNumber(localDay(at));
  const thursday = new Date((day - (day + 3) % 7 + 3) * 86400000);
  return Math.max(0, (thursday.getUTCFullYear() - SEASON_YEAR) * 12 + thursday.getUTCMonth());
}
const bossAt = (at: number) => BOSSES[monthAt(at) % BOSSES.length].id;
// The month in which this boss is next due, not counting the one under way.
export function nextVisit(id: string, at = Date.now()) {
  const place = BOSSES.findIndex(boss => boss.id === id), now = monthAt(at) % BOSSES.length;
  return `${place > now ? "" : "明年 "}${place + 1} 月`;
}
// How many more Mondays bring this week's boss back, and who follows it.
function ahead(at: number) {
  const week = (n: number) => bossAt(at + n * 7 * 86400000), id = week(0);
  let again = 0;
  while (week(again + 1) === id) again++;
  return { again, then: BOSS_BY_ID.get(week(again + 1))! };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const WEEK = /^[1-9]\d{3}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const DAY = /^\d{4}-\d{1,2}-\d{1,2}$/;

// A week of the old goals that was still running when this version arrived is
// worth almost half a boss: opening the app pays nothing by itself, the next
// right answer reaches the half-way gold. A chest already opened has paid.
export const CARRY = BOSS_HP / 2 - HIT.right;
function carried(p: Progress, at: number) {
  const week = p.weekly;
  if (week?.key !== weekKey(at) || week.chest) return 0;
  const since = (now: number, then: number) => Math.max(0, now - then);
  return Math.min(CARRY, since(p.wins + (p.casualWins ?? 0), week.wins) * HIT.right + since(p.duelStats?.matches ?? 0, week.matches) * HIT.match
    + since(p.campaigns ?? 0, week.campaigns) * HIT.campaign + since(p.weakSteps, week.steps) * HIT.step
    + since(p.masteredWeakPoints, week.mastered) * HIT.mastery);
}

const chestsOf = (run?: BossRun) => (run?.chests ?? []).filter(chest => chest.key > run!.opened);

function fell(p: Progress, run: BossRun): Progress {
  const old = p.trophies?.[run.id];
  // One win a week at most, whatever two devices or a restored backup say.
  if (old && old.last >= run.key) return { ...p, boss: run };
  // Weeks in a row with a win, whichever boss it was. A win from before this was
  // counted starts the row at one.
  const last = Object.values(p.trophies ?? {}).reduce((max, entry) => entry.last > max ? entry.last : max, "");
  const gap = last ? weekIndex(run.key) - weekIndex(last) : Infinity;
  const siegeRun = gap > 1 ? 1 : (p.records?.siegeRun ?? 1) + Number(gap === 1);
  return { ...p, boss: { ...run, chests: [...chestsOf(run), { key: run.key, id: run.id }].slice(-4) },
    records: { ...p.records, siegeRun, siege: Math.max(p.records?.siege ?? 0, siegeRun), ...(run.days && { hunt: Math.min(p.records?.hunt ?? Infinity, run.days) }) },
    trophies: { ...p.trophies, [run.id]: { kills: (old?.kills ?? 0) + 1, last: run.key, } } };
}

// Brings this week's boss in. The clock can only move it forward.
export function startBoss(p: Progress, at = Date.now()): Progress {
  const key = runKey(at), run = p.boss, id = bossAt(at);
  // Until V2.34 the boss changed every week. One of those still standing in
  // this week makes way for the month's, and keeps the damage already done.
  if (run?.key === key && run.id !== id && run.hurt < BOSS_HP) return { ...p, boss: { ...run, id } };
  if (run && run.key >= key) return p;
  const hurt = run ? 0 : carried(p, at);
  const boss: BossRun = { key, id, hurt, day: "", today: 0, opened: run?.opened ?? (p.weekly?.chest ? p.weekly.key : ""), chests: chestsOf(run), ...(!hurt && { days: 0 }),
    // It only got away when its month is over and it never fell.
    ...(run && run.id !== id && run.hurt < BOSS_HP && run.hurt > 0 && !p.trophies?.[run.id] && { fled: run.id }) };
  return { ...p, boss };
}

export const themed = (id: string, boss: string) => ITEM_BY_ID.get(id)?.topic === BOSS_BY_ID.get(boss)?.topic;

// What one step of play did to the boss, read from the same counters that pay
// Matcha's experience. Claiming, spending or reopening the app moves none.
export function creditBoss(before: Progress, after: Progress, at = Date.now()): Progress {
  const gain = (read: (p: Progress) => number) => Math.max(0, read(after) - read(before));
  const right = gain(p => p.wins + (p.casualWins ?? 0));
  const answered = gain(p => p.played + (p.casualPlayed ?? 0));
  const matches = gain(p => p.duelStats?.matches ?? 0);
  const sameDay = after.quests.date === before.quests.date;
  const reviews = after.quests.reviews - (sameDay ? before.quests.reviews : 0);
  const started = startBoss(before, at).boss!;
  const theme = right && after.items !== before.items ? Object.entries(after.items)
    .filter(([id, entry]) => entry !== before.items[id] && entry.wins > (before.items[id]?.wins ?? 0) && themed(id, started.id)).length : 0;
  const raw = right * HIT.right + Math.min(right, theme) * HIT.theme + matches * HIT.match
    + (matches && !(sameDay && before.quests.duels) ? HIT.opener : 0) + (answered ? 0 : Math.max(0, reviews)) * HIT.card
    + gain(p => p.campaigns ?? 0) * HIT.campaign + gain(p => p.weakSteps) * HIT.step + gain(p => p.masteredWeakPoints) * HIT.mastery
    + gain(p => p.brawl?.paid ?? 0) * HIT.brawl;
  if (!raw) return after;
  const today = localDay(at);
  const next = { ...after, boss: started };
  // Behind a day this save has already seen, nothing lands.
  if (started.key !== runKey(at) || dayNumber(today) < Math.max(latestDay(before), started.day ? dayNumber(started.day) : 0) || started.hurt >= BOSS_HP) return next;
  const spent = started.day === today ? started.today : 0;
  const run: BossRun = { ...started, day: today, today: spent + raw,
    // Damage from before V2.35 has no count of days, so that week sets no record.
    ...((started.days !== undefined || !started.hurt) && { days: (started.days ?? 0) + Number(started.day !== today) }),
    hurt: Math.min(BOSS_HP, started.hurt + effective(spent + raw) - effective(spent)) };
  const halfway = started.hurt < BOSS_HP / 2 && run.hurt >= BOSS_HP / 2;
  const paid = { ...next, boss: run, coins: (next.coins ?? 0) + (halfway ? HALF_GOLD : 0) };
  return run.hurt >= BOSS_HP ? fell(paid, run) : paid;
}

export function bossStatus(p: Progress, at = Date.now()) {
  const run = startBoss(p, at).boss!;
  const boss = BOSS_BY_ID.get(run.id)!;
  const trophy = p.trophies?.[run.id];
  const dead = run.hurt >= BOSS_HP;
  // Its earlier wins, not counting this week's.
  const met = (trophy?.kills ?? 0) - Number(trophy?.last === run.key);
  const line = dead ? boss.lines.beat : run.hurt >= BOSS_HP / 2 ? boss.lines.hurt : run.hurt > 0 ? boss.lines.taunt : met ? boss.lines.again : boss.lines.meet;
  const chest = chestsOf(run)[0] as { key: string; id: string } | undefined;
  return { run, boss, dead, line, chest, left: BOSS_HP - run.hurt, percent: 100 * (BOSS_HP - run.hurt) / BOSS_HP,
    today: run.day === localDay(at) ? effective(run.today) : 0, tired: run.day === localDay(at) && run.today >= DAILY_FULL,
    days: 7 - (new Date(at).getDay() + 6) % 7 + 7 * Math.max(0, -weekNumber(localDay(at))), active: run.key === runKey(at),
    // What beating it this week turns the frame into.
    next: Math.min(3, met + 1) as 1 | 2 | 3, met, ...ahead(at), fled: run.fled ? BOSS_BY_ID.get(run.fled) : undefined };
}

// The weekly chest. It waits for as long as it takes to come back for it.
export function openBossChest(p: Progress, at = Date.now()): Progress {
  const current = startBoss(p, at), run = current.boss!;
  const [chest, ...rest] = chestsOf(run);
  if (!chest) return p;
  const prize = weeklyPrize(current, chest.key);
  return { ...current, coins: (p.coins ?? 0) + BOSS_GOLD + (prize ? 0 : WEEKLY_FALLBACK),
    ...(prize && { inventory: [...(current.inventory ?? []), prize.id] }),
    boss: { ...run, opened: chest.key, chests: rest } };
}

// A key from a far future would lock every coming week out.
const sane = (key: unknown): key is string => typeof key === "string" && WEEK.test(key) && Number(key.slice(0, 4)) <= new Date().getFullYear() + 1;

export function cleanTrophies(value: unknown): Trophies {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, { kills?: unknown; last?: unknown } | null>)
    .filter(([id, entry]) => BOSS_BY_ID.has(id) && entry && whole(entry.kills) && entry.kills > 0)
    .map(([id, entry]) => [id, { kills: entry!.kills as number, last: sane(entry!.last) ? entry!.last : "" }]));
}

export function cleanBoss(value: unknown): BossRun | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const key = raw.key;
  if (!sane(key) || typeof raw.id !== "string" || !BOSS_BY_ID.has(raw.id)) return undefined;
  const day = typeof raw.day === "string" && DAY.test(raw.day) ? raw.day : "";
  const chests = (Array.isArray(raw.chests) ? raw.chests : []).filter((entry): entry is { key: string; id: string } =>
    !!entry && typeof entry === "object" && typeof entry.key === "string" && WEEK.test(entry.key) && entry.key <= key && BOSS_BY_ID.has(entry.id))
    .slice(-4).map(chest => ({ key: chest.key, id: chest.id }));
  return { key, id: raw.id, hurt: whole(raw.hurt) ? Math.min(BOSS_HP, raw.hurt) : 0, day, today: day && whole(raw.today) ? raw.today : 0,
    ...(whole(raw.days) && raw.days <= 7 && { days: raw.days }),
    opened: sane(raw.opened) ? raw.opened : "", chests,
    ...(typeof raw.fled === "string" && BOSS_BY_ID.has(raw.fled) && { fled: raw.fled }) };
}

// Two devices: the later week counts, the harder hit counts, and a chest
// opened on one is not opened again on the other.
export function mergeBoss(a: Progress, b: Progress): Pick<Progress, "boss" | "trophies"> {
  const trophies: Trophies = { ...a.trophies };
  for (const [id, entry] of Object.entries(b.trophies ?? {})) {
    const mine = trophies[id];
    trophies[id] = !mine ? entry : { kills: Math.max(mine.kills, entry.kills), last: mine.last > entry.last ? mine.last : entry.last };
  }
  const x = a.boss, y = b.boss;
  if (!x || !y) return { trophies, ...((x ?? y) && { boss: x ?? y }) };
  const [main, other] = y.key > x.key ? [y, x] : [x, y];
  const opened = x.opened > y.opened ? x.opened : y.opened;
  const chests = [...new Map([...other.chests, ...main.chests].map(chest => [chest.key, chest])).values()]
    .filter(chest => chest.key > opened).sort((u, v) => u.key < v.key ? -1 : 1).slice(-4);
  // Two devices cannot tell which days they share, so the larger count stands.
  const days = main.days === undefined || other.days === undefined ? main.days : Math.max(main.days, other.days);
  const run = main.key !== other.key ? main : { ...main, ...(days !== undefined && { days }), hurt: Math.max(main.hurt, other.hurt),
    ...(main.day === other.day ? { today: Math.max(main.today, other.today) }
      : dayNumber(other.day || "1970-1-1") > dayNumber(main.day || "1970-1-1") ? { day: other.day, today: other.today } : {}) };
  return { trophies, boss: { ...run, opened, chests } };
}

export const frameTier = (trophies: Progress["trophies"], frame?: string) => {
  const id = frame?.startsWith("frame-boss-") ? frame.slice(11) : "";
  return Math.max(1, tierOf(trophies, id)) as 1 | 2 | 3;
};
