import type { Progress } from "../types";
import { growthStatus } from "./growth";
import { KINGS } from "./kingList";
import { SEAL_POWER } from "./kings";

// 貓咪戰力: one number for how strong the cat is, for the battle game that comes
// later. Always worked out, never saved. It follows the rules of the battle game's
// design for a cat without a job or gear yet, so the number will not jump when
// that opens. English questions, ranks and the predicted score never read it.
export function powerAt(level: number, seals: number) {
  const ease = (x: number, top: number) => top * x / (x + 400);
  const boss = seals * SEAL_POWER / 100, trinket = 6.8;
  const other = Math.round(10 + trinket), main = Math.round(10 + 5 * level + trinket);
  const attack = 11.3 * (1 + main / 100) * (1 + boss);
  const health = (165 + 14 * level + main * 3) * (1.3 + boss);
  const armor = 5.8 + main * .1;
  const critical = .05 + ease(other, .6), speed = 1 + ease(other, .5), haste = ease(other, .4);
  return Math.round(attack * (1 + critical * .5) * speed * (1 + haste * .4) * 6 + health * (1 + armor / 100) * .6);
}
export const sealCount = (p: Progress) => KINGS.filter(king => p.kings?.seals[king.id]).length;
export const catPower = (p: Progress) => powerAt(growthStatus(p).level, sealCount(p));
