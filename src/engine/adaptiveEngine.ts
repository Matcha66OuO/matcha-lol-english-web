import { GRAMMAR_ITEMS, ITEM_BY_ID, WORDS, matchesTopic } from "../data/wordBank";
import { vocabChoices } from "../data/vocabChoices";
import type { Challenge, Counts, ItemProgress, Mode, PlacementAnswer, PlacementRun, Progress, QuestionMode, Queue, Skill, Skills, StudyItem, Tier } from "../types";
import { newActivity } from "./activity";
import { changeLp, clamp, MMR_MAX, MMR_MIN, rankFromMmr, rankName, rankView } from "./rankSystem";

export const MODE_LABEL: Record<Mode, string> = {
  mixed: "綜合排位", enZh: "英翻中", zhEn: "中翻英", cloze: "情境填空", grammar: "文法搭配", revenge: "錯題復仇",
};
export const QUESTION_MODES = ["enZh", "zhEn", "cloze", "grammar"] as const;
const MIXED_MODES = ["enZh", "grammar", "zhEn", "cloze", "grammar"] as const;
export const DEFAULT_QUEUE: Queue = { difficulty: "auto", mode: "mixed", topic: "all" };
export const PLACEMENT_LENGTH = 10;

// Ratings subdivide each rank band so the placement probe can move within a tier.
const TIER_RATINGS: Record<Tier, [min: number, max: number]> = {
  1: [450, 870], 2: [940, 1170], 3: [1210, 1460], 4: [1500, 1960],
  5: [2020, 2430], 6: [2490, 2780],
};
const itemRatings = new Map(Array.from(ITEM_BY_ID.values(), (item) => {
  let hash = 0;
  for (const char of item.id) hash = (Math.imul(37, hash) + char.codePointAt(0)!) >>> 0;
  let [min, max] = TIER_RATINGS[item.tier];
  if (item.tier === 3 && item.cefr === "B1") max = 1320;
  if (item.tier === 3 && item.cefr === "B2") min = 1330;
  return [item.id, Math.round(min + ((hash % 101) / 100) * (max - min))];
}));

export function itemMmr(item: StudyItem) {
  return itemRatings.get(item.id)!;
}

