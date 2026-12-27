import type { Progress, Weekly } from "../types";
import { predictedScore } from "./predictedScore";
import { weeklyPrize, WEEKLY_FALLBACK } from "./gifts";

// Project the local calendar date onto UTC so DST cannot shorten a week.
export function weekKey(at: number) {
  const local = new Date(at);
  const thursday = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
  thursday.setUTCDate(thursday.getUTCDate() + 3 - (thursday.getUTCDay() + 6) % 7);
  const year = thursday.getUTCFullYear();
  const week = 1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / 604800000);
  return year + "-W" + String(week).padStart(2, "0");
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

export function weeklyStatus(p: Progress, at = Date.now()) {
  const now = snapshot(p, at);
  const base = p.weekly && p.weekly.key >= now.key ? p.weekly : now;
  const active = base.key === now.key;
  const delta = (key: "wins" | "played" | "mastered" | "steps" | "matches" | "recall" | "campaigns") => Math.max(0, now[key] - base[key]);
  const goals = [
    { gold: 60, paths: [{ title: "本週累計答對", value: delta("wins"), goal: 50, unit: "題" },
      { title: "完成今日戰役", value: delta("campaigns"), goal: 5, unit: "天" }] },
    { gold: 80, paths: [{ title: "弱點複習答對", value: delta("steps"), goal: 5, unit: "次" }] },
    { gold: 60, paths: [{ title: "完成排位", value: delta("matches"), goal: 3, unit: "場" },
      { title: "語境拼字答對", value: delta("recall"), goal: 15, unit: "題" }] },
  ].map((task, id) => {
    const claimed = base.claimed.includes(id);
    const complete = claimed || task.paths.some(path => path.value >= path.goal);
    return { ...task, id, claimed, complete, ready: active && complete && !claimed };
  });
  const chestReady = active && !base.chest && goals.every(g => g.complete);
  return { goals, chestReady, chest: base.chest, key: base.key, active,
    ready: chestReady || goals.some(g => g.ready), days: 7 - (new Date(at).getDay() + 6) % 7,
    score: now.score - base.score, step: now.step - base.step, played: delta("played"), mastered: delta("mastered") };
}

export const chestGold = 150;
export function claimWeekly(p: Progress, key: string, id: number | "chest", at = Date.now()): Progress {
  const current = startWeek(p, at);
  const w = current.weekly!;
  if (w.key !== key) return current;
  const status = weeklyStatus(current, at);
  if (id === "chest") {
    if (!status.chestReady) return current;
    const prize = weeklyPrize(current, key);
    return { ...current, coins: (p.coins ?? 0) + chestGold + (prize ? 0 : WEEKLY_FALLBACK), weekly: { ...w, chest: true },
      ...(prize ? { inventory: [...(current.inventory ?? []), prize.id] } : {}) };
  }
  const goal = status.goals[id];
  if (!goal?.ready) return current;
  return { ...current, coins: (p.coins ?? 0) + goal.gold, weekly: { ...w, claimed: [...w.claimed, id] } };
}
