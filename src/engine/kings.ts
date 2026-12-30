import type { Kings, Progress } from "../types";
import { dayNumber, latestDay, localDay, newActivity } from "./activity";
import { seeded } from "./gifts";
import type { Fight } from "./kingFight";
import { ALL_KINGS, INK, KING_BY_ID, KINGS } from "./kingList";
import { peakStep } from "./rankRewards";
import { reviewWeakPoint } from "./srsEngine";
import { weekKey } from "./weekly";

// What the weekly bosses keep in the save and what they pay (V2.46).
//
// Only where things came from is stored: wins, seals and scrolls. How strong
// they make the cat is worked out each time (power.ts), so the numbers can
// change later without touching a save.
export const PRIZES_PER_WEEK = 3;
export const SEAL_CHANCE = .05;
export const SEAL_POWER = 2;      // percent of attack and health, added up
export const MAX_SCROLLS = 30;
export const SPARE_SCROLL = 30;   // gold for a scroll that no longer fits
export const SCROLLS = [["100", .5], ["60", .4], ["10", .1]] as const;
export type ScrollKind = typeof SCROLLS[number][0];
export const FILED_PER_DAY = 10;  // misses sent to the reviews
const PER_ANSWER = 4;             // quick picks that weigh as much as one full question
const RECENT = 120;

export const newKings = (key = ""): Kings => ({ key, won: [], modes: [], marks: {}, seals: {}, extra: {}, scrolls: { 100: 0, 60: 0, 10: 0 }, fights: 0, day: "", filed: 0, recent: [] });

/** The save as of this week. A clock turned back stays in the week already seen. */
export function kingsOf(p: Progress, at = Date.now()): Kings {
  const kings = p.kings ?? newKings(), key = weekKey(at);
  return key > kings.key ? { ...kings, key, won: [], modes: [] } : kings;
}

const rankIndex = (step: number) => step < 28 ? Math.floor(step / 4) : step - 21;
/** Reaching a rank once opens its boss for good. */
export const isOpen = (p: Progress, rank: number) => rankIndex(peakStep(p)) >= rank;

// Playing the other modes makes the cat hit harder for the rest of the week.
const MODES: [id: string, label: string, count: (p: Progress) => number][] = [
  ["duel", "積分對戰", p => p.duelStats?.matches ?? 0], ["drill", "自由練習", p => p.drillCorrect ?? 0], ["brawl", "單字亂鬥", p => p.brawl?.rounds ?? 0],
  ["read", "閱讀模式", p => p.articlesRead], ["exam", "模擬考", p => p.exams?.[0]?.at ?? 0],
];
export const MODE_NAMES = MODES.map(([id, label]) => ({ id, label }));
export function creditModes(before: Progress, after: Progress, at = Date.now()): Progress {
  const played = MODES.filter(([, , count]) => count(after) > count(before)).map(([id]) => id);
  if (!played.length) return after;
  const kings = kingsOf(after, at);
  if (kings.key !== weekKey(at) || played.every(id => kings.modes.includes(id))) return after;
  return { ...after, kings: { ...kings, modes: [...new Set([...kings.modes, ...played])] } };
}

export function kingStatus(p: Progress, at = Date.now()) {
  const kings = kingsOf(p, at), active = kings.key === weekKey(at);
  const weekly = kings.won.filter(id => id !== INK.id).length;
  const list = ALL_KINGS.map(king => {
    const open = isOpen(p, king.rank), won = kings.won.includes(king.id), final = king.id === INK.id;
    return { king, open, won, final, marks: Math.min(king.marks, kings.marks[king.id] ?? 0), sealed: final ? !!kings.marks.ink : !!kings.seals[king.id], extra: kings.extra[king.id] ?? 0,
      // Whether a win now would pay. The last boss does not use up the weekly three.
      pays: open && active && !won && (final || weekly < PRIZES_PER_WEEK) };
  });
  return { kings, active, list, left: Math.max(0, PRIZES_PER_WEEK - weekly), days: 7 - (new Date(at).getDay() + 6) % 7,
    seals: KINGS.filter(king => kings.seals[king.id]).length, scrolls: scrollCount(kings) };
}
export const scrollCount = (kings: Kings) => SCROLLS.reduce((sum, [kind]) => sum + kings.scrolls[kind], 0);

export type KingPrize = { coins: number; mark: boolean; seal?: "full" | "lucky"; scrolls: ScrollKind[]; spare: number; first: boolean };
/** What this win pays. Drawn from the week and the save, so a restored backup gives the same. */
export function prizeFor(p: Progress, id: string, at = Date.now()): KingPrize | null {
  const { kings, list } = kingStatus(p, at);
  const entry = list.find(({ king }) => king.id === id);
  if (!entry?.pays) return null;
  const { king, final, sealed } = entry;
  const random = seeded(p, `king:${kings.key}:${id}`);
  const lucky = random() < SEAL_CHANCE;
  const first = final && !sealed;
  // The boss of the player's own rank pays one more, and so does the last one.
  const top = final || !isOpen(p, king.rank + 1) || king.rank === KINGS.length - 1;
  const drawn = Array.from({ length: first ? 0 : top ? 2 : 1 }, () => {
    let ticket = random();
    return (SCROLLS.find(([, chance]) => (ticket -= chance) < 0) ?? SCROLLS[0])[0];
  });
  const scrolls = drawn.slice(0, Math.max(0, MAX_SCROLLS - scrollCount(kings))), spare = drawn.length - scrolls.length;
  const seal = final || sealed ? undefined : (kings.marks[id] ?? 0) + 1 >= king.marks ? "full" as const : lucky ? "lucky" as const : undefined;
  return { coins: king.coins + spare * SPARE_SCROLL, mark: !final && !sealed, seal, scrolls, spare, first };
}

