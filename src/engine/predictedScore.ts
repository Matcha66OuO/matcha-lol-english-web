import type { Progress } from "../types";

// Shared interpolation anchors for both sections. Combine reading skills
// before rounding so section scores always add to the displayed total.
// Below 500 the bank had nothing to tell people apart until V2.29.
const anchors = [[100,50],[400,125],[500,180],[600,225],[920,280],[1200,350],[1700,400],[2100,450],[2500,485],[2800,495]];
function section(rating: number) {
  const i = anchors.findIndex(([x]) => rating <= x);
  if (i < 0) return 495;
  if (!i) return anchors[0][1];
  const [x,y] = anchors[i-1], [end,high] = anchors[i];
  return 5 * Math.round((y + (high-y)*(rating-x)/(end-x))/5);
}
/** The score a single ability stands for, on the same scale as predictedScore. */
export const scoreOfRating = (rating: number) => 2 * section(rating);
const readingRating = (a: Progress["abilities"]) => (a.vocab.rating*2+a.grammar.rating*3+a.reading.rating*4+a.paraphrase.rating)/10;

export function predictedScore(a: Progress["abilities"]) {
  const listening = section(a.listening.rating);
  const reading = section(readingRating(a));
  return { listening, reading, total: listening + reading };
}

// Below this many answers the ability model still mostly shows its prior.
export const MIN_EVIDENCE = 15;
const PRELIMINARY_UNTIL = 100;

// Answers behind the current ability estimate. Placement refits every skill,
// so only its own answers and the ones after it count.
function evidence(p: Progress) {
  const total = p.played + (p.casualPlayed ?? 0);
  const placement = p.placements[0];
  return placement ? placement.answers.length + Math.max(0, total - (placement.answered ?? 0)) : total;
}

/**
 * The only TOEIC figure shown to the player. The width covers about 80% of
 * simulated players at each sample size, plus the real test's own
 * measurement error, and is centred on predictedScore so progress deltas
 * and the range always agree.
 */
export function scoreRange(p: Progress) {
  const answers = evidence(p);
  const needed = Math.max(0, MIN_EVIDENCE - answers);
  const { total, listening, reading } = predictedScore(p.abilities);
  // Skipping placement starts from a generic prior, which converges slower.
  const half = 35 + 90 / (1 + (p.placements.length ? answers : answers / 2) / 40);
  const span = (score: number, width: number, max: number, floor: number) => {
    const low = Math.max(5, 10 * Math.round((score - width) / 10));
    const high = Math.min(max, 10 * Math.round((score + width) / 10));
    // Guessing alone scores about this much on the real test, so nothing
    // below it can be told apart.
    return low < floor / 2 || high <= floor ? { low: 5, high: Math.max(high, floor), label: `${Math.max(high, floor)} 以下` } : { low, high, label: `${low}–${high}` };
  };
  const range = span(total, half, 990, 200);
  return {
    ...range, needed, preliminary: answers < PRELIMINARY_UNTIL,
    label: needed ? `再答 ${needed} 題後估計` : range.label,
    listening: span(listening, half * .7, 495, 100).label,
    reading: span(reading, half * .7, 495, 100).label,
  };
}

// What to aim for next. A beginner's distance to the final target is only
// discouraging, so name the next 50 points until the target is in range.
export function scoreGoal(p: Progress) {
  const { low, high, needed } = scoreRange(p);
  if (needed || high >= p.targetScore) return targetGap(p);
  return low <= 5 ? `下一個小目標：突破 ${high} 分`
    : `下一個小目標：站穩 ${Math.min(p.targetScore, 50 * Math.floor(low / 50) + 50)} 分`;
}

export function targetGap(p: Progress) {
  const { low, high, needed } = scoreRange(p);
  const target = p.targetScore;
  if (needed) return `目標 ${target}`;
  if (low >= target) return `已超過目標 ${target}`;
  if (low <= 5) return `距目標 ${target} 還差 ${target - high} 分以上`;
  return high >= target ? `目標 ${target} 已在範圍內` : `距目標 ${target} 約 ${target - high}–${target - low} 分`;
}

// --- One mock exam ----------------------------------------------------------
// What a single sitting says by itself, on the same scale as the figure above.
// Each section weighs how likely its answers are at every level, guessing
// included, so fewer questions give a wider range instead of a bolder claim.
export type ExamAnswer = { rating: number; choices: number; correct: boolean };
export type ExamScore = { total: [number, number]; listening: [number, number]; reading: [number, number];
  /** Middle and spread of each section on the everyday ability scale. */
  levels: Record<"listening" | "reading", { rating: number; spread: number }> };
type Question = Pick<ExamAnswer, "rating" | "choices">;
const LEVELS = Array.from({ length: 57 }, (_, i) => 200 + i * 50);

export function chanceAt(level: number, { rating, choices }: Question) {
  const guess = 1 / choices;
  return guess + (.98 - guess) / (1 + Math.exp((rating - level) / 185));
}

