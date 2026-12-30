import { learningRewards } from "./duel";
import { WORDS, isStarter, savedLegacyItems } from "../data/wordBank";
import type { Difficulty, Progress, Rating, Srs, StudyItem } from "../types";
import { localDay, newActivity } from "./activity";
import { tierOfRating } from "./rankSystem";
import { fitsDifficulty } from "./adaptiveEngine";

const DAY_MS = 86_400_000;

export function reviewSchedule(old: Srs | undefined, quality: Rating, now: number): Srs {
  const ease = old?.ease ?? 2.5;
  const reps = old?.reps ?? 0;
  const difference = 5 - quality;
  const nextEase = Math.max(1.3, Math.min(4, ease + 0.1 - difference * (0.08 + difference * 0.02)));
  const normal = reps === 0 ? 1 : reps === 1 ? 6 : Math.max((old?.interval ?? 0) + 1, Math.round((old?.interval ?? 1) * ease));
  const days = quality === 1 ? 0 : quality === 3 ? 1 : quality === 4 ? normal : Math.max(normal + 1, Math.round(normal * 1.35));
  const interval = Math.min(days, 3650);
  return {
    due: now + interval * DAY_MS, ease: nextEase, interval,
    reps: quality < 3 ? 0 : reps + 1, reviews: (old?.reviews ?? 0) + 1,
  };
}

export function reviewCard(progress: Progress, id: string, quality: Rating, now: number, recall = false): Progress {
  // Capture the weekly baseline before recall or mastery counters advance.
  const activity = newActivity(progress, now, true);
  if (recall) progress = learningRewards({ ...progress, ...reviewWeakPoint(progress, id, quality === 4, now, true),
    recallCorrect: progress.recallCorrect + Number(quality === 4) }, now);
  if (id.startsWith("custom:")) {
    return {
      ...progress, ...activity,
      customCards: progress.customCards.map(card => customId(card.word) === id
        ? { ...card, srs: reviewSchedule(card.srs, quality, now) } : card),
    };
  }
  const item = progress.items[id] ?? { wins: 0, total: 0, run: 0 };
  return {
    ...progress, ...activity,
    items: { ...progress.items, [id]: { ...item, srs: reviewSchedule(item.srs, quality, now) } },
  };
}

export function masteryOf(progress: Progress, id: string) {
  if (progress.weakPoints[id]?.box === MASTERY_STEPS) return "已攻克";
  const item = progress.items[id];
  if (id in progress.mistakes) return "易錯";
  if (!item) return "未學";
  return item.run >= 3 || (item.srs?.reps ?? 0) >= 3 ? "已精通" : "學習中";
}

const customId = (word: string) => `custom:${word}`;
export type DeckCard = Pick<StudyItem, "id" | "term" | "zh"> & Partial<Pick<StudyItem, "exampleEn" | "collocation" | "exampleZh" | "sentenceZh" | "tip" | "ipa" | "pos" | "cefr" | "topic">> & {
  custom?: boolean;
  srs?: Srs;
};

