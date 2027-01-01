import { peakStep, roadStep } from "../engine/rankRewards";
import { dayNumber } from "../engine/activity";
import { giftSeedOf } from "../engine/gifts";
import { mergeBoss } from "../engine/boss";
import { mergeRivals } from "../engine/rivals";
import { mergeBrawl } from "../engine/brawl";
import { mergeKings } from "../engine/kings";
import { mergeLevels } from "../engine/skillLevel";
import { mergeExams } from "../engine/exam";
import { mergeRecords } from "../engine/records";
import { mergeRoute } from "../engine/route";
import { mergeGrowth } from "../engine/growth";
import { mergeShop } from "../engine/shop";
import { mergeLogs } from "../engine/playLog";
import type { Progress, Counts, Srs } from "../types";

const dateValue = (s: string) => (s ? dayNumber(s) : 0);
type Meta = { localUpdatedAt?: number; cloudUpdatedAt?: number };
const union = <T>(a: T[] = [], b: T[] = []) => [...new Set([...a, ...b])];
function combine<T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T) {
  return Object.fromEntries(
    union(Object.keys(a), Object.keys(b)).map((k) => [
      k,
      Object.hasOwn(a, k) && Object.hasOwn(b, k) ? pick(a[k], b[k]) : Object.hasOwn(a, k) ? a[k] : b[k],
    ]),
  ) as Record<string, T>;
}
const counts = (a: Counts, b: Counts) => ({
  wins: Math.max(a.wins, b.wins),
  total: Math.max(a.total, b.total),
});
function reviews(a?: Srs, b?: Srs) {
  if (!a || !b) return a ?? b;
  return b.reviews > a.reviews || (b.reviews === a.reviews && b.due > a.due) ? b : a;
}
function unique<T>(rows: T[], key: (r: T) => string) {
  return [...new Map(rows.map((r) => [key(r), r])).values()];
}
export function mergeSaves(local: Progress, cloud?: Progress | null, meta: Meta = {}): Progress {
  if (!cloud || !Object.keys(cloud).length) return structuredClone(local);
  const [a, b] = (meta.cloudUpdatedAt ?? 0) > (meta.localUpdatedAt ?? 0) ? [cloud, local] : [local, cloud];
  const p = structuredClone(a);
  const left = a.weekly, right = b.weekly;
  if (right && (!left || right.key > left.key)) p.weekly = structuredClone(right);
  else if (left && right && left.key === right.key) {
    const weekly = { ...(right.played < left.played ? right : left),
      claimed: union(left.claimed, right.claimed), chest: left.chest || right.chest };
    for (const key of ["wins", "played", "mastered", "steps", "matches", "recall", "campaigns"] as const)
      weekly[key] = Math.min(left[key] ?? 0, right[key] ?? 0);
    p.weekly = weekly;
  }
  if (a.roadStep !== undefined || b.roadStep !== undefined) p.roadStep = Math.max(roadStep(a), roadStep(b));
  p.peakStep = Math.max(peakStep(a), peakStep(b));
  for (const k of [
    "coins",
    "casualPlayed",
    "casualWins",
    "played",
    "wins",
    "best",
    "doubleSets", "articlesRead", "drillCorrect", "talkCorrect", "recallCorrect", "bestDuelStreak", "rankClimbs",
    "masteredWeakPoints", "weakSteps", "campaigns",
    "longestStreak",
    "timedCount",
    "totalResponseMs",
  ] as const)
    p[k] = Math.max(a[k] ?? 0, b[k] ?? 0);
  p.log = mergeLogs(a.log, b.log);
  p.growth = mergeGrowth(a, b);
  const shop = mergeShop(a.shop, b.shop);
  if (shop) p.shop = shop;
  Object.assign(p, mergeBoss(a, b));
  p.rivals = mergeRivals(a.rivals, b.rivals);
  if (dateValue(b.readingDay ?? "") > dateValue(a.readingDay ?? "")) p.readingDay = b.readingDay;
  const levels = mergeLevels(a, b);
  if (levels) p.levels = levels;
  const brawl = mergeBrawl(a.brawl, b.brawl);
  if (brawl) p.brawl = brawl;
  const kings = mergeKings(a.kings, b.kings);
  if (kings) p.kings = kings;
  // The device that finished a text last knows the level best.
  const reading = (b.reading?.at ?? -1) > (a.reading?.at ?? -1) ? b.reading : a.reading;
  if (reading) p.reading = reading;
  const records = mergeRecords(a.records, b.records);
  if (records) p.records = records;
  const route = mergeRoute(a.route, b.route);
  if (route) p.route = route;
  const exams = mergeExams(a.exams, b.exams);
  if (exams) p.exams = exams;
  if (dateValue(b.gains?.day ?? "") > dateValue(a.gains?.day ?? "")) p.gains = b.gains;
  else if (a.gains && a.gains.day === b.gains?.day) p.gains = { day: a.gains.day, ids: union(a.gains.ids, b.gains.ids) };
  p.giftSeed = Math.min(a.giftSeed ?? giftSeedOf(a.placements), b.giftSeed ?? giftSeedOf(b.placements));
  p.masteredIds = union(a.masteredIds, b.masteredIds);
  p.masteredWeakPoints = Math.max(p.masteredWeakPoints, p.masteredIds.length);
  p.duelStreak = a.duelStreak ?? 0;
  p.lastStudyId = a.lastStudyId ?? "";
  p.practiceTurns = Math.max(a.practiceTurns ?? 0, b.practiceTurns ?? 0);
  p.practicePaid = combine(a.practicePaid ?? {}, b.practicePaid ?? {}, Math.max);
  p.onboarded = a.onboarded || b.onboarded;
  if (
    dateValue(b.lastActiveDate) > dateValue(a.lastActiveDate) ||
    (b.lastActiveDate === a.lastActiveDate && b.currentStreak > a.currentStreak)
  ) {
    p.lastActiveDate = b.lastActiveDate;
    p.currentStreak = b.currentStreak;
    p.streakShield = b.streakShield;
  }
  if (dateValue(b.day) > dateValue(a.day)) {
    p.day = b.day;
    p.daily = b.daily;
    p.dailyStreak = b.dailyStreak;
  } else if (b.day === a.day) p.daily = Math.max(a.daily, b.daily);
  if (dateValue(b.firstWinDay) > dateValue(a.firstWinDay)) p.firstWinDay = b.firstWinDay;
  if (dateValue(b.lastPlayedDay) > dateValue(a.lastPlayedDay)) p.lastPlayedDay = b.lastPlayedDay;
  const x = a.quests,
    y = b.quests;
  if (dateValue(y.date) > dateValue(x.date)) p.quests = y;
  else if (y.date === x.date)
    p.quests = {
      date: x.date,
      reviews: Math.max(x.reviews, y.reviews),
      bestCombo: Math.max(x.bestCombo, y.bestCombo),
      duels: Math.max(x.duels ?? 0, y.duels ?? 0),
      ...(x.drills || y.drills ? { drills: Math.max(x.drills ?? 0, y.drills ?? 0) } : {}),
      claimed: union(x.claimed, y.claimed),
    };
  p.inventory = union(a.inventory, b.inventory);
  p.claimed = union(a.claimed, b.claimed);
  p.bookmarks = union(a.bookmarks, b.bookmarks);
  p.achievements = combine(a.achievements ?? {}, b.achievements ?? {}, Math.max);
  p.mistakes = combine(a.mistakes, b.mistakes, Math.max);
  p.skills = combine(a.skills, b.skills, counts) as Progress["skills"];
  p.grammarCats = combine(a.grammarCats, b.grammarCats, counts);
  p.items = combine(a.items, b.items, (u, v) => ({
    ...counts(u, v),
    run: v.total > u.total ? v.run : u.run,
    srs: reviews(u.srs, v.srs),
  }));
  p.weakPoints = combine(a.weakPoints, b.weakPoints, (u, v) =>
    v.due > u.due || (v.due === u.due && v.box > u.box) ? v : u,
  );
  const cards = new Map<string, Progress["customCards"][number]>();
  for (const c of [...b.customCards, ...a.customCards]) {
    const key = c.word.trim().toLowerCase();
    cards.set(key, { ...c, srs: reviews(c.srs, cards.get(key)?.srs) });
  }
  p.customCards = [...cards.values()];
  p.reports = unique([...b.reports, ...a.reports], (r) => JSON.stringify([r.id, r.timestamp, r.issue])).sort(
    (u, v) => u.timestamp - v.timestamp,
  );
  p.history = unique([...a.history, ...b.history], (r) => JSON.stringify([r.at, r.id, r.mode]))
    .sort((u, v) => v.at - u.at)
    .slice(0, 30);
  p.placements = unique([...a.placements, ...b.placements], (r) => String(r.date))
    .sort((u, v) => v.date - u.date)
    .slice(0, 20);
  const evidence = (s: Progress) => s.played + s.placements.reduce((n, r) => n + r.answers.length, 0);
  if (evidence(b) > evidence(a) || (evidence(b) === evidence(a) && b.mmr > a.mmr)) {
    p.mmr = b.mmr;
    p.rank = b.rank;
  }
  p.abilities = combine(a.abilities, b.abilities, (u, v) =>
    v.rating > u.rating ? v : u,
  ) as Progress["abilities"];
  const d = a.duelStats,
    e = b.duelStats;
  if (e)
    p.duelStats = d
      ? {
          ...(e.matches > d.matches ? e : d),
          bossWins: union(d.bossWins, e.bossWins),
          bestScore: Math.max(d.bestScore, e.bestScore),
        }
      : e;
  return structuredClone(p);
}
