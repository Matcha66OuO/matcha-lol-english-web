import brawlSets from "../data/brawlSets.json";
import { ITEM_BY_ID } from "../data/wordBank";
import type { BrawlRecord, Progress } from "../types";
import { dayNumber, latestDay, localDay, newActivity } from "./activity";
import { itemMmr } from "./adaptiveEngine";
import { MASTERY_STEPS, reviewWeakPoint } from "./srsEngine";

// 單字亂鬥: sixty seconds of picking the Chinese for a word, one after another.
//
// Every wrong option is prepared by hand in brawlSets.json. A set holds words
// that sit close to each other and still never share a meaning, so any two of
// them can be the near options. `far` names two sets from another field for the
// option that is easy to rule out. `apart` names pairs that are close enough for
// either to pass (renew 續約, extend 延長): they never meet in one question.
//
// Four quick choices can be guessed, so nothing here touches the rank, LP, the
// ability estimate, the predicted score or the accuracy on the profile.
export type BrawlWord = { id: string; term: string; zh: string; rating: number; set: number };
type BrawlSet = { pos: string; far: string[]; words: Record<string, string>; apart?: string[][] };

const SETS = brawlSets as unknown as BrawlSet[];
const setOf = new Map(SETS.flatMap((set, i) => Object.keys(set.words).map(term => [term, i] as const)));
const glosses = SETS.map(set => Object.values(set.words));
const kept = new Map(SETS.flatMap(set => (set.apart ?? []).flatMap(([a, b]) => [[a, set.words[b]], [b, set.words[a]]] as const))
  .reduce((map, [term, zh]) => map.set(term, [...map.get(term) ?? [], zh]), new Map<string, string[]>()));
const farGlosses = SETS.map(set => set.far.flatMap(term => glosses[setOf.get(term)!]));
export const BRAWL_WORDS: BrawlWord[] = SETS.flatMap((set, i) => Object.entries(set.words).map(([term, zh]) => {
  const id = `v:${term}`;
  return { id, term, zh, rating: itemMmr(ITEM_BY_ID.get(id)!), set: i };
}));
export const BRAWL_BY_ID = new Map(BRAWL_WORDS.map(word => [word.id, word]));
/** The wrong options a word may ever be shown with. */
export const nearOptions = (word: BrawlWord) => glosses[word.set].filter(zh => zh !== word.zh && !kept.get(word.term)?.includes(zh));
export const farOptions = (word: BrawlWord) => farGlosses[word.set];

export const ROUND_MS = 60_000;
export const PENALTY_MS = 3_000;
// A fast player earns time, but always less of it, so a round has an end.
export const bonusMs = (right: number) => right <= 30 ? 1_000 : right <= 60 ? 500 : 250;
export const multiplier = (combo: number) => Math.min(6, 1 + Math.floor(combo / 10));
const POINTS = 10;
export const isBurst = (combo: number) => combo === 10 || combo === 30 || (combo > 0 && combo % 50 === 0);
export const burstPoints = (combo: number) => combo * 5;

const EASE = 220;      // the first words sit well below the player
const REACH = 260;     // and the hardest ones a little above
const BEGINNER = 660;  // vocabulary rating below which the opening is gentler
const RETURNS = [5, 9]; // a missed word comes back after this many others, twice at most
const OLD_MISSES = 3;  // words waiting for review that one round brings back
const RECENT = 150;

export type BrawlQuestion = { word: BrawlWord; options: string[]; back: boolean };
export type BrawlRound = {
  score: number; combo: number; best: number; right: number; asked: number;
  ability: number; level: number;
  seen: string[]; returning: { id: string; at: number; times: number }[]; old: string[]; avoid: string[];
  missed: string[]; saved: string[];
  q: BrawlQuestion;
};
export type BrawlVerdict = { correct: boolean; points: number; burst: number; time: number; saved: boolean };

type Random = () => number;
function take<T>(pool: T[], count: number, random: Random) {
  const rest = [...pool], out: T[] = [];
  while (out.length < count && rest.length) out.push(...rest.splice(Math.floor(random() * rest.length), 1));
  return out;
}

