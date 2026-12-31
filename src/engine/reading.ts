import { ITEM_BY_ID, READING_MODE_ITEMS } from "../data/wordBank";
import type { Challenge, Progress, ReadingAnswer, ReadingState, StudyItem } from "../types";
import { dayNumber, localDay } from "./activity";
import { learningRewards } from "./duel";
import { cushion, itemMmr, makeQuestion, RANK_FIT, scorePractice } from "./adaptiveEngine";
import { scoreOfRating } from "./predictedScore";
import { readText } from "./skillLevel";
import { clamp, MMR_MAX, MASTER_STEP, RANKS, rankView } from "./rankSystem";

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

// How hard a text is, as the TOEIC score of the readers who get about seven in
// ten of its questions right: the same line that sorts questions into ranks.
const levelOf = (items: StudyItem[]) => scoreOfRating(items.reduce((sum, item) => sum + itemMmr(item), 0) / items.length + RANK_FIT);

// Every text, as the ordered list of its questions.
const TEXTS = (() => {
  const sets = new Map<string, StudyItem[]>();
  for (const item of READING_MODE_ITEMS) {
    const key = item.passage!.groupId ?? item.id;
    sets.set(key, [...(sets.get(key) ?? []), item]);
  }
  return [...sets.values()].map(items => ({ shelf: shelfOf(items[0]), level: levelOf(items),
    items: items.sort((a, b) => (a.passage!.questionIndex ?? 1) - (b.passage!.questionIndex ?? 1)) }));
})();
type Text = typeof TEXTS[number];
export const textsOn = (shelf: Shelf) => TEXTS.filter(text => text.shelf === shelf);

const met = (p: Progress, item: StudyItem) => (p.items[item.id]?.total ?? 0) > 0;
export const shelfCount = (p: Progress, shelf: Shelf) => {
  const texts = textsOn(shelf);
  return { read: texts.filter(text => text.items.every(item => met(p, item))).length, total: texts.length };
};

// The level -------------------------------------------------------------------
// A level of its own (chosen 2026-12-31): the answers here move it and nothing
// else does, so a ranked win never makes a text longer. It is a TOEIC score in
// steps of 50.
const STEP = 50, LOWEST = 100, HIGHEST = 950;
const round = (score: number) => clamp(STEP * Math.round(score / STEP), LOWEST, HIGHEST);

// The lengths that suit a reader from this score on, best first.
export const LENGTHS: readonly { from: number; shelves: readonly Shelf[] }[] = [
  { from: 0, shelves: ["short", "medium", "long"] },
  { from: 400, shelves: ["medium", "short", "long"] },
  { from: 600, shelves: ["medium", "long", "short"] },
  { from: 785, shelves: ["long", "medium", "short"] },
];

// Before the first text the rank is the best guess. Whoever read here before
// V2.50 already has a reading ability that says more.
const KNOWN_READER = 3;
/** Texts the player has answered something about, here or in a match. */
export const textsMet = (p: Progress) => TEXTS.filter(text => text.items.some(item => met(p, item))).length;
function startLevel(p: Progress) {
  if (textsMet(p) >= KNOWN_READER) {
    const { rating } = p.abilities.reading;
    return round(scoreOfRating(rating - cushion(rating, 0) + RANK_FIT));
  }
  const { info } = rankView(p.rank), next = RANKS[RANKS.indexOf(info) + 1]?.mmr ?? MMR_MAX;
  const part = p.rank.step < MASTER_STEP ? p.rank.step % 4 / 4 : 0;
  return round(scoreOfRating(info.mmr + part * (next - info.mmr)));
}
/** One more text without a mistake makes the next one harder. */
export const nearlyUp = (p: Progress) => (p.reading?.run ?? 0) >= UP - TEXT;
export const readingLevel = (p: Progress) => p.reading?.level ?? startLevel(p);

