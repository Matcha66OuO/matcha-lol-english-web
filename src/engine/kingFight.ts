import { GRAMMAR_ITEMS, ITEM_BY_ID, PARAPHRASE_ITEMS, PHRASE_ITEMS, WORD_SKILL_ITEMS, WORDS } from "../data/wordBank";
import type { Challenge, Progress, QuestionMode, StudyItem } from "../types";
import { itemMmr, makeQuestion, questionChoices, rankRange } from "./adaptiveEngine";
import { INK, KING_BY_ID, type King } from "./kingList";
import { rankView, RANKS } from "./rankSystem";

// One fight against a weekly boss: short questions, a few seconds each. A right
// answer hits it, a miss or a timeout costs a heart. Questions come from the
// player's own rank whichever boss it is; what differs is how much it takes.
export const HIT = 100;
export const FAST = .45;        // answered within this share of the time: a critical hit
export const CRITICAL = 1.5;
export const CHARGE_EVERY = 5;  // every fifth question the boss winds up
export const BREAK = 2;         // answering that one hits twice as hard, missing it costs two hearts
export const SEAL_EVERY = 3;    // this many right answers in a row burst the seal
export const SEAL_HIT = HIT;     // and the burst lands one more plain hit
export const MODE_BONUS = .05;  // for each other mode played this week

export type FightQuestion = Challenge & { limit: number; charge: boolean };
export type Fight = {
  king: string; hp: number; full: number; hearts: number; most: number; bonus: number;
  asked: number; right: number; combo: number; best: number; crits: number;
  seen: string[]; missed: string[]; avoid: string[];
  over?: "win" | "lose";
  q: FightQuestion;
};
export type Blow = { correct: boolean; damage: number; fast: boolean; broke: boolean; burst: boolean; hearts: number };

const words = (text: string) => text.trim().split(/\s+/).length;
const promptOf = (item: StudyItem) => item.grammar?.prompt ?? item.wordSkill?.prompt ?? item.paraphrase?.prompt ?? item.term;
export const SENTENCE_WORDS = 12;
const OPTION_LETTERS = 26;
type Entry = { item: StudyItem; mode: QuestionMode; rating: number };
const entries = (bank: StudyItem[], mode: QuestionMode) => bank.filter(item => !item.archived)
  .map((item): Entry => ({ item, mode, rating: itemMmr(item) }));
const brief = (entry: Entry) => words(promptOf(entry.item)) <= SENTENCE_WORDS
  && questionChoices(entry.item, entry.mode).every(option => option.length <= OPTION_LETTERS);
// Only what fits a glance: single words, and sentences of a dozen words at most.
const WORD_POOL = entries(WORDS, "enZh");
const SENTENCE_POOL = [...entries(GRAMMAR_ITEMS.filter(item => item.part === 5), "grammar"), ...entries(WORD_SKILL_ITEMS, "wordSkill"),
  ...entries(PARAPHRASE_ITEMS, "paraphrase"), ...entries(PHRASE_ITEMS, "enZh")].filter(brief);

/** How long a question stays, in milliseconds. */
export function timeLimit(item: StudyItem, mode: QuestionMode, rank: number, hurried = false) {
  const base = mode === "enZh" && !item.phrase ? 6000 : Math.max(7000, Math.min(9500, 5000 + 350 * words(promptOf(item))));
  // Beginners read slowly; the last boss speeds up as it falls.
  return Math.round(base * (rank < 2 ? 1.25 : 1) * (hurried ? .85 : 1));
}

type Random = () => number;
function draw(p: Progress, fight: Omit<Fight, "q">, random: Random): FightQuestion {
  const charge = fight.asked % CHARGE_EVERY === CHARGE_EVERY - 1;
  const pool = charge || fight.asked % CHARGE_EVERY === 2 ? SENTENCE_POOL : WORD_POOL;
  const { low, own, high } = rankRange(p);
  const busy = new Set([...fight.seen, p.active?.question.id, p.round?.question.id]);
  const recent = new Set(fight.avoid);
  const from = (start: number, end = high) => pool.filter(({ item, rating }) => rating >= start && rating <= end && !busy.has(item.id));
  // The thinnest ranks borrow from the ones just below rather than repeat.
  const own24 = from(own);
  const near = own24.length >= 24 ? own24 : [...own24, ...from(low, own - 1).sort((a, b) => b.rating - a.rating).slice(0, 24 - own24.length)];
  const fresh = near.filter(({ item }) => !recent.has(item.id));
  const open = fresh.length ? fresh : near.length ? near : pool.filter(({ rating }) => rating <= high);
  const { item, mode } = open[Math.floor(random() * open.length)];
  const rank = RANKS.indexOf(rankView(p.rank).info);
  return { ...makeQuestion(item, mode), charge, limit: timeLimit(item, mode, rank, fight.king === INK.id && fight.hp * 3 <= fight.full) };
}

export function newFight(p: Progress, id: string, modes = 0, random: Random = Math.random): Fight {
  const king = KING_BY_ID.get(id) as King;
  const full = king.hits * HIT;
  const fight = { king: id, hp: full, full, hearts: king.hearts, most: king.hearts, bonus: modes * MODE_BONUS,
    asked: 0, right: 0, combo: 0, best: 0, crits: 0, seen: [], missed: [], avoid: p.kings?.recent ?? [] };
  return { ...fight, q: draw(p, fight, random) };
}

/** `option` is undefined when the time ran out. */
export function strike(p: Progress, fight: Fight, option: string | undefined, ms: number, random: Random = Math.random): { fight: Fight; blow: Blow } {
  const { q } = fight;
  const correct = option === q.answer, fast = correct && ms <= q.limit * FAST, broke = correct && q.charge;
  const combo = correct ? fight.combo + 1 : 0, burst = correct && combo % SEAL_EVERY === 0;
  const damage = correct ? Math.round((1 + fight.bonus) * (HIT * (fast ? CRITICAL : 1) * (broke ? BREAK : 1) + (burst ? SEAL_HIT : 0))) : 0;
  const lost = correct ? 0 : Math.min(fight.hearts, q.charge ? 2 : 1);
  const hp = Math.max(0, fight.hp - damage), hearts = fight.hearts - lost;
  const next = { ...fight, hp, hearts, combo, best: Math.max(fight.best, combo), asked: fight.asked + 1, right: fight.right + Number(correct),
    crits: fight.crits + Number(fast), seen: [...fight.seen, q.id], missed: correct ? fight.missed : [...fight.missed, q.id],
    ...(hp === 0 ? { over: "win" as const } : hearts === 0 ? { over: "lose" as const } : {}) };
  return { fight: next.over ? next : { ...next, q: draw(p, next, random) }, blow: { correct, damage, fast, broke, burst, hearts: lost } };
}

/** A pause may have been used to look the question up, so it is swapped for another. */
export function reshuffle(p: Progress, fight: Fight, random: Random = Math.random): Fight {
  const seen = [...fight.seen, fight.q.id];
  return { ...fight, seen, q: draw(p, { ...fight, seen }, random) };
}

/** The sentence with its answer in place, and what it means: for the list of misses. */
export function solution(id: string) {
  const item = ITEM_BY_ID.get(id)!;
  const own = item.grammar ?? item.wordSkill ?? item.paraphrase;
  return own ? { en: promptOf(item).replace("_____", () => own.answer), key: item.paraphrase ? `${item.term} ＝ ${own.answer}` : own.answer, zh: item.sentenceZh ?? "" }
    : { en: item.term, key: "", zh: item.zh };
}