// Two near options and one far one. The first words of a beginner get one near
// option, and a long combo gets three.
export const nearCount = (ability: number, asked: number, combo: number) =>
  ability < BEGINNER && asked < 5 ? 1 : combo >= 30 ? 3 : 2;

function question(word: BrawlWord, near: number, back: boolean, random: Random): BrawlQuestion {
  const wrong = take(nearOptions(word), near, random);
  wrong.push(...take(farOptions(word).filter(zh => !wrong.includes(zh)), 3 - wrong.length, random));
  return { word, options: take([word.zh, ...wrong], 4, random), back };
}

function draw(round: Omit<BrawlRound, "q">, last: BrawlQuestion | undefined, random: Random): BrawlQuestion {
  const near = nearCount(round.ability, round.asked, round.combo);
  // Never two in a row, or a bad start would go around the same few words.
  const back = last?.back ? undefined : round.returning.find(entry => entry.at <= round.asked && entry.id !== last?.word.id);
  if (back) return question(BRAWL_BY_ID.get(back.id)!, near, true, random);
  const old = round.asked > 0 && round.asked % 8 === 0 ? round.old.find(id => !round.seen.includes(id)) : undefined;
  if (old) return question(BRAWL_BY_ID.get(old)!, near, false, random);
  const seen = new Set(round.seen), avoid = new Set(round.avoid);
  const fresh = BRAWL_WORDS.filter(word => !seen.has(word.id));
  const gap = (word: BrawlWord) => Math.abs(word.rating - round.level) + (avoid.has(word.id) ? 150 : 0);
  // The whole bank in one round is out of reach for a person; start over if it happens.
  const pool = (fresh.length ? fresh : BRAWL_WORDS.filter(word => word.id !== last?.word.id)).sort((a, b) => gap(a) - gap(b)).slice(0, 24);
  return question(pool[Math.floor(random() * pool.length)], near, false, random);
}

export function newRound(p: Progress, random: Random = Math.random): BrawlRound {
  const ability = p.abilities.vocab.rating;
  const old = Object.entries(p.weakPoints).filter(([id, point]) => point.box < MASTERY_STEPS && BRAWL_BY_ID.has(id))
    .sort(([, a], [, b]) => a.due - b.due).slice(0, OLD_MISSES).map(([id]) => id);
  const round = { score: 0, combo: 0, best: 0, right: 0, asked: 0, ability, level: ability - EASE,
    seen: [], returning: [], old, avoid: p.brawl?.recent ?? [], missed: [], saved: [] };
  return { ...round, q: draw(round, undefined, random) };
}

export function answerBrawl(round: BrawlRound, picked: string, random: Random = Math.random): { round: BrawlRound; verdict: BrawlVerdict } {
  const { word, back } = round.q;
  const correct = picked === word.zh;
  const combo = correct ? round.combo + 1 : 0;
  const right = round.right + Number(correct);
  const burst = correct && isBurst(combo) ? combo : 0;
  const points = correct ? POINTS * multiplier(combo) + (burst && burstPoints(burst)) : 0;
  const asked = round.asked + 1;
  // Words climb faster while the combo is hot and step well back after a miss.
  const level = Math.max(round.ability - EASE - 120, Math.min(round.ability + REACH, round.level + (correct ? combo >= 10 ? 16 : 9 : -60)));
  const returning = round.returning.filter(entry => entry.id !== word.id);
  const times = round.returning.find(entry => entry.id === word.id)?.times ?? 0;
  if (!correct && times < RETURNS.length) returning.push({ id: word.id, at: asked + RETURNS[times], times: times + 1 });
  const saved = correct && back;
  const next = { ...round, score: round.score + points, combo, best: Math.max(round.best, combo), right, asked, level, returning,
    seen: round.seen.includes(word.id) ? round.seen : [...round.seen, word.id],
    missed: correct || round.missed.includes(word.id) ? round.missed : [...round.missed, word.id],
    saved: saved ? [...round.saved.filter(id => id !== word.id), word.id] : correct ? round.saved : round.saved.filter(id => id !== word.id) };
  return { round: { ...next, q: draw(next, round.q, random) },
    verdict: { correct, points, burst, saved, time: correct ? bonusMs(right) : -PENALTY_MS } };
}

