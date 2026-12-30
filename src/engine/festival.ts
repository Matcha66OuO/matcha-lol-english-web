import { FESTIVALS, type Festival, type FestivalWord } from "../data/festivals";
import type { FestivalRun, Progress } from "../types";
import { dayNumber, latestDay, localDay } from "./activity";

// A festival (V2.44) starts and ends by the phone's calendar. Five right
// answers in any mode earn the day's token. Tokens and words are kept for
// good, so whatever is missing can be finished the next time it comes round.
export const TODAY_GOAL = 5;
export const TOKEN_GOLD = 20;
export const AVATAR_AT = 4;
export const FRAME_AT = 10;

const inside = (day: string, [from, to]: [string, string]) =>
  dayNumber(day) >= dayNumber(from) && dayNumber(day) <= dayNumber(to);
const windowOf = (festival: Festival, day: string) => festival.dates[Number(day.split("-")[0])] as [string, string] | undefined;

export function festivalOn(at: number): Festival | undefined {
  const day = localDay(at);
  return FESTIVALS.find(festival => {
    const span = windowOf(festival, day);
    return !!span && inside(day, span);
  });
}

export const wordsOf = (festival: Festival): FestivalWord[] => festival.groups.flatMap(group => group.words);
export const tokensOf = (p: Pick<Progress, "festivals">, id: string) => p.festivals?.[id]?.days.length ?? 0;
export function festivalWordsDone(p: Pick<Progress, "festivals">, id: string) {
  const festival = FESTIVALS.find(entry => entry.id === id), known = new Set(p.festivals?.[id]?.words);
  return !!festival && wordsOf(festival).every(word => known.has(word.term));
}

const emptyRun = (): FestivalRun => ({ days: [], words: [] });
// Behind a day this save has already opened, nothing more is earned.
const behind = (p: Progress, run: FestivalRun, day: string) =>
  dayNumber(day) < Math.max(latestDay(p), ...[run.day, ...run.days].map(seen => seen ? dayNumber(seen) : 0));

export function festivalStatus(p: Progress, at = Date.now()) {
  const festival = festivalOn(at);
  if (!festival) return undefined;
  const today = localDay(at), run = p.festivals?.[festival.id] ?? emptyRun();
  const tokens = run.days.length, got = run.days.includes(today);
  const next = tokens < AVATAR_AT ? { at: AVATAR_AT, id: festival.rewards.avatar }
    : tokens < FRAME_AT ? { at: FRAME_AT, id: festival.rewards.frame } : undefined;
  return { festival, run, tokens, got, next, open: !behind(p, run, today),
    right: got ? TODAY_GOAL : run.day === today ? Math.min(TODAY_GOAL, run.right ?? 0) : 0,
    left: dayNumber(windowOf(festival, today)![1]) - dayNumber(today) + 1,
    known: new Set(run.words), total: wordsOf(festival).length };
}

/** Marks a festival word as learned. Only while its festival is on. */
export function learnFestivalWord(p: Progress, term: string, at = Date.now()): Progress {
  const festival = festivalOn(at);
  if (!festival || !wordsOf(festival).some(word => word.term === term)) return p;
  const run = p.festivals?.[festival.id] ?? emptyRun();
  return run.words.includes(term) ? p : { ...p, festivals: { ...p.festivals, [festival.id]: { ...run, words: [...run.words, term] } } };
}

// Read from the counters every mode already keeps, like the boss: opening the
// app, claiming or spending moves none of them.
export function creditFestival(before: Progress, after: Progress, at = Date.now()): Progress {
  const festival = festivalOn(at);
  if (!festival) return after;
  const count = (p: Progress) => p.wins + (p.casualWins ?? 0) + (p.brawl?.paid ?? 0) + (p.festivals?.[festival.id]?.words.length ?? 0);
  const right = count(after) - count(before);
  if (right <= 0) return after;
  const today = localDay(at), run = after.festivals?.[festival.id] ?? emptyRun();
  if (run.days.includes(today) || behind(before, run, today)) return after;
  const total = (run.day === today ? run.right ?? 0 : 0) + right, earned = total >= TODAY_GOAL;
  return { ...after, coins: (after.coins ?? 0) + (earned ? TOKEN_GOLD : 0),
    festivals: { ...after.festivals, [festival.id]: { ...run, day: today, right: Math.min(TODAY_GOAL, total),
      days: earned ? [...run.days, today] : run.days } } };
}

/** Four choices for a word, all from its own festival. The order is fixed per word and round. */
export function festivalChoices(festival: Festival, term: string, round = 0): string[] {
  const words = wordsOf(festival), at = words.findIndex(word => word.term === term);
  const others = [7, 12, 17].map(step => words[(at + step + round % 3) % words.length].zh);
  const slot = (at * 3 + round * 2 + 1) % 4;
  return [...others.slice(0, slot), words[at].zh, ...others.slice(slot)];
}

export function cleanFestivals(value: unknown): Progress["festivals"] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const kept: Record<string, FestivalRun> = {};
  for (const festival of FESTIVALS) {
    const raw = (value as Record<string, Partial<FestivalRun> | undefined>)[festival.id];
    if (!raw || typeof raw !== "object") continue;
    const real = (day: unknown): day is string => {
      if (typeof day !== "string" || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(day)) return false;
      const span = windowOf(festival, day), [year, month, date] = day.split("-").map(Number);
      return !!span && inside(day, span) && day === localDay(new Date(year, month - 1, date).getTime());
    };
    const terms = new Set(wordsOf(festival).map(word => word.term));
    const days = [...new Set(Array.isArray(raw.days) ? raw.days.filter(real) : [])];
    const words = [...new Set(Array.isArray(raw.words) ? raw.words.filter(word => terms.has(word)) : [])];
    const run: FestivalRun = { days, words };
    if (real(raw.day)) {
      run.day = raw.day;
      run.right = Number.isInteger(raw.right) ? Math.max(0, Math.min(TODAY_GOAL, raw.right!)) : 0;
    }
    if (days.length || words.length || run.day) kept[festival.id] = run;
  }
  return Object.keys(kept).length ? kept : undefined;
}

export function mergeFestivals(a: Progress["festivals"], b: Progress["festivals"]): Progress["festivals"] {
  if (!a || !b) return a ?? b;
  const join = (x: FestivalRun, y: FestivalRun): FestivalRun => {
    const [late, early] = dayNumber(y.day ?? "1970-1-1") > dayNumber(x.day ?? "1970-1-1") ? [y, x] : [x, y];
    return { days: [...new Set([...x.days, ...y.days])].sort((m, n) => dayNumber(m) - dayNumber(n)), words: [...new Set([...x.words, ...y.words])],
      ...late.day && { day: late.day, right: Math.max(late.right ?? 0, early.day === late.day ? early.right ?? 0 : 0) } };
  };
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map(id => [id, a[id] && b[id] ? join(a[id], b[id]) : a[id] ?? b[id]]));
}
