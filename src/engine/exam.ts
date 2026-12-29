import type { ExamRecord, Progress } from "../types";
import { dayNumber, latestDay, localDay, newActivity } from "./activity";
import { seedAbilities } from "./adaptiveEngine";
import { afterExam, type ExamScore } from "./predictedScore";
import { EXAM_FORMS, examSize, GOLD_SCORE, LISTENING_PARTS, READING_SECONDS, readingSeconds, scorable, sections, type ExamForm } from "./examForms";
import { clamp, MMR_MAX, MMR_MIN } from "./rankSystem";

// 模擬考: a smaller TOEIC. Every part keeps its share of the 200 questions and
// the clock keeps the real pace: the recording leads the listening half, and the
// reading half gives 45 seconds a question. The questions live in data/mock and
// are never used anywhere else, so nobody has seen them before.
//
// This file is the part the save needs; the papers load with the exam screen.
export { EXAM_FORMS, LISTENING_PARTS, READING_SECONDS, GOLD_SCORE, examSize, readingSeconds, scorable, type ExamForm };

/** The paper to sit next: the one taken least, in order. */
export function nextForm(p: Progress, minutes: ExamForm["minutes"]) {
  const sat = (form: ExamForm) => (p.exams ?? []).filter(record => record.form === form.id).length;
  return EXAM_FORMS.filter(form => form.minutes === minutes).reduce((best, form) => sat(form) < sat(best) ? form : best);
}

export type ExamResult = { form: string; at: number; right: number[]; answered: [number, number]; score: ExamScore;
  /** Listening and reading level on the scale the exam questions are rated on. */
  levels: [number, number] };
/** Gold for each right answer, once per paper. */
export const EXAM_GOLD = 4;

export function settleExam(p: Progress, result: ExamResult, at = Date.now()): Progress {
  const form = EXAM_FORMS.find(entry => entry.id === result.form);
  if (!form || p.exams?.some(record => record.at === result.at)) return p;
  const [heard, seen] = result.answered, answered = heard + seen;
  const right = sections(result.right), total = right[0] + right[1];
  const record: ExamRecord = { form: form.id, at: result.at, right, answered: result.answered, parts: result.right,
    total: result.score.total, listening: result.score.listening, reading: result.score.reading };
  const again = p.exams?.some(entry => entry.form === form.id);
  let next: Progress = { ...p, exams: [record, ...p.exams ?? []].slice(0, KEPT),
    casualPlayed: (p.casualPlayed ?? 0) + answered, casualWins: (p.casualWins ?? 0) + total };
  // Behind a day this save has already seen, the calendar stays as it is.
  if (dayNumber(localDay(at)) >= latestDay(p)) for (let i = 0; i < answered; i++) next = { ...next, ...newActivity(next, at) };
  // A paper seen before says little about the level, and pays nothing.
  if (again) return next;
  const [listening, reading] = sections(form.counts);
  const ratings = afterExam(p.abilities, result.score.levels,
    { listening: heard >= listening * .8, reading: seen >= reading * .8 });
  return { ...next, coins: (p.coins ?? 0) + total * EXAM_GOLD,
    abilities: seedAbilities(p.mmr, Object.fromEntries(Object.entries(ratings).map(([key, rating]) => [key, { rating: clamp(rating, MMR_MIN, MMR_MAX) }]))) };
}

const KEPT = 40;
const whole = (value: unknown, max: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
const pair = (value: unknown, max: number): value is [number, number] => Array.isArray(value) && value.length === 2 && value.every(n => whole(n, max));
const range = (value: unknown, max: number) => pair(value, max) && value[0] <= value[1];

export function cleanExams(value: unknown): ExamRecord[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<number>();
  const records = value.flatMap((raw): ExamRecord[] => {
    if (!raw || typeof raw !== "object") return [];
    const { form, at, right, answered, parts, total, listening, reading } = raw as ExamRecord;
    const known = EXAM_FORMS.find(entry => entry.id === form);
    if (!known || !whole(at, 8.64e15) || seen.has(at) || !pair(right, 100) || !pair(answered, 100)
      || !Array.isArray(parts) || parts.length !== 7 || !parts.every((n, i) => whole(n, known.counts[i]))
      || !range(total, 990) || !range(listening, 495) || !range(reading, 495)) return [];
    seen.add(at);
    return [{ form, at, right, answered, parts, total, listening, reading }];
  });
  return records.length ? records.sort((a, b) => b.at - a.at).slice(0, KEPT) : undefined;
}
export const mergeExams = (a?: ExamRecord[], b?: ExamRecord[]) => cleanExams([...a ?? [], ...b ?? []]);
