import { ITEM_BY_ID, READING7_ITEMS } from "../data/wordBank";
import type { Challenge, Progress, StudyItem } from "../types";
import { dayNumber, localDay } from "./activity";
import { learningRewards } from "./duel";
import { cushion, itemMmr, longUnlocked, makeQuestion, mediumUnlocked, scorePractice } from "./adaptiveEngine";

// 閱讀模式: one text at a time, picked by length, with every question it has.
//
// Ranked matches below master serve no texts, so this is where reading is
// practised. Answers count like any other practice: they move the reading
// ability behind the predicted score, the reviews, Matcha and the weekly boss,
// and never the rank.
export const SHELVES = [
  { id: "short", name: "短篇", about: "一則公告或郵件", time: "約 1 分鐘", gold: 6 },
  { id: "medium", name: "中篇", about: "一篇文章，2 到 3 題", time: "約 3 分鐘", gold: 12 },
  { id: "long", name: "長篇", about: "正式考試長度，3 題", time: "約 5 分鐘", gold: 18 },
] as const;
export type Shelf = typeof SHELVES[number]["id"];
const shelfOf = (item: StudyItem): Shelf => item.passage!.long ? "long" : item.passage!.medium ? "medium" : "short";
const goldOf = (item: StudyItem) => SHELVES.find(shelf => shelf.id === shelfOf(item))!.gold;

// Every text, as the ordered list of its questions.
const TEXTS = (() => {
  const sets = new Map<string, StudyItem[]>();
  for (const item of READING7_ITEMS) {
    const key = item.passage!.groupId ?? item.id;
    sets.set(key, [...(sets.get(key) ?? []), item]);
  }
  return [...sets.values()].map(items => ({ shelf: shelfOf(items[0]),
    items: items.sort((a, b) => (a.passage!.questionIndex ?? 1) - (b.passage!.questionIndex ?? 1)) }));
})();
export const textsOn = (shelf: Shelf) => TEXTS.filter(text => text.shelf === shelf);

const met = (p: Progress, item: StudyItem) => (p.items[item.id]?.total ?? 0) > 0;
export const shelfCount = (p: Progress, shelf: Shelf) => {
  const texts = textsOn(shelf);
  return { read: texts.filter(text => text.items.every(item => met(p, item))).length, total: texts.length };
};
export const suggestedShelf = (p: Progress): Shelf => longUnlocked(p) ? "long" : mediumUnlocked(p) ? "medium" : "short";

/** The next text: one not read yet, close to the reader's level. */
export function pickText(p: Progress, shelf: Shelf, previous?: string, random = Math.random): StudyItem[] {
  // A text waiting in the match or the placement test behind this screen would
  // be given away by reading it here.
  const held = new Set([p.round?.question.id, p.active?.question.id, previous]);
  const texts = textsOn(shelf);
  const open = texts.filter(text => !text.items.some(item => held.has(item.id)));
  const skill = p.abilities.reading.rating, target = skill - cushion(skill, 0);
  const seen = (text: typeof texts[number]) => Math.max(...text.items.map(item => p.items[item.id]?.total ?? 0));
  const gap = (text: typeof texts[number]) => Math.abs(itemMmr(text.items[0]) - target);
  const least = Math.min(...open.map(seen));
  const near = open.filter(text => seen(text) === least).sort((a, b) => gap(a) - gap(b)).slice(0, shelf === "short" ? 8 : 3);
  return near[Math.floor(random() * near.length)].items;
}
export const readingQuestion = (item: StudyItem) => makeQuestion(item, "reading7");

// Rewards ---------------------------------------------------------------------
// A question pays its full price the first time it is answered right. After
// that it pays like ordinary practice, and nothing twice within ten minutes, so
// going over a text by heart is never the quick way to gold.
const AGAIN = 4;
const COOLDOWN = 600_000;
export function answerGold(p: Progress, id: string, correct: boolean, at: number) {
  const item = ITEM_BY_ID.get(id);
  if (!correct || !item?.passage) return 0;
  if (!p.items[id]?.wins) return goldOf(item);
  return at - (p.practicePaid?.[id] ?? -Infinity) < COOLDOWN ? 0 : AGAIN;
}

/** One answer: everything it teaches. The gold waits for the end of the text. */
export function scoreReading(p: Progress, question: Challenge, correct: boolean, at: number, combo = 0): Progress {
  const { practiceTurn: _, ...plain } = question;
  const recent = Object.entries(p.practicePaid ?? {}).filter(([, time]) => at - time < COOLDOWN);
  const next = scorePractice({ ...p, practicePaid: { ...Object.fromEntries(recent), [question.id]: at } }, plain, correct, at, combo);
  // Only a text read for the first time adds to the row, or ends it.
  if (p.items[question.id]?.total) return next;
  const readRun = correct ? (p.records?.readRun ?? 0) + 1 : 0;
  return learningRewards({ ...next, records: { ...next.records, readRun, read: Math.max(next.records?.read ?? 0, readRun) } }, at);
}

// The first text of a day that earns gold pays double. Turning the clock back
// never brings a second one.
export const doubleReady = (p: Progress, at = Date.now()) => !p.readingDay || dayNumber(localDay(at)) > dayNumber(p.readingDay);

export type ReadingAnswer = { id: string; correct: boolean; gold: number };
const finished = (answers: readonly ReadingAnswer[]) => answers.length > 0
  && answers.length === (ITEM_BY_ID.get(answers[0].id)?.passage?.questionCount ?? 1);
export const understood = (answers: readonly ReadingAnswer[]) => finished(answers) && answers.every(answer => answer.correct);

/** The end of a text: its gold, doubled once a day, and one more understood.
 * Leaving half-way keeps the gold so far and nothing else. */
export function finishText(p: Progress, answers: readonly ReadingAnswer[], at = Date.now()): Progress {
  const gold = answers.reduce((sum, answer) => sum + answer.gold, 0);
  const double = gold > 0 && finished(answers) && doubleReady(p, at);
  if (!gold && !understood(answers)) return p;
  return { ...p, coins: (p.coins ?? 0) + gold * (double ? 2 : 1), articlesRead: p.articlesRead + Number(understood(answers)),
    ...(double && { readingDay: localDay(at) }) };
}

export const MILESTONES = [
  { goal: 1, prize: "徽章「閱讀掃描徽章」" }, { goal: 5, prize: "稱號「晨讀新芽」" }, { goal: 10, prize: "頭像「讀書水獺」" },
  { goal: 20, prize: "特效框「書頁翻飛框」" }, { goal: 50, prize: "稱號「閱覽室長」" },
] as const;
export const nextMilestone = (p: Progress) => MILESTONES.find(entry => p.articlesRead < entry.goal);
