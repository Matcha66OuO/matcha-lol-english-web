import type { Progress } from "../types";

// Shared interpolation anchors for both sections. Combine reading skills
// before rounding so section scores always add to the displayed total.
export function predictedScore(a: Progress["abilities"]) {
  const anchors = [[400,5],[500,180],[600,225],[920,280],[1200,350],[1700,400],[2100,450],[2500,485],[2800,495]];
  function section(rating: number) {
    const i = anchors.findIndex(([x]) => rating <= x);
    if (i < 0) return 495;
    if (!i) return 5;
    const [x,y] = anchors[i-1], [end,high] = anchors[i];
    return 5 * Math.round((y + (high-y)*(rating-x)/(end-x))/5);
  }
  const listening = section(a.listening.rating);
  const reading = section((a.vocab.rating*2+a.grammar.rating*3+a.reading.rating*4+a.paraphrase.rating)/10);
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
    return low <= 5 ? { low, high: Math.max(high, floor), label: `${Math.max(high, floor)} 以下` } : { low, high, label: `${low}–${high}` };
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
