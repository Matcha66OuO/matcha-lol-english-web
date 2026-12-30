import type { Kings, KingTry, Progress } from "../types";
import { dayNumber, latestDay, localDay, newActivity } from "./activity";
import { seeded } from "./gifts";
import { loadFight, newFight, tryOf, type Fight } from "./kingFight";
import { ALL_KINGS, INK, INK_RANK, KING_BY_ID, KINGS, type King } from "./kingList";
import { peakStep } from "./rankRewards";
import { reviewWeakPoint } from "./srsEngine";
import { weekKey } from "./weekly";

// When a boss can be fought, what a fight leaves in the save and what it pays (V2.48).
//
// A weekly boss gives one try a week and the monthly one a try a month. The try is
// written down from its first question on, so closing the app neither loses it nor
// gives another. Only where things came from is stored: wins, seals and scrolls. How
// strong they make the cat is worked out each time (power.ts), so the numbers can
// change later without touching a save.
export const SEAL_CHANCE = .05;
export const SEAL_POWER = 2;      // percent of attack and health, added up: 24 with all twelve, which is the most the battle game can take
export const MAX_SCROLLS = 30;
export const SPARE_SCROLL = 30;   // gold for a scroll that no longer fits
export const SCROLLS = [["100", .5], ["60", .4], ["10", .1]] as const;
export type ScrollKind = typeof SCROLLS[number][0];
export const FILED_PER_DAY = 10;  // misses sent to the reviews
const PER_ANSWER = 4;             // quick picks that weigh as much as one full question

export const newKings = (): Kings => ({ tries: {}, wins: {}, seals: {}, scrolls: { 100: 0, 60: 0, 10: 0 }, day: "", filed: 0 });

/** The week of the weekly bosses turns on Thursday, at midnight on the player's own clock. */
export function kingWeek(at: number) {
  const date = new Date(at);
  return weekKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 3, 12).getTime());
}
export const kingMonth = (at: number) => `${new Date(at).getFullYear()}-${String(new Date(at).getMonth() + 1).padStart(2, "0")}`;
export const keyFor = (id: string, at: number) => id === INK.id ? kingMonth(at) : kingWeek(at);

const rankIndex = (step: number) => step < 28 ? Math.floor(step / 4) : step - 21;
/** Weekly bosses are open to everyone as soon as they are painted; the monthly one waits for its rank. */
export const isOpen = (p: Progress, king: King) => !!king.ready && (king.id !== INK.id || rankIndex(peakStep(p)) >= INK_RANK);

/** `clock` means the device's date is behind a try this save already used. */
export type TryState = "new" | "going" | "win" | "lose" | "clock";
export function tryState(p: Progress, id: string, at = Date.now()): TryState {
  const last = p.kings?.tries[id], key = keyFor(id, at);
  return !last || last.key < key ? "new" : last.key > key ? "clock" : last.over ?? "going";
}

export function kingStatus(p: Progress, at = Date.now()) {
  const kings = p.kings ?? newKings(), now = new Date(at);
  const list = ALL_KINGS.map(king => {
    const state = tryState(p, king.id, at), wins = kings.wins[king.id] ?? 0, monthly = king.id === INK.id;
    return { king, monthly, open: isOpen(p, king), state, wins, last: state === "new" ? undefined : kings.tries[king.id],
      sealed: monthly ? !!wins : !!kings.seals[king.id], marks: Math.min(king.marks, wins) };
  });
  const weekly = list.filter(entry => entry.open && !entry.monthly);
  return { list, left: weekly.filter(({ state }) => state === "new" || state === "going").length, weekly: weekly.length,
    days: (4 - now.getDay() + 7) % 7 || 7, monthDays: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1,
    seals: KINGS.filter(king => kings.seals[king.id]).length, scrolls: kings.scrolls };
}
export const scrollCount = (kings: Kings) => SCROLLS.reduce((sum, [kind]) => sum + kings.scrolls[kind], 0);

