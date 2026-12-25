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
