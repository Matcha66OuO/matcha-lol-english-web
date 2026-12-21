import { ITEMS, ITEM_BY_ID } from "../data/wordBank";
import type { Cefr, Challenge, Counts, ItemProgress, Mode, PlacementAnswer, PlacementRun, Progress, QuestionMode, Queue, Skill, Skills, Tier, VocabItem } from "../types";
import { newActivity } from "./activity";
import { changeLp, clamp, MMR_MAX, MMR_MIN, rankFromMmr, rankName, rankView } from "./rankSystem";

export const MODE_LABEL: Record<Mode, string> = {
  mixed: "綜合排位", enZh: "英翻中", zhEn: "中翻英", cloze: "情境填空", grammar: "文法搭配", revenge: "錯題復仇",
};
export const QUESTION_MODES: QuestionMode[] = ["enZh", "cloze", "grammar", "zhEn"];
export const DEFAULT_QUEUE: Queue = { difficulty: "auto", mode: "mixed", topic: "all" };
export const PLACEMENT_LENGTH = 10;

const ITEM_RATINGS: Record<Tier, Partial<Record<Cefr, number>>> = {
  1: { A2: 640 },
  2: { B1: 1090, B2: 1290 },
  3: { B2: 1560, C1: 1820 },
  4: { C1: 2220, C2: 2550 },
};

export function itemMmr(item: VocabItem) {
  return ITEM_RATINGS[item.tier][item.cefr] ?? MMR_MIN;
}

function elo(mmr: number, item: VocabItem, correct: boolean, factor: number) {
  const expected = 1 / (1 + Math.pow(10, (itemMmr(item) - mmr) / 460));
  return clamp(Math.round(mmr + factor * (Number(correct) - expected)), MMR_MIN, MMR_MAX);
}