/** Starts this week's or month's try, or carries on with it. Null when it is used up. */
export function enterFight(p: Progress, id: string, at = Date.now()): Fight | null {
  const state = tryState(p, id, at);
  if (!isOpen(p, KING_BY_ID.get(id)!)) return null;
  return state === "new" ? newFight(p, id, keyFor(id, at)) : state === "going" ? loadFight(p, id, p.kings!.tries[id]) : null;
}

export type KingPrize = { coins: number; scrolls: ScrollKind[]; spare: number; seal?: "full" | "lucky"; first: boolean };
/** What winning this try pays. Drawn from the save and the week, so a restored backup gives the same. */
export function prizeFor(p: Progress, id: string, key: string): KingPrize {
  const kings = p.kings ?? newKings(), king = KING_BY_ID.get(id)!, monthly = id === INK.id, wins = kings.wins[id] ?? 0;
  const random = seeded(p, `king:${key}:${id}`), lucky = random() < SEAL_CHANCE;
  const drawn = Array.from({ length: monthly ? 2 : 1 }, () => {
    let ticket = random();
    return (SCROLLS.find(([, chance]) => (ticket -= chance) < 0) ?? SCROLLS[0])[0];
  });
  const scrolls = drawn.slice(0, Math.max(0, MAX_SCROLLS - scrollCount(kings))), spare = drawn.length - scrolls.length;
  const seal = monthly || kings.seals[id] ? undefined : wins + 1 >= king.marks ? "full" as const : lucky ? "lucky" as const : undefined;
  return { coins: king.coins + spare * SPARE_SCROLL, scrolls, spare, seal, first: !wins };
}

/** Every reward for a win goes through here, once. First-win gifts and the rare outfit belong in this
 *  function and in prizeFor: `prize.first` says it is the first win and `wins` how many there have been. */
function payWin(p: Progress, id: string, key: string): Progress {
  const kings = p.kings!, prize = prizeFor(p, id, key), scrolls = { ...kings.scrolls };
  for (const kind of prize.scrolls) scrolls[kind]++;
  return { ...p, coins: (p.coins ?? 0) + prize.coins, kings: { ...kings, scrolls, wins: { ...kings.wins, [id]: (kings.wins[id] ?? 0) + 1 },
    seals: prize.seal ? { ...kings.seals, [id]: key } : kings.seals } };
}

/** What a fight that ended adds outside the boss page: misses to review, answers to the daily count. */
function learn(p: Progress, fight: Fight, at: number): Progress {
  const kings = p.kings ?? newKings(), today = localDay(at);
  const later = !kings.day || dayNumber(today) > dayNumber(kings.day), filed = later ? 0 : kings.filed;
  const filing = [...new Set(fight.missed)].filter(id => !p.weakPoints[id]).slice(0, Math.max(0, FILED_PER_DAY - filed));
  let next = p;
  for (const id of filing) next = { ...next, ...reviewWeakPoint(next, id, false, at), lastStudyId: p.lastStudyId };
  if (dayNumber(today) >= latestDay(p))
    for (let i = 0; i < Math.floor(fight.right / PER_ANSWER); i++) next = { ...next, ...newActivity(next, at) };
  return { ...next, kings: { ...kings, day: later ? today : kings.day, filed: filed + filing.length } };
}

/** Writes a fight into the save: called when it starts, after every answer and when it ends.
 *  Practice is only recorded once, when it is over or left. */
export function recordFight(p: Progress, fight: Fight, at = Date.now()): Progress {
  if (fight.practice) return fight.asked ? learn(p, fight, at) : p;
  const kings = p.kings ?? newKings(), last = kings.tries[fight.king];
  // Another tab or an older screen never rewrites what has already been answered.
  if (last && (last.key > fight.key || last.key === fight.key && (last.over || last.asked + last.breaks > fight.asked + fight.breaks))) return p;
  const next = { ...p, kings: { ...kings, tries: { ...kings.tries, [fight.king]: tryOf(fight) } } };
  if (!fight.over) return next;
  const learned = learn(next, fight, at);
  return fight.over === "win" ? payWin(learned, fight.king, fight.key) : learned;
}

