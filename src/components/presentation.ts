import type { Counts } from "../types";

export const spring = { type: "spring", stiffness: 330, damping: 29 } as const;

export function accuracyLabel(counts: Counts) {
  return counts.total ? `${Math.round(counts.wins / counts.total * 100)}%` : "—";
}

export function averageResponseLabel(totalMs: number, count: number) {
  return count ? `平均 ${(totalMs / count / 1000).toFixed(1)} 秒/題（目標 ≤20s）` : "開始作答後顯示平均秒數（目標 ≤20s）";
}

export function dateLabel(timestamp: number) {
  return new Intl.DateTimeFormat("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(timestamp);
}