export function settleFight(p: Progress, fight: Fight, at = Date.now()): Progress {
  if (!fight.asked) return p;
  const prize = fight.over === "win" ? prizeFor(p, fight.king, at) : null;
  const kings = kingsOf(p, at), today = localDay(at);
  const later = !kings.day || dayNumber(today) > dayNumber(kings.day);
  const filed = later ? 0 : kings.filed;
  const filing = [...new Set(fight.missed)].filter(id => !p.weakPoints[id]).slice(0, Math.max(0, FILED_PER_DAY - filed));
  let next = p;
  for (const id of filing) next = { ...next, ...reviewWeakPoint(next, id, false, at), lastStudyId: p.lastStudyId };
  if (dayNumber(today) >= latestDay(p))
    for (let i = 0; i < Math.floor(fight.right / PER_ANSWER); i++) next = { ...next, ...newActivity(next, at) };
  const scrolls = { ...kings.scrolls };
  for (const kind of prize?.scrolls ?? []) scrolls[kind]++;
  return { ...next, coins: (p.coins ?? 0) + (prize?.coins ?? 0), kings: { ...kings, scrolls,
    won: prize ? [...kings.won, fight.king] : kings.won,
    marks: prize ? { ...kings.marks, [fight.king]: (kings.marks[fight.king] ?? 0) + 1 } : kings.marks,
    seals: prize?.seal ? { ...kings.seals, [fight.king]: kings.key } : kings.seals,
    // A lucky seal can come early, so marks after it are counted on their own.
    extra: prize && kings.seals[fight.king] ? { ...kings.extra, [fight.king]: (kings.extra[fight.king] ?? 0) + 1 } : kings.extra,
    fights: kings.fights + 1, day: later ? today : kings.day, filed: filed + filing.length,
    recent: [...new Set([...fight.seen, ...kings.recent])].slice(0, RECENT) } };
}

// Save ------------------------------------------------------------------------
const WEEK = /^[1-9]\d{3}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const week = (key: unknown): key is string => typeof key === "string" && WEEK.test(key) && Number(key.slice(0, 4)) <= new Date().getFullYear() + 1;
const whole = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
const table = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const list = (value: unknown, keep: (id: string) => boolean) =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && keep(id)))] : [];

/** Repairs field by field: a damaged entry never costs the rest. */
export function cleanKings(value: unknown): Kings | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>, key = week(raw.key) ? raw.key : "";
  const day = typeof raw.day === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day) ? raw.day : "";
  let room = MAX_SCROLLS;
  const scrolls = Object.fromEntries(SCROLLS.map(([kind]) => {
    const count = Math.min(room, whole(table(raw.scrolls)[kind]));
    room -= count;
    return [kind, count];
  })) as Kings["scrolls"];
  const marks = Object.fromEntries(Object.entries(table(raw.marks)).filter(([id, count]) => KING_BY_ID.has(id) && whole(count))) as Kings["marks"];
  const seals = Object.fromEntries(Object.entries(table(raw.seals)).filter(([id, at]) => KINGS.some(king => king.id === id) && week(at))) as Kings["seals"];
  // A save from before `extra` still knows how many marks went past the full card.
  const extra = Object.fromEntries(KINGS.filter(king => seals[king.id]).map(king => {
    const kept = table(raw.extra)[king.id];
    return [king.id, kept === undefined ? Math.max(0, (marks[king.id] ?? 0) - king.marks) : whole(kept)];
  }).filter(([, count]) => count)) as Kings["extra"];
  return { key, won: key ? list(raw.won, id => KING_BY_ID.has(id)) : [], modes: key ? list(raw.modes, id => MODES.some(([mode]) => mode === id)) : [],
    marks, seals, extra, scrolls, fights: whole(raw.fights), day, filed: day ? Math.min(FILED_PER_DAY, whole(raw.filed)) : 0,
    recent: list(raw.recent, id => id.length <= 80).slice(0, RECENT) };
}

/** Two devices: the later week counts, and nothing won on either is lost or paid twice. */
export function mergeKings(a?: Kings, b?: Kings): Kings | undefined {
  if (!a || !b) return a ?? b;
  const most = (x: Record<string, number>, y: Record<string, number>) =>
    Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map(id => [id, Math.max(x[id] ?? 0, y[id] ?? 0)]));
  const late = b.key > a.key ? b : a, same = a.key === b.key;
  const [x, y] = [a, b].map(kings => kings.day ? dayNumber(kings.day) : 0);
  const seals = { ...b.seals, ...a.seals };
  for (const id in seals) if (a.seals[id] && b.seals[id] && b.seals[id] < a.seals[id]) seals[id] = b.seals[id];
  return { key: late.key, won: same ? [...new Set([...a.won, ...b.won])] : late.won, modes: same ? [...new Set([...a.modes, ...b.modes])] : late.modes,
    marks: most(a.marks, b.marks), seals, extra: most(a.extra, b.extra), scrolls: most(a.scrolls, b.scrolls) as Kings["scrolls"], fights: Math.max(a.fights, b.fights),
    day: y > x ? b.day : a.day, filed: x === y ? Math.max(a.filed, b.filed) : y > x ? b.filed : a.filed, recent: late.recent };
}