// Save ------------------------------------------------------------------------
const WEEK = /^[1-9]\d{3}-W(0[1-9]|[1-4]\d|5[0-3])$/, MONTH = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;
const sane = (key: unknown, shape: RegExp): key is string => typeof key === "string" && shape.test(key) && Number(key.slice(0, 4)) <= new Date().getFullYear() + 1;
const whole = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
const table = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

function cleanTry(id: string, value: unknown): KingTry | undefined {
  const raw = table(value), king = KING_BY_ID.get(id);
  if (!king || !sane(raw.key, id === INK.id ? MONTH : WEEK)) return undefined;
  const hp = Math.min(king.hits, whole(raw.hp)), hearts = Math.min(king.hearts, whole(raw.hearts)), asked = whole(raw.asked), right = Math.min(asked, whole(raw.right));
  const place = (at: unknown) => typeof at === "number" && Number.isInteger(at) && at >= -1 && at < 4294967296 ? at : -1;
  // Damage never turns into a win, nor into a second try.
  const over = raw.over === "win" || raw.over === "lose" ? raw.over : hp && hearts ? undefined : "lose" as const;
  return { key: raw.key, hp, hearts, asked, right, combo: Math.min(right, whole(raw.combo)), best: Math.min(right, whole(raw.best)), breaks: whole(raw.breaks), word: place(raw.word), line: place(raw.line),
    missed: Array.isArray(raw.missed) ? raw.missed.filter((entry): entry is string => typeof entry === "string" && entry.length <= 80).slice(0, king.hearts + 1) : [], ...(over && { over }) };
}

/** Repairs field by field: a damaged entry never costs the rest. */
export function cleanKings(value: unknown): Kings | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const day = typeof raw.day === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day) ? raw.day : "";
  let room = MAX_SCROLLS;
  const scrolls = Object.fromEntries(SCROLLS.map(([kind]) => {
    const count = Math.min(room, whole(table(raw.scrolls)[kind]));
    room -= count;
    return [kind, count];
  })) as Kings["scrolls"];
  return { tries: Object.fromEntries(Object.entries(table(raw.tries)).flatMap(([id, entry]) => { const kept = cleanTry(id, entry); return kept ? [[id, kept]] : []; })),
    wins: Object.fromEntries(Object.entries(table(raw.wins)).filter(([id, count]) => KING_BY_ID.has(id) && whole(count))) as Kings["wins"],
    seals: Object.fromEntries(Object.entries(table(raw.seals)).filter(([id, at]) => KINGS.some(king => king.id === id) && sane(at, WEEK))) as Kings["seals"],
    scrolls, day, filed: day ? Math.min(FILED_PER_DAY, whole(raw.filed)) : 0 };
}

/** Two devices: a try used on either is used, the better end counts, and nothing is paid twice. */
export function mergeKings(a?: Kings, b?: Kings): Kings | undefined {
  if (!a || !b) return a ?? b;
  const keys = (x: object, y: object) => [...new Set([...Object.keys(x), ...Object.keys(y)])];
  const most = <T extends Record<string, number>>(x: T, y: T) => Object.fromEntries(keys(x, y).map(id => [id, Math.max(x[id] ?? 0, y[id] ?? 0)])) as T;
  const weight = (entry: KingTry) => (entry.over === "win" ? 2e6 : entry.over ? 1e6 : 0) + entry.asked + entry.breaks;
  const later = (x?: KingTry, y?: KingTry) => !x || !y ? x ?? y : x.key !== y.key ? x.key > y.key ? x : y : weight(y) > weight(x) ? y : x;
  const [x, y] = [a, b].map(kings => kings.day ? dayNumber(kings.day) : 0);
  const seals = { ...b.seals, ...a.seals };
  for (const id in seals) if (a.seals[id] && b.seals[id] && b.seals[id] < a.seals[id]) seals[id] = b.seals[id];
  return { tries: Object.fromEntries(keys(a.tries, b.tries).map(id => [id, later(a.tries[id], b.tries[id])!])), wins: most(a.wins, b.wins), seals, scrolls: most(a.scrolls, b.scrolls),
    day: y > x ? b.day : a.day, filed: x === y ? Math.max(a.filed, b.filed) : y > x ? b.filed : a.filed };
}
