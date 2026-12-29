import { ITEM_BY_ID, PHRASE_ITEMS, WORDS, isStarter } from "../data/wordBank";
import { wordsIn } from "../data/gloss";
import { hasClearPicture } from "./route";
import type { Challenge, MatchRun, Progress, QuestionMode, Queue, StudyItem } from "../types";

// The beginner village: ranked matches for someone who knows the alphabet and
// a few words. Three words are taught before the first question and asked in
// the same match, the opponent is weaker, and losing costs no rank points.
// Which match runs this way is decided once, when it is queued, and stored on
// matchRun.village, so a level change in the middle never swaps the rules.

// Always a village below this estimate; up to LEAVE only while the last ten
// answers still show trouble, so a steady player moves on to the normal mix.
const STAY = 560;
const LEAVE = 660;
const STEADY = .8;
const STAGES = [260, 380, 470, 530, 600];
export const LESSON_SIZE = 3;

// Someone who says they know almost nothing starts here without a placement.
export const VILLAGE_START = 150;

const isPlainQueue = (queue: Queue) => queue.mode === "mixed" && queue.difficulty === "auto" && queue.topic === "all";

export function villageLevel(p: Progress) {
  if (!p.placements.length || p.active || p.mmr >= LEAVE) return false;
  if (p.mmr < STAY) return true;
  const recent = p.history.slice(0, 10);
  return recent.length < 10 || recent.filter(entry => entry.correct).length < recent.length * STEADY;
}

export function entersVillage(p: Progress, queue: Queue) {
  return !p.mockMode && isPlainQueue(queue) && villageLevel(p);
}

export const villageMatch = (p: Progress) => !!p.matchRun.village && !p.mockMode && isPlainQueue(p.queue);

// Help is for untimed play by someone still at the bottom of the ladder.
export function hintsAllowed(p: Progress, item?: StudyItem) {
  return !!item && !p.timedMode && !p.mockMode && (isStarter(item) || (item.tier === 1 && villageLevel(p)));
}

export function lessonPending(run: MatchRun) {
  return !!run.village && !!run.lesson?.length && !run.lessonDone && !run.answers.length;
}

const met = (p: Progress, item: StudyItem) => (p.items[item.id]?.total ?? 0) > 0;

// Words missed recently come back first, taught again before they are asked.
// The rest are new words, most common first, close to the player's level.
export function pickLesson(p: Progress, ratingOf: (item: StudyItem) => number, blocked: (item: StudyItem, taken: string[]) => boolean, theme?: string[], ceiling = Infinity) {
  const taught = WORDS.filter(item => item.tier === 1 && item.exampleEn && item.exampleZh);
  const missed = taught.filter(item => p.weakPoints[item.id]?.box === 0 && item.id in p.mistakes)
    .sort((a, b) => p.weakPoints[a.id].due - p.weakPoints[b.id].due);
  const target = p.abilities.vocab.rating - 180;
  const roll = new Map(taught.map(item => [item.id, Math.random() * 60]));
  const fresh = taught.filter(item => !met(p, item) && !p.weakPoints[item.id])
    .sort((a, b) => Math.abs(ratingOf(a) - target) + roll.get(a.id)! - Math.abs(ratingOf(b) - target) - roll.get(b.id)!);
  // With a theme, its new words first, then the ones never answered right yet.
  const here = new Set(theme);
  const themed = [...fresh.filter(item => here.has(item.id)),
    ...taught.filter(item => here.has(item.id) && met(p, item) && !p.items[item.id].wins)]
    // Words of the player's own rank before the theme's harder ones.
    .sort((a, b) => Number(ratingOf(a) > ceiling) - Number(ratingOf(b) > ceiling));
  const lesson: string[] = [];
  const add = (items: StudyItem[], upTo: number) => {
    for (const item of items) {
      if (lesson.length >= upTo) return;
      if (!lesson.includes(item.id) && !blocked(item, lesson)) lesson.push(item.id);
    }
  };
  const drawn = (id: string) => hasClearPicture(ITEM_BY_ID.get(id)!);
  add(missed, LESSON_SIZE - 1);
  // The second word is asked with pictures (see taughtView), so one of the three needs a clear one.
  if (!lesson.some(drawn)) add(themed.filter(hasClearPicture), lesson.length + 1);
  add(themed, LESSON_SIZE);
  add(fresh, LESSON_SIZE);
  add(missed, LESSON_SIZE);
  if (lesson.length !== LESSON_SIZE) return [];
  const second = lesson.find(drawn);
  if (second) lesson.splice(1, 0, ...lesson.splice(lesson.indexOf(second), 1));
  return lesson;
}

