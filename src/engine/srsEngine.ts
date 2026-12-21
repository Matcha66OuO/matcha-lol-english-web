import { ITEMS, savedLegacyItems } from "../data/wordBank";
import type { Difficulty, Progress, Rating, Srs } from "../types";
import { newActivity } from "./activity";
import { rankView } from "./rankSystem";

const DAY_MS = 86_400_000;

export function reviewSchedule(old: Srs | undefined, quality: Rating, now: number): Srs {
  const ease = old?.ease ?? 2.5;
  const reps = old?.reps ?? 0;
  const difference = 5 - quality;
  const nextEase = Math.max(1.3, Math.min(4, ease + 0.1 - difference * (0.08 + difference * 0.02)));
  const normal = reps === 0 ? 1 : reps === 1 ? 6 : Math.max((old?.interval ?? 0) + 1, Math.round((old?.interval ?? 1) * ease));
  const days = quality === 1 ? 0 : quality === 3 ? 1 : quality === 4 ? normal : Math.max(normal + 1, Math.round(normal * 1.35));
  const interval = Math.min(days, 3650);
  return {
    due: now + interval * DAY_MS, ease: nextEase, interval,
    reps: quality < 3 ? 0 : reps + 1, reviews: (old?.reviews ?? 0) + 1,
  };
}

export function reviewCard(progress: Progress, id: string, quality: Rating, now: number): Progress {
  const item = progress.items[id] ?? { wins: 0, total: 0, run: 0 };
  return {
    ...progress, ...newActivity(progress, now),
    items: { ...progress.items, [id]: { ...item, srs: reviewSchedule(item.srs, quality, now) } },
  };
}

export function masteryOf(progress: Progress, id: string) {
  const item = progress.items[id];
  if (id in progress.mistakes) return "易錯";
  if (!item) return "未學";
  return item.run >= 3 || (item.srs?.reps ?? 0) >= 3 ? "已精通" : "學習中";
}

export function getDeck(progress: Progress, filter: Difficulty, now: number) {
  const group = rankView(progress.rank).group;
  const eligible = [...ITEMS, ...savedLegacyItems(progress)].filter((item) => filter === "auto" || item.tier === filter);
  const due = eligible.filter((item) => (progress.items[item.id]?.srs?.due ?? Infinity) <= now)
    .sort((a, b) => (progress.items[a.id]?.srs?.due ?? 0) - (progress.items[b.id]?.srs?.due ?? 0));
  const fresh = eligible.filter((item) => !progress.items[item.id]?.srs);
  const mistakes = fresh.filter((item) => item.id in progress.mistakes);
  const newCards = fresh.filter((item) => !item.archived && !(item.id in progress.mistakes) && (filter !== "auto" || item.tier === group));
  return [...due, ...mistakes, ...newCards];
}
