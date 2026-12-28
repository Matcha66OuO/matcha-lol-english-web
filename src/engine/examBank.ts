import m15a from "../data/mock/m15a.json";
import m15b from "../data/mock/m15b.json";
import m15c from "../data/mock/m15c.json";
import m30a from "../data/mock/m30a.json";
import m30b from "../data/mock/m30b.json";
import audio from "../data/mockAudio.json";
import { EXAM_FORMS, LISTENING_PARTS, readingSeconds, type ExamResult } from "./exam";
import { chanceAt, examLevel, examScale, examScore, type ExamAnswer } from "./predictedScore";

// The papers. `k` is the right option and `r` its difficulty on the ability scale.
export type ExamQuestion = { id: string; ask: string; askZh: string; o: string[]; zh: string[]; note: string; r: number; k: number };
export type ExamUnit = {
  part: number; q: ExamQuestion[]; zh?: string; voice?: string;
  art?: string; alt?: string; text?: string; kind?: string;
  graphic?: { title: string; rows: string[][] };
  docs?: { kind: string; text: string }[];
};
export type ExamPaper = { id: string; units: ExamUnit[] };
export const PAPERS = Object.fromEntries([m15a, m15b, m15c, m30a, m30b].map(paper => [paper.id, paper as ExamPaper]));

export const PART_NAME = ["", "照片描述", "應答問題", "簡短對話", "簡短獨白", "句子填空", "段落填空", "閱讀測驗"];
export const PART_HELP = ["", "看圖，聽四個描述，選最符合的。描述不會印出來。", "聽一句話和三個回答，選最適合的。題目不會印出來。",
  "聽一段對話，回答三題。", "聽一個人說話，回答三題。", "選出最適合填進空格的字。", "一篇文章有四個空格。", "讀文章，回答問題。"];

const clips = audio as Record<string, { seconds: number; cues: number[] }>;
export const clipOf = (unit: ExamUnit) => ({ ...clips[unit.q[0].id], url: `${import.meta.env.BASE_URL}audio/listening/mock/${unit.q[0].id}.mp3` });

/** The numbers printed on the paper: where each unit starts. */
export function layout(paper: ExamPaper) {
  let number = 1;
  return paper.units.map(unit => {
    const first = number;
    number += unit.q.length;
    return { unit, first };
  });
}
export const listeningSeconds = (paper: ExamPaper) => paper.units.filter(unit => unit.part <= LISTENING_PARTS)
  .reduce((sum, unit) => sum + clipOf(unit).seconds, 0);
export const paperSeconds = (id: string) => Math.round(listeningSeconds(PAPERS[id])) + readingSeconds(EXAM_FORMS.find(form => form.id === id)!);

export type Answers = Record<string, number>;
const isReading = (unit: ExamUnit) => unit.part > LISTENING_PARTS;
const pool = (reading: boolean) => Object.values(PAPERS).flatMap(paper => paper.units).filter(unit => isReading(unit) === reading)
  .flatMap(unit => unit.q.map(q => ({ rating: q.r, choices: q.o.length })));
export const SCALE = { listening: examScale("listening", pool(false)), reading: examScale("reading", pool(true)) };
/** A blank counts as a wrong answer, as it does in the real test. */
export function gradeExam(paper: ExamPaper, answers: Answers, at: number): ExamResult {
  const right = [0, 0, 0, 0, 0, 0, 0], answered: [number, number] = [0, 0];
  const lists: Record<"listening" | "reading", ExamAnswer[]> = { listening: [], reading: [] };
  for (const unit of paper.units) for (const q of unit.q) {
    const correct = answers[q.id] === q.k, reading = isReading(unit);
    right[unit.part - 1] += Number(correct);
    answered[Number(reading)] += Number(answers[q.id] !== undefined);
    lists[reading ? "reading" : "listening"].push({ rating: q.r, choices: q.o.length, correct });
  }
  return { form: paper.id, at, right, answered, score: examScore(lists, SCALE), levels: [examLevel(lists.listening), examLevel(lists.reading)] };
}

// What to practise next: the part furthest below what the rest of the same
// section predicts, so a part with harder questions is not blamed for them.
const PRACTICE = [0, 4, 4, 4, 4, 2, 2, 3];
export const PRACTICE_NAME: Record<number, string> = { 2: "文法", 3: "閱讀", 4: "聽力" };
export function weakestPart(paper: ExamPaper, result: ExamResult) {
  const parts = [2, 3, 4, 5, 6, 7].map(part => {
    const questions = paper.units.filter(unit => unit.part === part).flatMap(unit => unit.q);
    const level = result.levels[Number(part > LISTENING_PARTS)];
    const expected = questions.reduce((sum, q) => sum + chanceAt(level, { rating: q.r, choices: q.o.length }), 0);
    const right = result.right[part - 1], wrong = questions.length - right;
    return { part, source: PRACTICE[part], right, wrong, size: questions.length, gap: (right - expected) / questions.length };
  }).filter(entry => entry.wrong > 0);
  return parts.length ? parts.reduce((worst, entry) => entry.gap < worst.gap ? entry : worst) : undefined;
}

// Taiwan's certificate colours.
export const BANDS = [
  { name: "橘色", from: 10, to: 215, color: "#e98a3a" }, { name: "棕色", from: 220, to: 465, color: "#a8754a" },
  { name: "綠色", from: 470, to: 725, color: "#3fae74" }, { name: "藍色", from: 730, to: 855, color: "#4b8fe8" },
  { name: "金色", from: 860, to: 990, color: "#e6b84a" }] as const;
export const bandOf = (score: number) => BANDS.findLast(band => score >= band.from) ?? BANDS[0];

// --- A sitting in progress ---------------------------------------------------
// Kept outside the save, so a phone call or a reload does not cost half an hour.
const RUN_KEY = "matcha_mock_exam_run_v1";
export type ExamRun = { id: string; at: number; answers: Answers; unit: number; second: number; phase: "listening" | "between" | "reading"; left: number };
export function saveRun(run: ExamRun | null) {
  try { if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run)); else localStorage.removeItem(RUN_KEY); } catch { /* the exam still works, it just cannot be resumed */ }
}
export function loadRun(now = Date.now()): ExamRun | null {
  try {
    const run = JSON.parse(localStorage.getItem(RUN_KEY) ?? "null") as ExamRun | null;
    const paper = run && PAPERS[run.id];
    const fine = paper && [run.at, run.second, run.left].every(n => Number.isFinite(n) && n >= 0) && now - run.at < 86_400_000
      && Number.isInteger(run.unit) && run.unit >= 0 && run.unit < paper.units.length && run.answers && typeof run.answers === "object"
      && ["listening", "between", "reading"].includes(run.phase) && (paper.units[run.unit].part > LISTENING_PARTS) === (run.phase === "reading");
    return fine ? run : null;
  } catch { return null; }
}
