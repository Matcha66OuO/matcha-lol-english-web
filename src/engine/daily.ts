import { startBoss } from "./boss";
import { startWeek } from "./weekly";
import type { Progress, IssueReport } from "../types";
import { dailyCount, dayNumber, emptyQuests, latestDay, localDay } from "./activity";

export const scores = [550, 700, 860, 990];
export const issues = ["答案有誤", "解析不清楚", "音檔或文字異常", "難度標示不準"];
export const bonus = 70;

// The shortest round. Fewer answers than this do not make a study day.
export const STREAK_ANSWERS = 5;

// Opening the app only rolls the calendar over: new quests, a new week and its boss.
export function openDay(p: Progress, at = Date.now()): Progress {
  p = startBoss(startWeek(p, at), at);
  const today = localDay(at);
  return dayNumber(today) < latestDay(p) || p.quests.date === today ? p : { ...p, quests: emptyQuests(today) };
}

const daysSince = (p: Progress, at: number) =>
  p.lastActiveDate ? dayNumber(localDay(at)) - dayNumber(p.lastActiveDate) : Infinity;

export function streakStatus(p: Progress, at = Date.now()) {
  const gap = daysSince(p, at);
  const done = gap <= 0;
  // The shield is spent when today's round is finished, not on opening.
  const shielded = gap === 2 && p.streakShield;
  return { days: gap <= 1 || shielded ? p.currentStreak : 0, done, shielded,
    left: done ? 0 : Math.max(0, STREAK_ANSWERS - dailyCount(p, at)) };
}

// lastActiveDate is the last credited study day. Saves from before V2.13
// credited it on opening; those days stay counted.
export function creditStreak(p: Progress, at = Date.now()): Progress {
  const { days, done, shielded, left } = streakStatus(p, at);
  if (done || left) return p;
  const currentStreak = days + 1;
  const milestone = currentStreak % 7 === 0;
  return { ...p, currentStreak, longestStreak: Math.max(p.longestStreak, currentStreak),
    lastActiveDate: localDay(at), streakShield: milestone || (p.streakShield && !shielded),
    coins: (p.coins ?? 0) + (milestone ? bonus : 0) };
}

export function dailyQuests(p: Progress, at = Date.now()) {
  const today = localDay(at);
  const seed = dayNumber(today);
  const q = p.quests.date === today ? p.quests : emptyQuests(today);
  // A different mode each day, so none of them is forgotten.
  const pick = [
    { title: "自由練習答對", value: q.drills ?? 0, goal: 5, gold: 15 },
    { title: "單字亂鬥答對", value: p.brawl?.day === today ? p.brawl.today : 0, goal: 15, gold: 15 },
    { title: "閱讀模式讀完一篇", value: Number(p.readingDay === today), goal: 1, gold: 15 },
  ][seed % 3];
  return [
    { title: "完成每日目標", value: dailyCount(p, at), goal: p.goal, gold: 15 },
    { title: "對戰連對", value: q.bestCombo, goal: 3, gold: 20 },
    pick,
  ].map((task, id) => ({ ...task, id, claimed: q.claimed.includes(id),
    ready: today === p.quests.date && dayNumber(today) >= latestDay(p) && task.value >= task.goal && !q.claimed.includes(id) }));
}

export function claimDaily(p: Progress, date: string, at = Date.now()) {
  const current = openDay(p, at);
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
