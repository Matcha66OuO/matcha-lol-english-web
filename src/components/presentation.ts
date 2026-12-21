import type { Counts } from "../types";

export const spring = { type: "spring", stiffness: 330, damping: 29 } as const;

export function accuracyLabel(counts: Counts) {
  return counts.total ? `${Math.round(counts.wins / counts.total * 100)}%` : "—";
}

export function dateLabel(timestamp: number) {
  return new Intl.DateTimeFormat("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(timestamp);
}