// The first text of a day is a little easier, and more so after a week away.
// The level itself stays: whoever still reads well is back on the second text.
const AWAY_DAYS = 7;
export function warmUp(p: Progress, at = Date.now()): 0 | 1 | 2 {
  if (!p.reading?.at) return 1;
  const days = dayNumber(localDay(at)) - dayNumber(localDay(p.reading.at));
  return days > AWAY_DAYS ? 2 : days > 0 ? 1 : 0;
}

// Two texts in a row without a mistake make the next one harder, and so does
// every further one. More wrong than right makes it easier at once. A text with
// a single question says less, so it counts a third as much.
const TEXT = 3, UP = 2 * TEXT, DOWN = 2;
function moved(p: Progress, answers: readonly ReadingAnswer[]): Pick<ReadingState, "level" | "run"> {
  const level = readingLevel(p), run = p.reading?.run ?? 0;
  // Known by heart: only a text read for the first time counts.
  if (!answers.length || answers.some(answer => (p.items[answer.id]?.total ?? 0) > 1)) return { level, run };
  const wrong = answers.filter(answer => !answer.correct).length;
  if (!wrong) {
    if (!finished(answers)) return { level, run };
    const row = Math.max(0, run) + (answers.length > 1 ? TEXT : 1);
    return row < UP ? { level, run: row } : { level: round(level + STEP), run: TEXT };
  }
  if (wrong * 2 <= answers.length) return { level, run: 0 };
  const row = Math.min(0, run) - wrong;
  return row > -DOWN ? { level, run: row } : { level: round(level - STEP), run: 0 };
}

// Within this much above the level a text still suits; far below it bores.
const ABOVE = 75, BELOW = 150;
const unread = (p: Progress, text: Text) => !text.items.some(item => met(p, item));
/** Texts of this length not read yet and at the reader's level. */
export const suited = (p: Progress, shelf: Shelf) => {
  const level = readingLevel(p);
  return textsOn(shelf).filter(text => unread(p, text) && text.level <= level + ABOVE && text.level >= level - BELOW).length;
};
export const suggestedShelf = (p: Progress): Shelf => {
  const level = readingLevel(p), { shelves } = LENGTHS.findLast(({ from }) => level >= from)!;
  return shelves.find(shelf => suited(p, shelf)) ?? shelves[0];
};

/** The next text: one not read yet, as close to the reader's level as there is. */
export function pickText(p: Progress, shelf: Shelf, previous?: string, random = Math.random, at = Date.now()): StudyItem[] {
  // A text waiting in the match or the placement test behind this screen would
  // be given away by reading it here.
  const held = new Set([p.round?.question.id, p.active?.question.id, previous]);
  const open = textsOn(shelf).filter(text => !text.items.some(item => held.has(item.id)));
  const target = readingLevel(p) - STEP * warmUp(p, at);
  const seen = (text: Text) => Math.max(...text.items.map(item => p.items[item.id]?.total ?? 0));
  const gap = (text: Text) => Math.abs(text.level - target);
  // An old text again is better than a new one far too hard.
  const fits = open.filter(text => text.level <= target + ABOVE), hard = open.filter(text => text.level <= target + 2 * ABOVE);
  const least = Math.min(...fits.map(seen));
  const pool = [fits.filter(text => !seen(text)), hard.filter(text => !seen(text)), fits.filter(text => seen(text) === least), open].find(texts => texts.length)!;
  const near = pool.sort((a, b) => gap(a) - gap(b)).slice(0, shelf === "short" ? 8 : 3);
  return near[Math.floor(random() * near.length)].items;
}
/** How hard the text this question belongs to is. */
export const textLevel = (item: StudyItem) => TEXTS.find(text => text.items.includes(item))!.level;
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

/** Puts a text on the table. One left half-way is paid for what was answered. */
export function openText(p: Progress, text: StudyItem[], at = Date.now()): Progress {
  const left = p.reading?.open?.answers.length ? finishText(p, p.reading.open.answers, at) : p;
  const { level, run } = moved(left, []);
  return { ...left, reading: { level, run, at: left.reading?.at ?? 0, open: { id: text[0].id, answers: [] } } };
}
/** The text left half-way, with its questions in order. */
export function openedText(p: Progress) {
  const open = p.reading?.open, text = open && TEXTS.find(({ items }) => items[0].id === open.id);
  return text && { items: text.items, shelf: text.shelf, answers: open.answers };
}

