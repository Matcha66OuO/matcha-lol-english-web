import type { Progress } from "../types";
import { POINTS, PROMOTION_STEPS, RANKS } from "./rankSystem";

const cosmetics: Record<string, [avatar: string, theme?: string, frame?: string]> = {
  bronze: ["蒸汽熊仔"],
  silver: ["月影雪兔"],
  gold: ["旭日隼", "日暮沙海", "旭日光輪框"],
  platinum: ["潮汐水母", "深海遺跡", "潮汐水環框"],
  emerald: ["森靈樹蛙", undefined, "森靈藤蔓框"],
  diamond: ["冰晶雪狼", "冰晶群峰", "冰晶稜光框"],
  master: ["星環祭司", "雙星軌道", "星環軌道框"],
  grandmaster: ["烈焰鬼武者", undefined, "烈焰戰魂框"],
  challenger: ["天翼獅皇", "雲端王城", "天翼王冠框"],
};

export const rankRewards = RANKS.map((tier, i) => {
  const step = i < 7 ? i * 4 : i + 21;
  const target = tier.zh + (step < 28 ? " IV" : "");
  const [avatar, theme, frame] = cosmetics[tier.id] ?? [];
  const common = {
    step, target, tier, limited: true, condition: "達到" + target,
    rarity: i < 2 ? "普通" : i < 4 ? "稀有" : i < 7 ? "史詩" : "傳說",
    test: (p: Progress) => roadStep(p) >= step,
  };
  const badge = {...common, id: "badge-rank-" + tier.id, kind: "badge" as const, name: tier.zh + "戰徽"};
  const items = [
    badge,
    ...(avatar ? [{...common, id: "avatar-rank-" + tier.id, kind: "avatar" as const, name: avatar}] : []),
    ...(theme ? [{...common, id: "theme-rank-" + tier.id, kind: "theme" as const, name: theme}] : []),
    ...(frame ? [{...common, id: "frame-rank-" + tier.id, kind: "frame" as const, name: frame}] : []),
  ];
  return {...badge, items};
});

export const rankItems = rankRewards.flatMap(r => r.items);

// Older saves retain placement ranks and a few permanent rank milestones.
export function peakStep(p: Progress): number {
  return Math.max(p.peakStep ?? 0, p.rank?.step ?? 0,
    ...(p.placements ?? []).map(r => r.rank.step),
    ...["gold", "platinum", "diamond"].map((id,i) =>
      Object.hasOwn(p.achievements ?? {}, id) ? [12,16,24][i] : 0));
}

// Placement sets the rank at once but hands its skipped rewards over one win
// at a time, so the first matches always unlock something.
export function roadStep(p: Progress): number {
  return Math.min(peakStep(p), p.roadStep ?? Infinity);
}

export function advanceRoad(p: Progress, peak: number): number | undefined {
  if (p.roadStep === undefined) return undefined;
  return rankRewards.find(r => r.step > p.roadStep! && r.step <= peak)?.step ?? peak;
}

export function nextReward(p: Progress) {
  const reward = rankRewards.find(r => !r.test(p) && !p.inventory?.includes(r.id));
  if (!reward) return null;
  if (reward.step <= peakStep(p)) return {reward, remaining:0, requirement:"再贏 1 場積分對戰就解鎖", value:0, max:1, owed:true};
  const {step, lp, promo} = p.rank;
  const gates = PROMOTION_STEPS.filter(s => s >= step && s < reward.step);
  // A won series places the player at 15 LP in the next tier.
  const remaining = (reward.step-step)*100-lp - 15 * gates.filter(s => s+1 < reward.step).length;
  const start = rankRewards.filter(r => r.step <= step).at(-1)!.step;
  const max = (reward.step-start)*100 - 15*gates.filter(s => s+1 < reward.step).length;
  const requirement = promo && reward.step === promo.targetStep
    ? `晉級賽再勝 ${2-promo.wins} 場`
    : `再 ${remaining} ${POINTS}` + (gates.length ? `＋通過 ${gates.length} 次晉級賽` : "");
  return {reward, remaining, requirement, value:max-remaining, max, owed:false};
}
