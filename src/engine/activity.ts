import { startWeek } from "./weekly";
import type { Progress } from "../types";

export function localDay(timestamp: number) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export const emptyQuests = (date: string): Progress["quests"] =>
  ({ date, bestCombo: 0, reviews: 0, claimed: [] });

// Compare calendar dates, independent of DST and the time of check-in.
export function dayNumber(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date) / 86400000;
}

// Latest calendar day this save has seen. Clock rollbacks never reopen it.
export function latestDay(progress: Progress) {
  return Math.max(...[progress.lastActiveDate, progress.quests.date].map(day => day ? dayNumber(day) : 0));
}

export function dailyCount(progress: Progress, at = Date.now()) {
  return progress.day === localDay(at) ? progress.daily : 0;
}

export function newActivity(progress: Progress, at: number, review = false, combo = 0) {
  const weekly = startWeek(progress, at).weekly;
  const day = localDay(at);
  const yesterday = new Date(at);
  yesterday.setDate(yesterday.getDate() - 1);
  const dailyStreak = progress.lastPlayedDay === day ? progress.dailyStreak
    : progress.lastPlayedDay === localDay(yesterday.getTime()) ? progress.dailyStreak + 1 : 1;
  if (dayNumber(day) < latestDay(progress)) {
    return { weekly, quests: progress.quests, day: progress.day, daily: progress.daily, dailyStreak: progress.dailyStreak, lastPlayedDay: progress.lastPlayedDay };
  }
  const previous = progress.quests;
  const base = previous.date === day ? previous : emptyQuests(day);
  const quests = {
    ...base, reviews: base.reviews + Number(review), bestCombo: Math.max(base.bestCombo, combo),
  };
  return { weekly, quests, day, daily: dailyCount(progress, at) + 1, dailyStreak, lastPlayedDay: day };
}

export function comboCount(answers: readonly { correct: boolean }[]) {
  return answers.reduce((count, answer) => answer.correct ? count + 1 : 0, 0);
}