function shuffled<T>(items: readonly T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function questionChoices(item: VocabItem, mode: QuestionMode) {
  if (mode === "grammar") return item.grammar ? [item.grammar.answer, ...item.grammar.distractors] : [];
  return mode === "enZh" ? [item.zh, ...item.distractorsZh] : [item.term, ...item.distractorsEn];
}

export function makeQuestion(item: VocabItem, mode: QuestionMode): Challenge {
  const choices = questionChoices(item, mode);
  return { id: item.id, mode, options: shuffled(choices), answer: choices[0] };
}

export function rankedQuestion(progress: Progress, queue: Queue, previous = progress.recent): Challenge | null {
  const { difficulty, mode, topic } = queue;
  const pool = ITEMS.filter((item) =>
    (difficulty === "auto" || item.tier === difficulty) && (topic === "all" || item.topic === topic) &&
    (mode !== "revenge" || item.id in progress.mistakes) && (mode !== "grammar" || Boolean(item.grammar)),
  );
  if (!pool.length) return null;
  const unseen = pool.filter((item) => !previous.includes(item.id));
  const others = pool.filter((item) => item.id !== previous[0]);
  const available = unseen.length ? unseen : others.length ? others : pool;
  const boost = progress.streak >= 3 ? 320 + Math.min(progress.streak - 3, 3) * 105 : 0;
  const mmr = clamp(Math.max(640, progress.mmr) + boost + progress.momentum * 100, MMR_MIN, MMR_MAX);
  const candidates = shuffled(available).sort((a, b) =>
    difficulty === "auto" && mode !== "revenge"
      ? Math.abs(itemMmr(a) - mmr) - Math.abs(itemMmr(b) - mmr)
      : mode === "revenge" ? progress.mistakes[a.id] - progress.mistakes[b.id] : 0,
  );
  const item = candidates[Math.floor(Math.random() * Math.min(4, candidates.length))];
  if (mode !== "mixed" && mode !== "revenge") return makeQuestion(item, mode);
  const modes = item.grammar ? QUESTION_MODES : QUESTION_MODES.filter((value) => value !== "grammar");
  return makeQuestion(item, shuffled(modes)[0]);
}

export function enqueue(progress: Progress, queue = progress.queue): Progress {
  const question = rankedQuestion(progress, queue);
  return {
    ...progress, queue,
    round: question ? { question, feedback: null } : null,
    recent: question ? [question.id, ...progress.recent.filter((id) => id !== question.id)].slice(0, 12) : progress.recent,
  };
}

function placementQuestion(probe: number, answers: PlacementAnswer[]): Challenge {
  const mode = QUESTION_MODES[answers.length % QUESTION_MODES.length];
  const available = shuffled(ITEMS.filter((item) =>
    (mode !== "grammar" || Boolean(item.grammar)) && !answers.some((answer) => answer.id === item.id),
  )).sort((a, b) => Math.abs(itemMmr(a) - probe) - Math.abs(itemMmr(b) - probe));
  return makeQuestion(available[0], mode);
}

export function startPlacement(): PlacementRun {
  return { probe: 1200, answers: [], question: placementQuestion(1200, []), picked: null };
}

export const SKILL_LABELS: Record<Skill, string> = {
  vocabulary: "字彙", grammar: "文法", workplace: "職場技術", context: "情境搭配",
};

export function emptySkills(): Skills {
  return {
    vocabulary: { wins: 0, total: 0 }, grammar: { wins: 0, total: 0 },
    workplace: { wins: 0, total: 0 }, context: { wins: 0, total: 0 },
  };
}

function countSkill(skills: Skills, answer: PlacementAnswer): Skills {
  const item = ITEM_BY_ID.get(answer.id);
  const keys: Skill[] = [];
  if (answer.mode === "enZh" || answer.mode === "zhEn") keys.push("vocabulary");
  if (answer.mode === "grammar") keys.push("grammar");
  if (item?.topic === "科技研發" || item?.topic === "商務旅遊") keys.push("workplace");
  if (answer.mode === "cloze" || (answer.mode === "grammar" && item?.topic === "文法片語")) keys.push("context");
  const next = { ...skills };
  for (const skill of keys) {
    next[skill] = { total: skills[skill].total + 1, wins: skills[skill].wins + Number(answer.correct) };
  }
  return next;
}

export function placementSkills(answers: PlacementAnswer[]) {
  return answers.reduce(countSkill, emptySkills());
}

function itemAfterAnswer(progress: Progress, question: Challenge, correct: boolean, at: number) {
  const id = question.id;
  const old = progress.items[id] ?? { wins: 0, total: 0, run: 0 };
  const item: ItemProgress = { ...old, wins: old.wins + Number(correct), total: old.total + 1, run: correct ? old.run + 1 : 0 };
  const mistakes = { ...progress.mistakes };
  if (!correct) {
    mistakes[id] = 0;
    if (item.srs) item.srs = { ...item.srs, due: at };
  } else if (id in mistakes) {
    if (mistakes[id] >= 1) delete mistakes[id];
    else mistakes[id] += 1;
  }
  const skills = countSkill(progress.skills, { id, mode: question.mode, correct });
  return { items: { ...progress.items, [id]: item }, mistakes, skills };
}

export function scoreRanked(progress: Progress, picked: number, at: number): Progress {
  const round = progress.round;
  if (!round || round.feedback || !round.question.options[picked]) return progress;
  const { question } = round;
  const item = ITEM_BY_ID.get(question.id)!;
  const correct = question.options[picked] === question.answer;
  const streak = correct ? progress.streak + 1 : 0;
  const bonus = streak >= 3 ? Math.min(streak, 8) : 0;
  const offset = (itemMmr(item) - progress.mmr) / 360;
  const delta = correct ? Math.round(clamp(18 + offset, 13, 25)) + bonus : -Math.round(clamp(10 - offset, 5, 16));
  const changed = changeLp(progress.rank, delta);
  const promotion = changed.rank.step > progress.rank.step ? rankName(rankView(changed.rank)) : "";

  return {
    ...progress, ...newActivity(progress, at), ...itemAfterAnswer(progress, question, correct, at),
    rank: changed.rank, mmr: elo(progress.mmr, item, correct, 70),
    streak, best: Math.max(progress.best, streak), momentum: correct ? 0 : Math.max(-4, progress.momentum - 1),
    wins: progress.wins + Number(correct), played: progress.played + 1,
    history: [{ id: item.id, mode: question.mode, revenge: progress.queue.mode === "revenge", correct, delta: changed.applied, at }, ...progress.history].slice(0, 30),
    round: { question, feedback: { picked, delta: changed.applied, bonusStreak: bonus ? streak : 0, protected: changed.protected, promotion } },
  };
}

export function scorePlacement(progress: Progress, picked: number, at: number): Progress {
  const active = progress.active;
  if (!active || active.picked !== null || !active.question.options[picked]) return progress;
  const item = ITEM_BY_ID.get(active.question.id)!;
  const correct = active.question.options[picked] === active.question.answer;
  const answers = [...active.answers, { id: item.id, mode: active.question.mode, correct }];
  const factors = [520, 480, 430, 380, 330, 285, 240, 195, 150, 110];
  const probe = elo(active.probe, item, correct, factors[active.answers.length]);
  return {
    ...progress, ...newActivity(progress, at), ...itemAfterAnswer(progress, active.question, correct, at),
    active: { ...active, picked, answers, probe },
  };
}

export function advancePlacement(progress: Progress, at: number): Progress {
  if (!progress.active || progress.active.picked === null) return progress;
  const { probe, answers } = progress.active;
  if (answers.length < PLACEMENT_LENGTH) return { ...progress, active: { probe, answers, picked: null, question: placementQuestion(probe, answers) } };
  const rank = rankFromMmr(probe);
  return enqueue({
    ...progress, mmr: probe, rank, momentum: 0, streak: 0, active: null,
    placements: [{ date: at, mmr: probe, rank, answers }, ...progress.placements].slice(0, 20),
  });
}

export function percentage(counts: Counts) {
  return counts.total ? Math.round(100 * counts.wins / counts.total) : 0;
}

export function aggregate(progress: Progress, include: (item: VocabItem) => boolean): Counts {
  return ITEMS.reduce((result: Counts, item) => {
    const stats = progress.items[item.id];
    if (!stats || !include(item)) return result;
    return { total: result.total + stats.total, wins: result.wins + stats.wins };
  }, { wins: 0, total: 0 });
}
