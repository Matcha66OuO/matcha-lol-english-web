import { scoreRange } from "./predictedScore";
import { growthOf, levelAt } from "./growth";
import { rankName, rankView } from "./rankSystem";
import { levelsOf } from "./skillLevel";
import type { Progress } from "../types";

export const FEEL = ["太簡單", "剛剛好", "太難"] as const;
export type TesterAnswers = { feel: string; realScore: number | null; note: string };

// Everything needed to recalibrate item difficulty and check the predicted
// score against a real one. Sent only when the tester taps the button.
export function testerReport(p: Progress, answers: TesterAnswers, at = Date.now()) {
  const { low, high, needed } = scoreRange(p);
  return {
    kind: "matcha-tester-report", version: 2, at,
    name: p.playerName, ...answers,
    predicted: needed ? null : [low, high],
    rank: rankName(rankView(p.rank)),
    abilities: Object.fromEntries(Object.entries(p.abilities).map(([key, value]) => [key, value.rating])),
    // [estimate, how unsure, answers] per skill.
    levels: Object.fromEntries(Object.entries({ ...p.levels, ...levelsOf(p) }).map(([key, value]) => [key, [Math.round(value.rating), Math.round(value.spread), value.answers]])),
    placement: p.placements[0]?.answers.map(a => [a.id, a.mode, Number(a.correct)]) ?? [],
    played: p.played, casual: p.casualPlayed, matches: p.duelStats?.matches ?? 0, wins: p.duelStats?.wins ?? 0,
    streak: p.currentStreak, longest: p.longestStreak, mastered: p.masteredWeakPoints, coins: p.coins ?? 0,
    level: levelAt(growthOf(p).xp).level, xp: growthOf(p).xp,
    brawl: { rounds: p.brawl?.rounds ?? 0, best: p.brawl?.best ?? 0, combo: p.brawl?.combo ?? 0 },
    exams: p.exams ?? [],
    // Answers per day and [time, correct, questions, result] per match.
    log: p.log,
    // [correct, attempts] per question.
    items: Object.fromEntries(Object.entries(p.items).filter(([, i]) => i.total).map(([id, i]) => [id, [i.wins, i.total]])),
    reports: p.reports.map(({ id, issue, note }) => ({ id, issue, note })),
  };
}
