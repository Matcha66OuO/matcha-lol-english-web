import type { Progress } from "../types";

export function localDay(timestamp: number) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function dailyCount(progress: Progress, at = Date.now()) {
  return progress.day === localDay(at) ? progress.daily : 0;
}

export function newActivity(progress: Progress, at: number) {
  return { day: localDay(at), daily: dailyCount(progress, at) + 1 };
}