export function deckOverview(progress: Progress, filter: Difficulty, now: number) {
  // New words match what the player can read, not what the rank is called.
  const group = tierOfRating(progress.abilities.vocab.rating);
  const due: DeckCard[] = [], mistakes: DeckCard[] = [], fresh: DeckCard[] = [];
  let scheduled = 0;
  function add(card: DeckCard, isNew: boolean) {
    if ([card.term, card.zh, card.exampleEn, card.exampleZh, card.tip].some(text => text?.includes("____"))) return;
    if (card.srs) {
      if (card.srs.due <= now) due.push(card);
      else scheduled++;
    } else if (card.id in progress.mistakes) mistakes.push(card);
    else if (isNew) fresh.push(card);
  }
  // Personal cards have no bank tier. Include them in automatic review.
  if (filter === "auto") {
    for (const { word, meaning, example, srs } of progress.customCards) {
      add({ custom: true, id: customId(word), term: word, zh: meaning, exampleEn: example || undefined, srs }, true);
    }
  }
  const personal = new Set(filter === "auto" ? progress.customCards.map(c => c.word.trim().toLowerCase()) : []);
  // The most basic words open the deck, but only for someone who needs them.
  const basics = progress.placements.length > 0 && progress.abilities.vocab.rating < 660;
  const bank = basics ? [...WORDS.filter(isStarter), ...WORDS.filter(item => !isStarter(item))] : WORDS;
  for (const item of [...savedLegacyItems(progress), ...bank]) {
    if (personal.has(item.term.toLowerCase())) continue;
    if (item.part || !fitsDifficulty(item, filter)) continue;
    const srs = progress.items[item.id]?.srs;
    const isNew = item.archived ? progress.bookmarks.includes(item.id) : (basics || !isStarter(item)) && (filter !== "auto" || item.tier === group);
    if (!srs && !isNew && !(item.id in progress.mistakes)) continue;
    add(srs ? { ...item, srs } : item, isNew);
  }
  due.sort((a, b) => a.srs!.due - b.srs!.due);
  return { deck: [...due, ...mistakes, ...fresh], scheduled };
}

export function getDeck(progress: Progress, filter: Difficulty, now: number) {
  return deckOverview(progress, filter, now).deck;
}

// Question reviews coexist with the independent self-graded flashcard schedule.
// A miss returns to box 0. Each due correct answer climbs exactly one box,
// and boxes 1+ only come due on a later calendar day, so reaching box 3
// always takes three correct answers on three different days.
export const MASTERY_STEPS = 3;
const RETRY_MS = 600_000;
// A mastered item is checked after a month, then every three months. Coming
// back every week, those items alone were a third of what a daily player saw.
const gapDays = [0, 1, 3, 30];
const STILL_MASTERED = 90;
function nextDue(box: number, now: number, days = gapDays[box]) {
  if (!box) return now + RETRY_MS;
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  midnight.setDate(midnight.getDate() + days);
  // Eight hours of slack keep a daily habit on schedule when today's
  // session starts earlier than yesterday's.
  return Math.max(midnight.getTime(), now + days * DAY_MS - DAY_MS / 3);
}

// Today's list for the "what I gained today" line: a climb adds the item and
// a later miss on the same day takes it back.
const GAINS = 200;
function gainsAfter(p: Progress, id: string, climbed: boolean, now: number) {
  const day = localDay(now);
  const ids = p.gains?.day === day ? p.gains.ids.filter(entry => entry !== id) : [];
  return { day, ids: climbed ? [...ids, id].slice(-GAINS) : ids };
}

export function reviewWeakPoint(p: Progress, id: string, correct: boolean, now: number, review = false) {
  const old = p.weakPoints[id];
  const spaced = review || (!!p.lastStudyId && p.lastStudyId !== id);
  // Fast sessions may retry a fresh miss early once another item came in
  // between. Every later box waits for its day.
  const early = !!old && now < old.due && !(old.box === 0 && spaced);
  if (correct && (!old || early)) return { lastStudyId: id };
  const box = correct ? Math.min(MASTERY_STEPS, old!.box + 1) : 0;
  const earned = box === MASTERY_STEPS && old?.box !== MASTERY_STEPS && !p.masteredIds.includes(id);
  return {
    weakPoints: { ...p.weakPoints, [id]: { box, due: nextDue(box, now, box === MASTERY_STEPS && old?.box === MASTERY_STEPS ? STILL_MASTERED : undefined) } },
    gains: gainsAfter(p, id, correct && old!.box < MASTERY_STEPS, now),
    lastStudyId: id,
    weakSteps: p.weakSteps + Number(correct),
    masteredIds: earned ? [...p.masteredIds, id] : p.masteredIds,
    masteredWeakPoints: p.masteredWeakPoints + Number(earned),
  };
}
