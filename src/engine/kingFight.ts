import { GRAMMAR_ITEMS, ITEM_BY_ID, PARAPHRASE_ITEMS, PHRASE_ITEMS, WORD_SKILL_ITEMS, WORDS } from "../data/wordBank";
import type { Challenge, KingTry, Progress, QuestionMode, StudyItem } from "../types";
import { itemMmr, makeQuestion, questionChoices } from "./adaptiveEngine";
import { seeded } from "./gifts";
import { KING_BY_ID, type King } from "./kingList";

// One fight against a boss: short questions, a few seconds each. A right answer
// takes one hit off it, the third in a row bursts the seal and takes one more,
// and a miss or a timeout costs a heart. Nothing else counts: not how fast the
// answer came, not the rank, not the other modes. So a boss is equally hard for
// everyone, and hurried guessing never pays.
export const HIT = 100;         // what one hit looks like on screen
export const SEAL_EVERY = 3;    // this many right answers in a row burst the seal
export const CHARGE_EVERY = 5;  // every fifth question the boss winds up, for show only
export const FREE_BREAKS = 3;   // leaving a question this often is free, after that each one counts as a miss
const SENTENCE_EVERY = 3;       // two words, then a sentence

export type FightQuestion = Challenge & { limit: number; charge: boolean };
export type Fight = KingTry & { king: string; full: number; most: number; practice: boolean; seen: string[]; q: FightQuestion };
export type Blow = { correct: boolean; damage: number; broke: boolean; burst: boolean };

const words = (text: string) => text.trim().split(/\s+/).length;
const promptOf = (item: StudyItem) => item.grammar?.prompt ?? item.wordSkill?.prompt ?? item.paraphrase?.prompt ?? item.term;
type Entry = { item: StudyItem; mode: QuestionMode; rating: number; length: number; option: number };
const entries = (bank: StudyItem[], mode: QuestionMode) => bank.filter(item => !item.archived)
  .map((item): Entry => ({ item, mode, rating: itemMmr(item), length: words(promptOf(item)), option: Math.max(...questionChoices(item, mode).map(text => text.length)) }));
const WORD_POOL = entries(WORDS, "enZh");
const SENTENCE_POOL = [...entries(GRAMMAR_ITEMS.filter(item => item.part === 5), "grammar"), ...entries(WORD_SKILL_ITEMS, "wordSkill"),
  ...entries(PARAPHRASE_ITEMS, "paraphrase"), ...entries(PHRASE_ITEMS, "enZh")];
// Only what fits a glance: a dozen words for the first bosses, twenty for the rest.
const glance = (king: King) => king.band[0] < 600 ? { words: 12, letters: 26 } : { words: 20, letters: 40 };
const POOLS = new Map<string, Record<"word" | "line", Entry[]>>();
/** Every question a boss can ask. It depends on the boss alone. */
export function poolOf(id: string) {
  let pools = POOLS.get(id);
  if (!pools) {
    const king = KING_BY_ID.get(id)!, [low, high] = king.band, most = glance(king);
    const inside = ({ rating }: Entry) => rating >= low && rating < high;
    pools = { word: WORD_POOL.filter(inside), line: SENTENCE_POOL.filter(entry => inside(entry) && entry.length <= most.words && entry.option <= most.letters) };
    POOLS.set(id, pools);
  }
  return pools;
}

/** How long a question stays, in milliseconds: too short to look anything up. */
export function timeLimit(king: King, entry: Pick<Entry, "mode" | "length"> & { item: StudyItem }) {
  // The first two bosses are for people who still read slowly.
  const slow = king.band[0] < 400;
  return entry.mode === "enZh" && !entry.item.phrase ? slow ? 8000 : 6000 : Math.round(Math.max(9000, Math.min(12000, (5500 + 350 * entry.length) * (slow ? 4 / 3 : 1))));
}

// The order of a boss's questions belongs to the save: each question gets a
// number from the player's own seed and they come lowest first. A fight carries
// on where the last one stopped, so nothing repeats until the pool runs out, and
// closing the app never deals the same week again.
type Ordered = Entry & { place: number };
let dealt: { key: string; order: Record<"word" | "line", Ordered[]> } | undefined;
function orderOf(p: Progress, id: string) {
  const seed = seeded(p, "")(), key = `${id}:${seed}`;
  if (dealt?.key !== key) {
    const place = (entry: Entry): Ordered => ({ ...entry, place: Math.floor(seeded(p, `king-q:${id}:${entry.item.id}`)() * 4294967296) });
    const sort = (pool: Entry[]) => pool.map(place).sort((a, b) => a.place - b.place || (a.item.id < b.item.id ? -1 : 1));
    const pools = poolOf(id);
    dealt = { key, order: { word: sort(pools.word), line: sort(pools.line) } };
  }
  return dealt.order;
}
const kindOf = (asked: number) => asked % SENTENCE_EVERY === SENTENCE_EVERY - 1 ? "line" as const : "word" as const;

