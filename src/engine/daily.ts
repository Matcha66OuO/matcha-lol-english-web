import { startWeek } from "./weekly";
import type { Progress, IssueReport } from "../types";
import { dailyCount, dayNumber, emptyQuests, localDay } from "./activity";

export const scores = [550, 700, 860, 990];
export const issues = ["答案有誤", "解析不清楚", "音檔或文字異常", "難度標示不準"];
export const bonus = 70;

export function checkIn(p: Progress, at = Date.now()): Progress {
  p = startWeek(p, at);
  const today = localDay(at);
  const gap = p.lastActiveDate ? dayNumber(today) - dayNumber(p.lastActiveDate) : Infinity;
  // Keep the latest check-in as a high-water mark across clock rollbacks.
  if (gap <= 0) return p;
  const protectedDay = gap === 2 && p.streakShield;
  const currentStreak = gap === 1 || protectedDay ? p.currentStreak + 1 : 1;
  const milestone = currentStreak % 7 === 0;
  return { ...p, currentStreak, longestStreak: Math.max(p.longestStreak, currentStreak),
    lastActiveDate: today, streakShield: milestone || (p.streakShield && !protectedDay),
    coins: (p.coins ?? 0) + (milestone ? bonus : 0),
    quests: p.quests.date === today ? p.quests : emptyQuests(today) };
}

export function dailyQuests(p: Progress, at = Date.now()) {
  const today = localDay(at);
  const seed = dayNumber(today);
  const q = p.quests.date === today ? p.quests : emptyQuests(today);
  return [
    { title: "完成每日目標", value: dailyCount(p, at), goal: p.goal, gold: 15 },
    { title: "對戰連對", value: q.bestCombo, goal: 3, gold: 20 },
    { title: "複習單字卡或弱點", value: q.reviews, goal: 3 + seed % 3, gold: 15 },
  ].map((task, id) => ({ ...task, id, claimed: q.claimed.includes(id),
    ready: today === p.lastActiveDate && task.value >= task.goal && !q.claimed.includes(id) }));
}

export function claimDaily(p: Progress, date: string, at = Date.now()) {
  const current = checkIn(p, at);
  if (date !== localDay(at)) return current;
  const ready = dailyQuests(current, at).filter(task => task.ready);
  if (!ready.length) return current;
  return { ...current, coins: (current.coins ?? 0) + ready.reduce((sum, task) => sum + task.gold, 0),
    quests: { ...current.quests, claimed: [...current.quests.claimed, ...ready.map(task => task.id)] } };
}

export function addReport(p: Progress, report: IssueReport): Progress {
  return { ...p, reports: [...p.reports, report] };
}
export const exportReports = (p: Progress) => JSON.stringify(p.reports, null, 2);