// Rewards ---------------------------------------------------------------------
// The first hundred right answers of a day count: at most 50 gold, 50 experience
// for Matcha and as much damage as one match does to the weekly boss. After that
// a round is played for its record.
export const PAID_PER_DAY = 100;
export const brawlHalf = (p: Progress) => Math.floor((p.brawl?.paid ?? 0) / 2);
// Four quick picks weigh as much as one full question in the daily goal.
export const PER_ANSWER = 4;
// Misses that join the reviews each day. More would bury the rest of the backlog.
export const FILED_PER_DAY = 10;

export const newBrawl = (): BrawlRecord => ({ best: 0, combo: 0, rounds: 0, paid: 0, day: "", today: 0, filed: 0, recent: [] });

function todayOf(p: Progress, at: number) {
  const record = p.brawl ?? newBrawl();
  const today = localDay(at);
  // Turning the clock back never opens a second allowance.
  return !record.day || dayNumber(today) > dayNumber(record.day) ? { ...record, day: today, today: 0, filed: 0 } : record;
}
export const paidLeft = (p: Progress, at = Date.now()) => Math.max(0, PAID_PER_DAY - todayOf(p, at).today);

export function settleBrawl(p: Progress, round: BrawlRound, at = Date.now()): Progress {
  if (!round.asked) return p;
  const record = todayOf(p, at);
  const paid = Math.min(round.right, Math.max(0, PAID_PER_DAY - record.today));
  // Words still wrong at the end come first. One already on its way through the
  // reviews keeps its place: a slip at this speed is not proof of forgetting.
  const filing = [...round.missed].sort((a, b) => Number(round.saved.includes(a)) - Number(round.saved.includes(b)))
    .filter(id => !p.weakPoints[id]).slice(0, Math.max(0, FILED_PER_DAY - record.filed));
  let next = p;
  for (const id of filing) next = { ...next, ...reviewWeakPoint(next, id, false, at), lastStudyId: p.lastStudyId };
  // Behind a day this save has already seen, the calendar stays as it is.
  if (dayNumber(localDay(at)) >= latestDay(p))
    for (let i = 0; i < Math.floor(round.right / PER_ANSWER); i++) next = { ...next, ...newActivity(next, at) };
  const brawl: BrawlRecord = { ...record, best: Math.max(record.best, round.score), combo: Math.max(record.combo, round.best),
    rounds: record.rounds + 1, paid: record.paid + paid, today: record.today + paid, filed: record.filed + filing.length,
    recent: [...new Set([...round.seen, ...record.recent])].slice(0, RECENT) };
  const settled = { ...next, brawl };
  return { ...settled, coins: (p.coins ?? 0) + brawlHalf(settled) - brawlHalf(p) };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const count = (value: unknown) => whole(value) ? value : 0;

export function cleanBrawl(value: unknown): BrawlRecord | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const day = typeof raw.day === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day) ? raw.day : "";
  return { best: count(raw.best), combo: count(raw.combo), rounds: count(raw.rounds), paid: count(raw.paid), day,
    today: day ? Math.min(PAID_PER_DAY, count(raw.today)) : 0, filed: day ? Math.min(FILED_PER_DAY, count(raw.filed)) : 0,
    recent: Array.isArray(raw.recent) ? [...new Set(raw.recent.filter((id): id is string => typeof id === "string" && BRAWL_BY_ID.has(id)))].slice(0, RECENT) : [] };
}

export function mergeBrawl(a?: BrawlRecord, b?: BrawlRecord): BrawlRecord | undefined {
  if (!a || !b) return a ?? b;
  const [x, y] = [a, b].map(record => record.day ? dayNumber(record.day) : 0);
  const latest = y > x || (y === x && b.rounds > a.rounds) ? b : a;
  return { best: Math.max(a.best, b.best), combo: Math.max(a.combo, b.combo), rounds: Math.max(a.rounds, b.rounds), paid: Math.max(a.paid, b.paid),
    day: latest.day, today: x === y ? Math.max(a.today, b.today) : latest.today, filed: x === y ? Math.max(a.filed, b.filed) : latest.filed,
    recent: latest.recent };
}