function elo(mmr: number, item: StudyItem, correct: boolean, factor: number) {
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

export function questionPrompt(item: StudyItem, mode: QuestionMode) {
  if ((mode === "grammar" || mode === "cloze") && item.part) return item.grammar!.prompt;
  if (mode === "grammar") return item.grammar?.prompt ?? "";
  if (mode === "cloze") return item.clozeEn ?? "";
  return mode === "zhEn" ? item.zh : item.term;
}

export function fixedQuestionChoices(item: StudyItem, mode: QuestionMode) {
  const grammar = mode === "grammar" || (mode === "cloze" && !!item.part);
  if (grammar) return item.grammar ? [item.grammar.answer, ...item.grammar.distractors] : [];
  if (!item.archived) return null;
  return mode === "enZh"
    ? [item.zh, ...item.distractorsZh!]
    : [item.term, ...item.distractorsEn!];
}

export function questionChoices(item: StudyItem, mode: QuestionMode) {
  return fixedQuestionChoices(item, mode) ?? vocabChoices(item, mode === "enZh" ? "enZh" : "zhEn");
}

export function makeQuestion(item: StudyItem, mode: QuestionMode): Challenge {
  const choices = questionChoices(item, mode);
  return { id: item.id, mode, options: shuffled(choices), answer: choices[0] };
}

function isSentence(mode: QuestionMode) {
  return mode === "grammar" || mode === "cloze";
}

function preferredPart(mode: QuestionMode) {
  return mode === "cloze" ? 6 : mode === "grammar" ? 5 : undefined;
}

function nearest(items: StudyItem[], distance: (item: StudyItem) => number) {
  let best: StudyItem | undefined;
  let lowest = Infinity;
  for (const item of items) {
    const score = distance(item) + 38 * Math.random();
    if (score < lowest) {
      best = item;
      lowest = score;
    }
  }
  return best;
}

function chooseRanked(pool: StudyItem[], mode: QuestionMode, queue: Queue, mmr: number, recent: string[]) {
  if (!pool.length) return null;
  const seen = new Set(recent);
  const fresh = pool.filter((item) => !seen.has(item.id));
  const others = fresh.length ? fresh : pool.filter((item) => item.id !== recent[0]);
  const part = preferredPart(mode);
  return nearest(others.length ? others : pool, (item) =>
    (queue.difficulty === "auto" ? Math.abs(itemMmr(item) - mmr) : 0) + (part && item.part !== part ? 190 : 0),
  ) ?? null;
}

export function rankedQuestion(progress: Progress, queue: Queue, previous = progress.recent): Challenge | null {
  const { difficulty, mode, topic } = queue;
  if (mode === "revenge") {
    const recent = new Set(previous);
    const eligible = Object.keys(progress.mistakes).map((id) => ITEM_BY_ID.get(id)!)
      .filter((item) => (difficulty === "auto" || item.tier === difficulty) && matchesTopic(item, topic));
    const item = nearest(eligible, (entry) =>
      (entry.id === previous[0] ? 200 : recent.has(entry.id) ? 85 : 0) + progress.mistakes[entry.id] * 40);
    if (!item) return null;
    const modes: readonly QuestionMode[] = item.part ? [item.part === 6 ? "cloze" : "grammar"]
      : item.archived ? QUESTION_MODES.filter((value) => !!questionPrompt(item, value))
        : ["enZh", "zhEn"];
    return makeQuestion(item, modes[Math.floor(Math.random() * modes.length)]);
  }

  const firstMode = mode === "mixed" ? MIXED_MODES[progress.mixedIndex] : mode;
  const modes = mode === "mixed" ? [firstMode, isSentence(firstMode) ? "enZh" : "grammar"] as const : [firstMode];
  const boost = progress.streak >= 3 ? 250 + Math.min(progress.streak - 3, 3) * 90 : 0;
  const mmr = clamp(Math.max(550, progress.mmr) + boost + progress.momentum * 85, MMR_MIN, MMR_MAX);
  for (const candidateMode of modes) {
    const pool = (isSentence(candidateMode) ? GRAMMAR_ITEMS : WORDS).filter((item) =>
      (difficulty === "auto" || item.tier === difficulty) && matchesTopic(item, topic),
    );
    const item = chooseRanked(pool, candidateMode, queue, mmr, previous);
    if (item) return makeQuestion(item, candidateMode);
  }
  return null;
}

export function enqueue(progress: Progress, queue = progress.queue): Progress {
  const question = rankedQuestion(progress, queue);
  return {
    ...progress, queue,
    round: question ? { question, feedback: null } : null,
    recent: question ? [question.id, ...progress.recent.filter((id) => id !== question.id)].slice(0, 12) : progress.recent,
  };
}

const START_PROBE = 1480;

function estimateAbility(answers: PlacementAnswer[]) {
  // Regularized likelihood on the MMR scale, with a 25% baseline for guessing.
  // The prior keeps an early answer from sending the probe straight to an endpoint.
  const outcomes = answers.map(({ id, correct }) => ({ rating: itemMmr(ITEM_BY_ID.get(id)!), correct }));
  let best = START_PROBE;
  let bestScore = -Infinity;
  for (let rating = MMR_MIN; rating <= MMR_MAX; rating += 10) {
    let score = -0.5 * ((rating - START_PROBE) / 800) ** 2;
    for (const outcome of outcomes) {
      const probability = 0.25 + 0.73 / (1 + Math.exp((outcome.rating - rating) / 185));
      score += Math.log(outcome.correct ? probability : 1 - probability);
    }
    if (score > bestScore) {
      best = rating;
      bestScore = score;
    }
  }
  return best;
}

function placementQuestion(probe: number, answers: PlacementAnswer[]): Challenge {
  const mode = MIXED_MODES[answers.length % MIXED_MODES.length];
  const seen = new Set(answers.map(({ id }) => id));
  const categoryCounts = new Map<string, number>();
  for (const { id } of answers) {
    const item = ITEM_BY_ID.get(id)!;
    if (item.part) categoryCounts.set(item.zh, (categoryCounts.get(item.zh) ?? 0) + 1);
  }
  const part = preferredPart(mode);
  const available = (part ? GRAMMAR_ITEMS : WORDS).filter((item) => !seen.has(item.id));
  const item = nearest(available, (entry) =>
    Math.abs(itemMmr(entry) - probe) + (part && entry.part !== part ? 90 : 0)
      + (entry.part ? (categoryCounts.get(entry.zh) ?? 0) * 85 : 0),
  )!;
  return makeQuestion(item, mode);
}

export function startPlacement(): PlacementRun {
  return { probe: START_PROBE, answers: [], question: placementQuestion(START_PROBE, []), picked: null };
}

export const SKILL_LABELS: Record<Skill, string> = {
  vocabulary: "字彙", grammar: "文法", workplace: "職場英語", context: "情境搭配",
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
  if (answer.mode === "grammar" || answer.mode === "cloze") keys.push("grammar");
  if (item && item.topic !== "日常溝通" && item.topic !== "文法搭配") keys.push("workplace");
  if (answer.mode === "cloze" || (answer.mode === "grammar" && item?.topic === "文法搭配")) keys.push("context");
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
    mixedIndex: progress.queue.mode === "mixed" ? (progress.mixedIndex + 1) % MIXED_MODES.length : progress.mixedIndex,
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
  const probe = estimateAbility(answers);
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

export function aggregate(progress: Progress, include: (item: StudyItem) => boolean): Counts {
  return Object.entries(progress.items).reduce((result: Counts, [id, stats]) => {
    const item = ITEM_BY_ID.get(id);
    if (!item || !include(item)) return result;
    return { total: result.total + stats.total, wins: result.wins + stats.wins };
  }, { wins: 0, total: 0 });
}
