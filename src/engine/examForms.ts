// The papers of the mock exam and how long each half is. Kept apart from exam.ts
// because duel.ts reads it while loading: this file imports no engine module.
export type ExamForm = { id: string; minutes: 15 | 30; name: string; counts: number[] };
export const EXAM_FORMS: ExamForm[] = [
  { id: "m15a", minutes: 15, name: "第 1 回", counts: [1, 3, 6, 3, 3, 4, 5] },
  { id: "m15b", minutes: 15, name: "第 2 回", counts: [1, 3, 6, 3, 3, 4, 5] },
  { id: "m15c", minutes: 15, name: "第 3 回", counts: [1, 3, 6, 3, 3, 4, 5] },
  { id: "m30a", minutes: 30, name: "第 1 回", counts: [1, 6, 9, 9, 8, 4, 13] },
  { id: "m30b", minutes: 30, name: "第 2 回", counts: [1, 6, 9, 9, 8, 4, 13] },
];
export const LISTENING_PARTS = 4;
export const READING_SECONDS = 45;
export const GOLD_SCORE = 860;
export const examSize = (form: ExamForm) => form.counts.reduce((sum, count) => sum + count, 0);
export const sections = (counts: number[]): [number, number] => [counts.slice(0, LISTENING_PARTS), counts.slice(LISTENING_PARTS)]
  .map(list => list.reduce((sum, count) => sum + count, 0)) as [number, number];
export const readingSeconds = (form: ExamForm) => sections(form.counts)[1] * READING_SECONDS;

/** With half a section left blank there is not enough to estimate a score from. */
export function scorable(id: string, answered: [number, number]) {
  const form = EXAM_FORMS.find(entry => entry.id === id);
  return !!form && sections(form.counts).every((size, i) => answered[i] >= size / 2);
}