/** One answer: everything it teaches. The gold waits for the end of the text. */
export function scoreReading(p: Progress, question: Challenge, correct: boolean, at: number, combo = 0, picked?: string): Progress {
  const { practiceTurn: _, ...plain } = question;
  const { open } = p.reading ?? {};
  // Kept in the save, so a text left half-way goes on where it stopped.
  if (open && TEXTS.find(({ items }) => items[0].id === open.id)?.items[open.answers.length]?.id === question.id)
    p = { ...p, reading: { ...p.reading!, open: { ...open, answers: [...open.answers,
      { id: question.id, correct, gold: answerGold(p, question.id, correct, at), ...(picked !== undefined && { picked }) }] } } };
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

const finished = (answers: readonly ReadingAnswer[]) => answers.length > 0
  && answers.length === (ITEM_BY_ID.get(answers[0].id)?.passage?.questionCount ?? 1);
export const understood = (answers: readonly ReadingAnswer[]) => finished(answers) && answers.every(answer => answer.correct);

/** The end of a text: its gold, doubled once a day, one more understood, and the
 * level of the next one. A text given up half-way keeps the gold so far. */
export function finishText(p: Progress, answers: readonly ReadingAnswer[], at = Date.now()): Progress {
  if (!answers.length) return p;
  const gold = answers.reduce((sum, answer) => sum + answer.gold, 0);
  const double = gold > 0 && finished(answers) && doubleReady(p, at);
  const reading = { ...moved(p, answers), at };
  return { ...p, coins: (p.coins ?? 0) + gold * (double ? 2 : 1), articlesRead: p.articlesRead + Number(understood(answers)),
    ...(double && { readingDay: localDay(at) }), reading, levels: readText(p, reading.level, textsMet(p), at) };
}

/** The saved state, or nothing where it cannot be trusted. */
export function cleanReading(value: unknown): ReadingState | undefined {
  if (!value || typeof value !== "object") return;
  const { level, run, at, open } = value as Record<string, unknown>;
  const whole = (input: unknown, min: number, max: number): input is number => Number.isSafeInteger(input) && (input as number) >= min && (input as number) <= max;
  if (!whole(level, LOWEST, HIGHEST)) return;
  const state = { level: round(level), run: whole(run, 1 - DOWN, UP - 1) ? run : 0, at: whole(at, 0, 8.64e15) ? at : 0 };
  const { id, answers } = (open && typeof open === "object" ? open : {}) as Record<string, unknown>;
  const text = TEXTS.find(({ items }) => items[0].id === id);
  if (!text || !Array.isArray(answers) || answers.length > text.items.length) return state;
  const kept = answers.map((answer, i): ReadingAnswer | null => {
    const item = text.items[i], { correct, gold, picked } = (answer ?? {}) as Record<string, unknown>;
    if (answer?.id !== item.id || typeof correct !== "boolean" || !whole(gold, 0, correct ? goldOf(item) : 0)) return null;
    const { answer: right, distractors } = item.passage!;
    return { id: item.id, correct, gold, ...([right, ...distractors].includes(picked as string) && { picked: picked as string }) };
  });
  return kept.includes(null) ? state : { ...state, open: { id: text.items[0].id, answers: kept as ReadingAnswer[] } };
}

export const MILESTONES = [
  { goal: 1, prize: "徽章「閱讀掃描徽章」" }, { goal: 5, prize: "稱號「晨讀新芽」" }, { goal: 10, prize: "頭像「讀書水獺」" },
  { goal: 20, prize: "特效框「書頁翻飛框」" }, { goal: 50, prize: "稱號「閱覽室長」" },
] as const;
export const nextMilestone = (p: Progress) => MILESTONES.find(entry => p.articlesRead < entry.goal);