function interpolate(points: number[][], x: number) {
  const i = points.findIndex(([end]) => x <= end);
  if (i < 0) return points.at(-1)![1];
  if (!i) return points[0][1];
  const [from, low] = points[i - 1], [to, high] = points[i];
  return low + (high - low) * (x - from) / (to - from);
}

// Share of right answers to section score. TOEIC publishes no such table and
// adjusts every form, so this is the middle of two unofficial ones:
// prepedu.com/zh-hant/blog/toeic-listening-and-reading-score and
// lumetest.com/blog/toeic/toeic-score-chart-conversion.
const FROM_SHARE = {
  listening: [[0, 5], [.2, 45], [.3, 105], [.4, 165], [.5, 225], [.6, 290], [.7, 340], [.8, 400], [.9, 465], [.97, 495]],
  reading: [[0, 5], [.2, 40], [.3, 95], [.4, 150], [.5, 205], [.6, 265], [.7, 315], [.8, 370], [.9, 440], [1, 495]],
};
export type ExamScale = (level: number) => number;
/** What each level scores when it sits all these questions. Built from every paper together, so an easier paper is not worth more. */
export function examScale(name: keyof typeof FROM_SHARE, questions: Question[]): ExamScale {
  return level => {
    const share = questions.reduce((sum, question) => sum + chanceAt(level, question), 0) / questions.length;
    return 5 * Math.round(interpolate(FROM_SHARE[name], share / .98) / 5);
  };
}
// The everyday ability that shows the same section score.
const everyday = (score: number) => interpolate(anchors.map(([rating, points]) => [points, rating]), score);

export function examScore(answers: Record<"listening" | "reading", ExamAnswer[]>, scale: Record<"listening" | "reading", ExamScale>): ExamScore {
  const read = (list: ExamAnswer[], scores: number[]) => {
    const odds = levelOdds(list), abilities = scores.map(everyday);
    const rating = odds.reduce((sum, odd, i) => sum + odd * abilities[i], 0);
    const spread = Math.sqrt(odds.reduce((sum, odd, i) => sum + odd * (abilities[i] - rating) ** 2, 0));
    return { odds, scores, level: { rating: Math.round(rating), spread: Math.round(spread) } };
  };
  // Wide enough to hold about four in five simulated players. Nothing on a
  // perfect section says where the player stops, so its range is open at the
  // top; at the lowest level it is open at the bottom.
  const span = (points: [score: number, odd: number][], perfect: boolean, floor: number, ceiling: number): [number, number] => {
    points.sort(([a], [b]) => a - b);
    const at = (share: number) => {
      let sum = 0;
      return points.find(([, odd]) => (sum += odd) >= share - 1e-9)![0];
    };
    const low = at(.14);
    return [low <= points[0][0] ? floor : Math.max(floor, 10 * Math.floor(low / 10)), perfect ? ceiling : Math.min(ceiling, 10 * Math.ceil(at(.86) / 10))];
  };
  const l = read(answers.listening, LEVELS.map(scale.listening)), r = read(answers.reading, LEVELS.map(scale.reading));
  const [heard, seen] = [answers.listening, answers.reading].map(list => list.every(answer => answer.correct));
  const listening = span(l.scores.map((score, i) => [score, l.odds[i]]), heard, 5, 495);
  const reading = span(r.scores.map((score, i) => [score, r.odds[i]]), seen, 5, 495);
  const [low, high] = span(l.scores.flatMap((a, i) => r.scores.map((b, j): [number, number] => [a + b, l.odds[i] * r.odds[j]])), heard && seen, 10, 990);
  return { listening, reading, total: [listening[0] + reading[0] === 10 ? 10 : low, high],
    levels: { listening: l.level, reading: r.level } };
}

/** How likely each level is, given one section's answers. */
function levelOdds(list: ExamAnswer[]) {
  const logs = LEVELS.map(level => list.reduce((sum, answer) => {
    const chance = chanceAt(level, answer);
    return sum + Math.log(answer.correct ? chance : 1 - chance);
  }, 0));
  const top = Math.max(...logs), weights = logs.map(log => Math.exp(log - top));
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map(weight => weight / all);
}
/** The middle level on the scale the exam questions are rated on. */
export const examLevel = (list: ExamAnswer[]) => levelOdds(list).reduce((sum, odd, i) => sum + odd * LEVELS[i], 0);

// How far the ability estimate follows one exam: about a quarter of
// the way after twenty-five answers in a section, less when they leave more
// room. Kept small because the score table above is unofficial.
const TRUST = 150;
export function afterExam(a: Progress["abilities"], levels: ExamScore["levels"], counted: Record<"listening" | "reading", boolean>) {
  const step = (from: number, { rating, spread }: ExamScore["levels"]["reading"]) => (rating - from) * TRUST ** 2 / (TRUST ** 2 + spread ** 2);
  const heard = counted.listening ? step(a.listening.rating, levels.listening) : 0;
  const seen = counted.reading ? step(readingRating(a), levels.reading) : 0;
  return Object.fromEntries(Object.entries(a).map(([key, value]) =>
    [key, Math.round(value.rating + (key === "listening" ? heard : seen))])) as Record<keyof Progress["abilities"], number>;
}
