import type { Progress } from "../types";
import { PROMOTION_STEPS, RANKS } from "./rankSystem";

export const rankRewards = RANKS.map((tier, i) => {
  const step = i < 7 ? i * 4 : i + 21;
  const target = tier.zh + (step < 28 ? " IV" : "");
  return {
    step, target, tier, id: "badge-rank-" + tier.id, kind: "badge" as const,
    name: tier.zh + "戰徽", limited: true, condition: "達到" + target,
    rarity: i < 2 ? "普通" : i < 4 ? "稀有" : i < 7 ? "史詩" : "傳說",
    test: (p: Progress) => peakStep(p) >= step,
  };
});

// Older saves retain placement ranks and a few permanent rank milestones.
export function peakStep(p: Progress): number {
  return Math.max(p.peakStep ?? 0, p.rank?.step ?? 0,
    ...(p.placements ?? []).map(r => r.rank.step),
    ...["gold", "platinum", "diamond"].map((id,i) =>
      Object.hasOwn(p.achievements ?? {}, id) ? [12,16,24][i] : 0));
}

export function nextReward(p: Progress) {
  const reward = rankRewards.find(r => !r.test(p) && !p.inventory?.includes(r.id));
  if (!reward) return null;
  const {step, lp, promo} = p.rank;
  const gates = PROMOTION_STEPS.filter(s => s >= step && s < reward.step);
  // A won series places the player at 15 LP in the next tier.
  const remaining = (reward.step-step)*100-lp - 15 * gates.filter(s => s+1 < reward.step).length;
  const start = rankRewards.filter(r => r.step <= step).at(-1)!.step;
  const max = (reward.step-start)*100 - 15*gates.filter(s => s+1 < reward.step).length;
  const requirement = promo && reward.step === promo.targetStep
    ? `BO3 再勝 ${2-promo.wins} 場`
    : `再 ${remaining} LP` + (gates.length ? `＋通過 ${gates.length} 次 BO3` : "");
  return {reward, remaining, requirement, value:max-remaining, max};
}
