import type { Progress, Weekly } from "../types";
import { predictedScore } from "./predictedScore";

// Project the local calendar date onto UTC so DST cannot shorten a week.
export function weekKey(at: number) {
  const local = new Date(at);
  const thursday = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 3 - (thursday.getUTCDay() + 6) % 7);
  const year = thursday.getUTCFullYear();
  const week = 1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / 604800000);
  return year + "-W" + String(week).padStart(2, "0");
}

// Weeks since 1970 for a key, so 2026-W53 and 2027-W01 are next to each other.
export function weekIndex(key: string) {
  const [year, week] = key.split("-W").map(Number), start = Date.UTC(year, 0, 4) / 86400000;
  return Math.floor((start + 3) / 7) + week;
}

export function snapshot(p: Progress, at: number): Weekly {
  // Older ranked-only baselines are valid because casual totals start at zero.
  return { key: weekKey(at), wins: p.wins + (p.casualWins ?? 0), played: p.played + (p.casualPlayed ?? 0),
    mastered: p.masteredWeakPoints, steps: p.weakSteps,
    matches: p.duelStats?.matches ?? 0, recall: p.recallCorrect, campaigns: p.campaigns ?? 0,
    score: predictedScore(p.abilities).total, step: p.rank.step, claimed: [], chest: false };
}

export function startWeek(p: Progress, at = Date.now()): Progress {
  return p.weekly && p.weekly.key >= weekKey(at) ? p : { ...p, weekly: snapshot(p, at) };
}

// How the week has gone so far. What the week pays is in boss.ts.
export function weekReview(p: Progress, at = Date.now()) {
  const now = snapshot(p, at);
  const base = p.weekly && p.weekly.key >= now.key ? p.weekly : now;
  const delta = (key: "played" | "mastered") => Math.max(0, now[key] - base[key]);
  return { active: base.key === now.key, days: 7 - (new Date(at).getDay() + 6) % 7,
    score: now.score - base.score, step: now.step - base.step, played: delta("played"), mastered: delta("mastered") };
}
