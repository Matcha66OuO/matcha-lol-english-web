import type { Progress } from "../types";

export function localDay(timestamp: number) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function dailyCount(progress: Progress, at = Date.now()) {
  return progress.day === localDay(at) ? progress.daily : 0;
}

export function newActivity(progress: Progress, at: number) {
  const day = localDay(at);
  const yesterday = new Date(at);
  yesterday.setDate(yesterday.getDate() - 1);
  const dailyStreak = progress.lastPlayedDay === day ? progress.dailyStreak
    : progress.lastPlayedDay === localDay(yesterday.getTime()) ? progress.dailyStreak + 1 : 1;
  return { day, daily: dailyCount(progress, at) + 1, dailyStreak, lastPlayedDay: day };
}