type Undrawn = Omit<Fight, "q">;
type Random = () => number;
function deal(p: Progress, fight: Undrawn, random: Random): Fight {
  const king = KING_BY_ID.get(fight.king)!, kind = kindOf(fight.asked), order = orderOf(p, fight.king)[kind];
  const busy = [p.active?.question.id, p.round?.question.id];
  let entry: Ordered, next = fight;
  if (fight.practice) {
    // Practice stays away from what the real fight has just asked or is about to.
    const most = Math.ceil((king.hits + king.hearts) * (kind === "word" ? .7 : .4));
    const at = (order.findIndex(({ place }) => place > fight[kind]) + order.length) % order.length;
    const near = (i: number) => { const gap = (i - at + order.length) % order.length; return gap < most || order.length - gap <= most; };
    const free = order.filter(({ item }, i) => !near(i) && !fight.seen.includes(item.id) && !busy.includes(item.id));
    const open = free.length ? free : order.filter(({ item }) => item.id !== fight.seen.at(-1));
    entry = open[Math.floor(random() * open.length)];
  } else {
    const ahead = order.filter(({ place }) => place > fight[kind]), ready = (list: Ordered[]) => list.find(({ item }) => !busy.includes(item.id));
    entry = ready(ahead) ?? ready(order) ?? order[0];
    next = { ...fight, [kind]: entry.place };
  }
  return { ...next, seen: [...fight.seen, entry.item.id],
    q: { ...makeQuestion(entry.item, entry.mode), charge: fight.asked % CHARGE_EVERY === CHARGE_EVERY - 1, limit: timeLimit(king, entry) } };
}

/** `key` is the week or month this try belongs to. Practice has none. */
export function newFight(p: Progress, id: string, key = "", random: Random = Math.random): Fight {
  const king = KING_BY_ID.get(id)!, last = p.kings?.tries[id];
  return deal(p, { king: id, key, practice: !key, hp: king.hits, full: king.hits, hearts: king.hearts, most: king.hearts,
    asked: 0, right: 0, combo: 0, best: 0, breaks: 0, word: last?.word ?? -1, line: last?.line ?? -1, missed: [], seen: [] }, random);
}

/** `option` is undefined when the time ran out. */
export function strike(p: Progress, fight: Fight, option: string | undefined, random: Random = Math.random): { fight: Fight; blow: Blow } {
  const { q } = fight;
  const correct = option === q.answer, combo = correct ? fight.combo + 1 : 0, burst = correct && combo % SEAL_EVERY === 0;
  const hits = Math.min(fight.hp, correct ? 1 + Number(burst) : 0);
  const next = ended({ ...fight, hp: fight.hp - hits, hearts: fight.hearts - Number(!correct), combo, best: Math.max(fight.best, combo),
    asked: fight.asked + 1, right: fight.right + Number(correct), missed: correct ? fight.missed : [...fight.missed, q.id] });
  return { fight: next.over ? next : deal(p, next, random), blow: { correct, damage: correct ? HIT * (1 + Number(burst)) : 0, broke: correct && q.charge, burst } };
}
const ended = (fight: Fight): Fight => fight.hp <= 0 ? { ...fight, over: "win" } : fight.hearts <= 0 ? { ...fight, over: "lose" } : fight;

/** Coming back to a question that was left. It could have been looked up, so another
 *  takes its place; the first few times are free and after that it was a miss. */
export function comeBack(p: Progress, fight: Fight, random: Random = Math.random): Fight {
  const breaks = fight.breaks + 1;
  if (fight.practice || breaks <= FREE_BREAKS) return deal(p, { ...fight, breaks }, random);
  const next = ended({ ...fight, breaks, hearts: fight.hearts - 1, combo: 0, asked: fight.asked + 1, missed: [...fight.missed, fight.q.id] });
  return next.over ? next : deal(p, next, random);
}

/** Picks up a try from the save. The question it was left on counts as left. */
export function loadFight(p: Progress, id: string, saved: KingTry, random: Random = Math.random): Fight {
  const king = KING_BY_ID.get(id)!, kind = kindOf(saved.asked), order = orderOf(p, id)[kind];
  const left = order.findLast(({ place }) => place <= saved[kind]) ?? order[0];
  const q = { ...makeQuestion(left.item, left.mode), charge: false, limit: 0 };
  return comeBack(p, { ...saved, king: id, full: king.hits, most: king.hearts, practice: false, seen: [left.item.id], q }, random);
}

/** The part of a fight that goes into the save. */
export const tryOf = ({ key, hp, hearts, asked, right, combo, best, breaks, word, line, missed, over }: Fight): KingTry =>
  ({ key, hp, hearts, asked, right, combo, best, breaks, word, line, missed, ...(over && { over }) });

/** The sentence with its answer in place, and what it means: for the list of misses. */
export function solution(id: string) {
  const item = ITEM_BY_ID.get(id)!;
  const own = item.grammar ?? item.wordSkill ?? item.paraphrase;
  return own ? { en: promptOf(item).replace("_____", () => own.answer), key: item.paraphrase ? `${item.term} ＝ ${own.answer}` : own.answer, zh: item.sentenceZh ?? "" }
    : { en: item.term, key: "", zh: item.zh };
}
