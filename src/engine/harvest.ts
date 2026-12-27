import { ITEM_BY_ID } from "../data/wordBank";
import { localDay } from "./activity";
import { MASTERY_STEPS } from "./srsEngine";
import type { Progress } from "../types";

export type Gain = { id: string; label: string; english: boolean; box: number; left: number; missed: boolean };

// What the player just proved, in words they will recognise.
function describe(id: string) {
  if (id.startsWith("custom:")) return { label: id.slice(7), english: true };
  const item = ITEM_BY_ID.get(id);
  if (!item) return null;
  if (item.passage) return { label: `${item.passage.kind === "listening" ? "聽力" : "閱讀"}「${item.passage.skill}」題`, english: false };
  if (item.part2) return { label: `聽力應答「${item.part2.trap}」題`, english: false };
  if (item.term === "sentence insertion") return { label: "句子插入題", english: false };
  return { label: item.term, english: true };
}

// Weak points that moved up today, warm-up and matches together, with the
// ones closest to being mastered first, then words before "a listening
// question", because a word is something to remember. One match often has none.
export function harvest(p: Progress, at = Date.now()): Gain[] {
  if (p.gains?.day !== localDay(at)) return [];
  return [...p.gains.ids].reverse().flatMap(id => {
    const box = p.weakPoints[id]?.box ?? 0;
    const text = box ? describe(id) : null;
    const counts = p.items[id];
    // Starred words join the reviews without ever having been missed.
    return text ? [{ id, ...text, box, left: MASTERY_STEPS - box,
      missed: id.startsWith("custom:") || (!!counts && counts.total > counts.wins) }] : [];
  }).sort((a, b) => b.box - a.box || Number(b.english) - Number(a.english));
}