type Slot = "taught" | "recall" | "sound" | "phrase" | "sentence" | QuestionMode;
// Mostly words and phrases at first; sentences, listening and grammar join one
// at a time. Texts are left to the reading mode. The taught words fit in the first five questions,
// so a five-question match still asks all three.
const PLANS: Slot[][][] = [
  [["taught"], ["phrase"], ["taught"], ["phrase"], ["taught"], ["recall"], ["sentence"]],
  [["taught"], ["phrase"], ["taught"], ["sound", "recall"], ["taught"], ["phrase"], ["sentence"]],
  [["taught"], ["phrase", "grammar"], ["taught"], ["part2", "sound"], ["taught"], ["recall"], ["sentence"]],
  [["taught"], ["phrase"], ["taught"], ["part2", "part34"], ["taught"], ["recall"], ["sentence"]],
  [["taught"], ["grammar", "wordSkill"], ["taught"], ["part2", "part34"], ["taught"], ["recall", "phrase"], ["sentence"]],
  [["taught"], ["grammar", "cloze"], ["taught"], ["part2", "part34"], ["taught"], ["paraphrase", "wordSkill"], ["sentence"]],
];

export function villageSlot(p: Progress): Slot {
  const stage = STAGES.filter(limit => p.mmr >= limit).length;
  const plan = PLANS[stage];
  const choices = plan[Math.min(p.matchRun.answers.length, plan.length - 1)];
  // Alternatives take turns from match to match.
  const slot = choices[(p.duelStats?.matches ?? 0) % choices.length];
  return p.muted && (slot === "part2" || slot === "part34") ? "sentence" : slot;
}

// The first taught word is read, the second picked from four pictures, and the
// third only heard, so three questions in a row never look the same.
export function taughtView(p: Progress, left: number): Challenge["view"] {
  if (left >= LESSON_SIZE) return undefined;
  return left > 1 || p.muted || p.mmr < STAGES[0] ? "picture" : "sound";
}

const byTerm = new Map(WORDS.map(item => [item.term.toLowerCase(), item]));

// Phrases and sentences should be made of words the player has met, apart
// from the one or two they are there to practise. Prefer the ones that use a
// word taught in this match, so it moves from a word into a sentence.
export function pickPhrase(p: Progress, kind: "phrase" | "sentence", ratingOf: (item: StudyItem) => number, excluded: ReadonlySet<string>, ceiling = Infinity) {
  const lesson = new Set(p.matchRun.lesson);
  const target = p.abilities.vocab.rating - 150;
  let best: StudyItem | undefined, lowest = Infinity;
  for (const item of PHRASE_ITEMS) {
    if (item.phrase !== kind || excluded.has(item.id) || ratingOf(item) > ceiling) continue;
    const words = wordsIn(item.term).flatMap(word => byTerm.get(word) ?? []);
    const unknown = words.filter(word => !lesson.has(word.id) && !met(p, word)).length;
    const uses = words.some(word => lesson.has(word.id));
    const score = unknown * 60 - Number(uses) * 100 + (p.items[item.id]?.total ?? 0) * 220
      - Number(item.id in p.mistakes) * 160 + Math.abs(ratingOf(item) - target) * .4 + Math.random() * 40;
    if (score < lowest) { best = item; lowest = score; }
  }
  return best;
}

// A word met before, asked again: due reviews first, then the ones seen least.
export function pickRecall(p: Progress, excluded: ReadonlySet<string>, now = Date.now()) {
  const known = WORDS.filter(item => item.tier === 1 && met(p, item) && !excluded.has(item.id) && !p.matchRun.lesson?.includes(item.id));
  const score = (item: StudyItem) => {
    const point = p.weakPoints[item.id];
    return (point && point.due <= now ? -10 : 0) + (item.id in p.mistakes ? -5 : 0) + p.items[item.id].total + Math.random();
  };
  return known.map(item => ({ item, at: score(item) })).sort((a, b) => a.at - b.at)[0]?.item;
}

// Two wrong answers to take away as a hint. Fixed per question, so leaving
// and coming back never removes a third.
export function hintRemoves(id: string, options: readonly string[], answer: string) {
  const wrong = options.filter(option => option !== answer);
  const keep = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % wrong.length;
  return wrong.length < 3 ? [] : wrong.filter((_, index) => index !== keep);
}

// The Chinese a beginner may ask to see before answering. A set of several
// questions keeps its translation until the end, like its explanation.
export function hintText(item: StudyItem) {
  const exercise = item.grammar ?? item.wordSkill ?? item.paraphrase;
  if (item.part2) return item.part2.questionZh;
  if (item.passage) return (item.passage.questionCount ?? 1) === 1 ? item.passage.passageZh : undefined;
  return exercise?.promptZh;
}

