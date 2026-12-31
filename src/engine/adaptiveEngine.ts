import { advanceRoad, peakStep, roadStep } from "./rankRewards";
import { GRAMMAR_CATEGORIES, GRAMMAR_ITEMS, ITEM_BY_ID, LISTENING34_ITEMS, PARAPHRASE_ITEMS, PART2_ITEMS, PASSAGE_ITEMS, PHRASE_ITEMS, READING7_ITEMS, READS_ITEMS, WORDS, WORD_SKILL_ITEMS, isStarter, matchesTopic } from "../data/wordBank";
import { senses, sensesOverlap, vocabChoices } from "../data/vocabChoices";
import { entersVillage, lessonPending, pickLesson, pickPhrase, pickRecall, taughtView, villageMatch, villageSlot, VILLAGE_START } from "./village";
import { canBeHeard, CLEAR_WORDS, currentTheme, hasClearPicture, payStars, pictureOf, THEMES } from "./route";
import { reviewWeakPoint } from "./srsEngine";
import type { Ability, Challenge, Counts, Difficulty, ItemProgress, MatchAnswer, Mode, PlacementAnswer, PlacementRun, Progress, QuestionMode, Queue, RankedRound, Skill, Skills, StudyItem, Tier } from "../types";
import { localDay, comboCount, newActivity, questsOpen } from "./activity";
import { logMatch, logPlacement } from "./playLog";
import { learningRewards, COLLECTIBLES, duelMockMode, duelReward, duelScores, opponentFor } from "./duel";
import { predictedScore } from "./predictedScore";
import { answered, placed } from "./skillLevel";
import { CATCH_UP, changeLp, clamp, MASTER_STEP, MAX_RANK_STEP, MAX_WIN_LP, MMR_MAX, MMR_MIN, playPromotion, RANKS, rankFromMmr, rankName, rankOfRating, rankView, tierOfRating } from "./rankSystem";

export const MODE_LABEL: Record<Mode, string> = {
  mixed: "綜合排位", enZh: "英翻中", zhEn: "中翻英", cloze: "情境填空", grammar: "文法搭配",
  part2: "聽力 Part 2", part34: "情境聽力 Part 3/4", reading7: "短文閱讀 Part 7", paraphrase: "同義替換", wordSkill: "單字文法專練", revenge: "錯題復仇",
};
// Ten questions, vocabulary first: short items open the run, listening and
// reading wait until the probe has found the player's level. The first
// matches after placement keep correcting the estimate (see SETTLING).
export const PLACEMENT_MODES = [
  "enZh", "grammar", "enZh", "part2", "paraphrase",
  "reading7", "wordSkill", "part34", "reading7", "cloze",
] as const;
export const QUESTION_MODES = ["enZh", "zhEn", "cloze", "grammar", "paraphrase", "part2", "part34", "reading7", "wordSkill"] as const;
// Three slots per skill except reading, where two starts also serve ordered companions.
export const MIXED_MODES = ["enZh", "grammar", "part34", "reading7", "paraphrase",
  "zhEn", "wordSkill", "part2", "reading7", "paraphrase", "enZh", "cloze", "part34", "paraphrase"] as const;
// Below master a match is for quick answers, so other short questions take the
// two reading turns (V2.27). Same length as MIXED_MODES: both share mixedIndex.
export const SHORT_MODES: readonly QuestionMode[] = MIXED_MODES.map((mode, index) => mode !== "reading7" ? mode : index < 7 ? "enZh" : "grammar");
// Reading texts wait for master, and for a player who has not passed on one in
// this match. The reading mode (engine/reading.ts) has them at every level.
export const articlesOpen = (p: Progress) => p.rank.step >= MASTER_STEP && !p.matchRun.shortOnly;
// One or two sentences. Longer Part 6 texts are read like an article.
const SHORT_WORDS = 30;
const wordy = (item: StudyItem) => item.part === 6 && item.grammar!.prompt.split(/\s+/).length > SHORT_WORDS;
// 990 mock blueprint: one fixed slot per match position, so every 7-question
// mock contains Part 2 and Part 3/4 listening, Part 7 reading, grammar
// (Part 5 + Part 6 cloze), vocabulary and a word-skill drill. The slot is
// derived from what this match has already answered, never from mixedIndex,
// so the starting point of the general mixed rotation cannot produce a
// listening-free mock. General (non-mock) mixed keeps using MIXED_MODES.
export const MOCK_BLUEPRINT = ["part2", "grammar", "enZh", "part34", "reading7", "wordSkill", "cloze"] as const;

export function mockBlueprintMode(progress: Progress): QuestionMode {
  const answered = new Set(progress.matchRun.answers.map((answer) =>
    // Either vocabulary direction satisfies the vocabulary slot.
    answer.mode === "zhEn" ? "enZh" : answer.mode));
  // Earliest unfilled slot first: a fresh match walks the blueprint in order,
  // and switching the mock on mid-match fills the missing sections (listening
  // and reading first) with whatever slots remain instead of repeating a
  // section the match already covered.
  if (progress.muted) {
    const silentModes = MOCK_BLUEPRINT.filter(mode => mode !== "part2" && mode !== "part34");
    return silentModes.find(mode => !answered.has(mode))
      ?? silentModes[progress.matchRun.answers.length % silentModes.length];
  }
  return MOCK_BLUEPRINT.find((mode) => !answered.has(mode))
    ?? MOCK_BLUEPRINT[Math.min(progress.matchRun.answers.length, MATCH_LENGTH - 1)];
}
export const DEFAULT_QUEUE: Queue = { difficulty: "auto", mode: "mixed", topic: "all" };
export const PLACEMENT_LENGTH = PLACEMENT_MODES.length;
// Runs recorded before V2.15 had 15 questions.
export const MAX_PLACEMENT_LENGTH = 15;
export const MATCH_LENGTH = 7;
export function matchLength(p: Progress) {
  return p.matchRun.length ?? MATCH_LENGTH;
}

// A passage set's verdict stays hidden from the moment a non-final
// question is answered until the final companion is answered -- including
// while the companion itself is being answered. Masking only the Q1
// feedback screen leaked the result through the duel score, LP and streak
// as soon as the player pressed "next" into Q2. The predecessor check via
// `recent` distinguishes a companion served as part of its set from a
// cold Q2 mistake drilled on its own in revenge, whose Q1 verdict was
// already revealed when the set originally finished.
export function setVerdictPending(progress: Progress): boolean {
  const round = progress.round;
  const item = round ? ITEM_BY_ID.get(round.question.id) : undefined;
  const passage = item?.passage;
  if (!round || !passage || (passage.questionCount ?? 1) <= 1) return false;
  const index = passage.questionIndex ?? 1;
  if (round.feedback) return index < (passage.questionCount ?? 1);
  if (index <= 1) return false;
  // The match record is the primary evidence the predecessor was just
  // answered in this match; `recent` covers a companion carried over a
  // match boundary. Either one alone can be missing in an imported or
  // legacy save, and relying on `recent` only unmasked the score/LP/
  // streak while the companion was still being answered.
  const predecessorId = progress.matchRun.answers.at(-1)?.id ?? progress.recent[1];
  const predecessor = predecessorId ? ITEM_BY_ID.get(predecessorId) : undefined;
  const recentPredecessor = progress.recent[1] ? ITEM_BY_ID.get(progress.recent[1]) : undefined;
  return !!passage.groupId && [predecessor, recentPredecessor].some((entry) =>
    entry?.passage?.groupId === passage.groupId
    && (entry?.passage?.questionIndex ?? 1) === index - 1);
}
// Response times are recorded up to a minute, or up to the question's own
// limit when that is longer: exam-length sets allow about two.
const MAX_RESPONSE_MS = 60_000;
// Ceiling a saved time may have, above every limit in the bank.
export const MAX_SAVED_RESPONSE_MS = 180_000;

// Ratings subdivide each rank band so the placement probe can move within
// a tier. The position inside the band comes from content difficulty
// (text length, option similarity, category/skill/trap complexity), ranked
// as a percentile among same-tier items -- never from an ID hash, which
// scattered identical-difficulty items across the whole band at random.
const TIER_RATINGS: Record<Tier, [min: number, max: number]> = {
  1: [450, 870], 2: [940, 1170], 3: [1210, 1460], 4: [1500, 1960],
  5: [2020, 2430], 6: [2490, 2780],
};
// Exam-length sets are written at real test level, where someone scoring 860
// answers about nine in ten correctly. They are long, not trick questions, so
// they sit near the level that unlocks them instead of a band above it.
const LONG_RATINGS: Partial<Record<Tier, [min: number, max: number]>> = { 5: [1760, 2020], 6: [2060, 2400] };
// Medium texts sit between a notice and an exam-length page (V2.18).
const MEDIUM_RATINGS: Partial<Record<Tier, [min: number, max: number]>> = { 4: [1400, 1760], 5: [1780, 1980] };
// Starter questions sit below the bank. They are rated only among themselves,
// so adding them moved no existing question.
const STARTER_RATINGS: Record<string, [min: number, max: number]> = {
  word: [150, 400], phrase: [190, 380], sentence: [260, 430],
};
const EASIEST = 150;
// See itemRank: a question belongs to the rank that starts this far above it.
export const RANK_FIT = 100;
// Between the two (V2.29): reaching from the last starters into the first tier.
const BRIDGE_RATINGS: Record<string, [min: number, max: number]> = { sentence: [390, 580] };
const BRIDGE_RATING: [min: number, max: number] = [410, 680];
function contentDifficulty(item: StudyItem) {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const similarity = (answer: string, options: readonly string[]) => {
    const answerWords = new Set(answer.toLowerCase().match(/[a-z]+/g) ?? []);
    return Math.max(0, ...options.map((option) => {
      const optionWords = new Set(option.toLowerCase().match(/[a-z]+/g) ?? []);
      const shared = [...answerWords].filter((word) => optionWords.has(word)).length;
      return shared / Math.max(1, new Set([...answerWords, ...optionWords]).size);
    }));
  };
  if (item.passage) {
    const skillWeight = { "推論": 18, "下一步": 12, "目的": 8, "主旨": 6, "細節": 0 }[item.passage.skill] ?? 6;
    return words(item.passage.passage ?? "") * 1.6 + words(item.passage.question) * 2
      + similarity(item.passage.answer, item.passage.distractors) * 45 + skillWeight
      + ((item.passage.questionIndex ?? 1) - 1) * 6;
  }
  if (item.part2) {
    const trapWeight = { "間接回答": 22, "否定問句": 16, "附加問句": 14, "提議與請求": 10, "疑問詞陷阱": 10, "同音／近音干擾": 8, "重複用字干擾": 8, "陳述句回應": 6 }[item.part2.trap] ?? 8;
    return words(item.part2.question) * 3 + words(item.part2.answer) * 2
      + similarity(item.part2.answer, item.part2.distractors) * 40 + trapWeight;
  }
  const exercise = item.grammar ?? item.paraphrase ?? item.wordSkill;
  if (exercise) {
    const categoryWeight = item.grammar
      ? { "假設與倒裝": 20, "分詞構句": 16, "關係子句": 14, "Part 6 句子插入": 14, "動名詞不定詞": 10, "商務搭配與易混字": 10, "連接詞介系詞": 8, "時態語態": 8 }[item.zh] ?? 5
      : item.wordSkill ? 8 : 6;
    return words(exercise.prompt) * 1.4 + exercise.answer.length * 0.7
      + similarity(exercise.answer, exercise.distractors) * 45 + categoryWeight
      + (item.part === 6 ? 14 : 0);
  }
  // Vocabulary: how often a learner meets the word decides most of it. Word
  // length alone ranked oxygen and fossil below organizational. More senses
  // and specialised topics add a little.
  return (70 - (item.frequency ?? 34)) * 3 + words(item.term) * 4
    + (item.zh.match(/、/g)?.length ?? 0) * 3
    + (item.topic === "財務金融" || item.topic === "商務合約" ? 4 : 0);
}
const itemRatings = (() => {
  const ratings = new Map<string, number>();
  const groups = new Map<string, StudyItem[]>();
  for (const item of ITEM_BY_ID.values()) {
    // Tier 3 is the B1/B2 bridge: B1 items occupy its lower half and B2
    // items its upper half, so the probe crosses the CEFR boundary in
    // content order instead of interleaving the two populations.
    // Rank items only against their own format. The raw scores are not on
    // one scale: passage length alone put every listening and reading item
    // above same-level words, so the same skill earned a higher rating there.
    // Until V2.18 a missing pair of brackets dropped "-long", so exam-length
    // sets were ranked among the short texts and rated a whole band too hard.
    const length = item.passage?.long ? "-long" : item.passage?.medium ? "-medium" : "";
    const format = item.passage ? item.passage.kind + length
      : item.phrase ?? (item.part2 ? "part2" : item.part ? `part${item.part}`
        : item.wordSkill ? "wordSkill" : item.paraphrase ? "paraphrase" : "word");
    const key = item.rank ? `${item.rank}:${format}` : item.bridge ? `1:bridge:${format}` : `${item.tier}:${item.tier === 3 || isStarter(item) ? item.cefr : ""}:${format}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  for (const [key, group] of groups) {
    const tier = Number(key[0]) as Tier;
    const own = RANKS.findIndex(({ id }) => key.startsWith(`${id}:`));
    let [min, max] = own >= 0 ? [Math.max(EASIEST, RANKS[own].mmr - RANK_FIT), (RANKS[own + 1]?.mmr ?? MMR_MAX) - RANK_FIT - 1]
      : key.endsWith("-long") ? LONG_RATINGS[tier]! : key.endsWith("-medium") ? MEDIUM_RATINGS[tier]!
      : key.startsWith("1:A1:") ? STARTER_RATINGS[key.slice(5)] ?? [250, 430]
      : key.startsWith("1:bridge:") ? BRIDGE_RATINGS[key.slice(9)] ?? BRIDGE_RATING : TIER_RATINGS[tier];
    if (key.startsWith("3:B1")) max = 1320;
    if (key.startsWith("3:B2")) min = 1330;
    const ranked = [...group].sort((a, b) =>
      contentDifficulty(a) - contentDifficulty(b) || a.term.localeCompare(b.term));
    ranked.forEach((item, index) => {
      const percentile = ranked.length < 2 ? 0.5 : index / (ranked.length - 1);
      ratings.set(item.id, Math.round(min + percentile * (max - min)));
    });
  }
  return ratings;
})();

export function itemMmr(item: StudyItem) {
  return itemRatings.get(item.id)!;
}

// Questions are served a little below the player (see cushion), so the rank a
// question belongs to is the one whose players get about seven in ten of its
// kind right, not the one where it is a coin toss.
/** The rank, and with it the TOEIC range, this question is for. Every question has exactly one. */
export const itemRank = (item: StudyItem) => rankOfRating(itemMmr(item) + RANK_FIT);
// Ranked matches ask for the rank on screen (V2.31), however strong one skill
// looks: whoever is above it answers fast and climbs. Before this the skill
// alone decided, and good vocabulary put legend words in front of an alley cat.
export type RankRange = { low: number; own: number; high: number };
/** The ratings a ranked match may serve: the player's own rank, and what a weak skill or a losing run may fall back to. */
export function rankRange(p: Progress, form = 0): RankRange {
  const index = RANKS.indexOf(rankView(p.rank).info);
  const start = (at: number) => at <= 0 ? 0 : RANKS[at].mmr - RANK_FIT;
  return { low: start(index - (form <= -3 ? 3 : 2)), own: start(index), high: index + 1 < RANKS.length ? start(index + 1) - 1 : MMR_MAX };
}
/** Whether a question belongs to a chosen difficulty. */
export function fitsDifficulty(item: StudyItem, difficulty: Difficulty) {
  return difficulty === "auto" || (typeof difficulty === "number" ? item.tier === difficulty : itemRank(item).id === difficulty);
}

export const abilityLabels = { vocab: "單字", grammar: "文法", reading: "閱讀", listening: "聽力", paraphrase: "同義替換" };
export const abilities = Object.keys(abilityLabels) as Ability[];
function estimate(rating: number) {
  const { toeic, cefr } = rankOfRating(rating);
  return { rating, toeic, cefr };
}
export function seedAbilities(base: number, saved: Record<string, unknown> = {}) {
  return Object.fromEntries(abilities.map(key => {
    const entry = saved[key];
    const rating = entry && typeof entry === "object" && "rating" in entry ? entry.rating : null;
    return [key, estimate(typeof rating === "number" && Number.isInteger(rating) ? clamp(rating, MMR_MIN, MMR_MAX) : base)];
  })) as Progress["abilities"];
}

export function abilityFor(mode: QuestionMode): Ability {
  if (mode === "part2" || mode === "part34") return "listening";
  if (mode === "reading7") return "reading";
  if (mode === "paraphrase") return mode;
  return isSentence(mode) ? "grammar" : "vocab";
}

const SKILL_K = 135;
// A word taught a minute ago, or one answered with a hint, says less about
// what the player can do on their own.
const HELPED = .4;

// --- How fast the estimate moves -----------------------------------------
// A settled player moves by SKILL_K per answer in one skill. That alone took
// about 15 matches to recover from a wrong start, so two things speed it up:
// the first answers after placement count more and spill into other skills,
// and so does any run of results the current estimate cannot explain.
export const SETTLING = 28;
const SURPRISE = 1.25;

function answersSincePlacement(p: Progress) {
  const placement = p.placements[0];
  if (!placement) return p.played + p.casualPlayed;
  return p.played + p.casualPlayed - (placement.answered ?? 0);
}

// Ranked answers under the current placement, newest first.
function rankedForm(p: Progress) {
  const since = p.placements[0]?.date ?? 0;
  return p.history.filter(entry => entry.at >= since);
}

// Standardised gap between recent results and what the estimate predicts.
export function surprise(p: Progress) {
  const recent = rankedForm(p).slice(0, 9);
  if (recent.length < 4) return 0;
  let gap = 0, variance = .4;
  for (const { id, mode, correct } of recent) {
    const item = ITEM_BY_ID.get(id);
    if (!item) continue;
    const chance = successProbability(p.abilities[abilityFor(mode)].rating, itemMmr(item));
    gap += Number(correct) - chance;
    variance += chance * (1 - chance);
  }
  return gap / Math.sqrt(variance);
}

// Consecutive misses (negative) or hits (positive), carried across matches.
export function recentRun(p: Progress) {
  const recent = rankedForm(p);
  if (!recent.length) return 0;
  const first = recent[0].correct;
  const end = recent.findIndex(entry => entry.correct !== first);
  return (first ? 1 : -1) * (end < 0 ? recent.length : end);
}

// How much easier than the player's own rating the next question should be.
// At 155 below, about three in four answers are right. Right after the village,
// where no words are taught first any more, it starts wide and narrows (V2.29).
export function cushion(skill: number, form: number) {
  const base = skill < 660 ? 170 : skill < 920 ? Math.round(180 - (skill - 660) * 50 / 260) : 155;
  if (form <= -3) return base + 280;
  if (form === -2) return base + 150;
  return form >= 3 && skill >= 920 ? base - 90 : base;
}

// Ten placement answers are a rough guess, and nothing ends a first evening
// like a match with one right answer. Until the player has two matches behind
// them, or three hits in a row say otherwise, questions start further below.
const WARM_UP = 120;
const WARM_UP_ANSWERS = 14;
export function warmingUp(p: Progress) {
  return p.placements.length > 0 && !p.active && answersSincePlacement(p) < WARM_UP_ANSWERS && recentRun(p) < 3;
}

// Exam-length sets start once the estimate is at gold level.
export const LONG_SCORE = 850;
export function longUnlocked(p: Progress) {
  return predictedScore(p.abilities).total >= LONG_SCORE;
}
// At most one long set in about three matches.
const LONG_GAP = 18;
// Medium texts start at platinum reading and keep their own turn, a few
// questions away from a long set so two never come back to back.
export const MEDIUM_READING = 1480;
const MEDIUM_SPACE = 8;
export const mediumUnlocked = (p: Progress) => p.abilities.reading.rating >= MEDIUM_READING;
// Medium and long texts are only drawn on their own turn.
const extended = (item?: StudyItem) => !!(item?.passage?.long || item?.passage?.medium);
function playedLately(p: Progress, count: number, test: (item?: StudyItem) => boolean) {
  return p.history.slice(0, count).some(entry => test(ITEM_BY_ID.get(entry.id))) || p.recent.some(id => test(ITEM_BY_ID.get(id)));
}
function longTurn(p: Progress) {
  return longUnlocked(p) && !playedLately(p, LONG_GAP, item => !!item?.passage?.long) && !playedLately(p, MEDIUM_SPACE, extended);
}
function mediumTurn(p: Progress) {
  return mediumUnlocked(p) && !playedLately(p, LONG_GAP, item => !!item?.passage?.medium) && !playedLately(p, MEDIUM_SPACE, extended);
}
function successProbability(theta: number, difficulty: number) {
  return .25 + .73 / (1 + Math.exp((difficulty - theta) / 185));
}

function elo(mmr: number, item: StudyItem, correct: boolean, factor: number) {
  const expected = successProbability(mmr, itemMmr(item));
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
  if (mode === "part34" || mode === "reading7") return item.passage?.question ?? "";
  if (mode === "part2") return item.part2?.question ?? "";
  if (mode === "paraphrase") return item.paraphrase?.prompt ?? "";
  if (mode === "wordSkill") return item.wordSkill?.prompt ?? "";
  if ((mode === "grammar" || mode === "cloze") && item.part) return item.grammar!.prompt;
  if (mode === "grammar") return item.grammar?.prompt ?? "";
  if (mode === "cloze") return item.clozeEn ?? "";
  return mode === "zhEn" ? item.zh : item.term;
}

export function fixedQuestionChoices(item: StudyItem, mode: QuestionMode) {
  if (mode === "part34" || mode === "reading7") {
    return item.passage ? [item.passage.answer, ...item.passage.distractors] : [];
  }
  if (mode === "part2" || mode === "paraphrase" || mode === "wordSkill") {
    const exercise = item[mode];
    return exercise ? [exercise.answer, ...exercise.distractors] : [];
  }
  const grammar = mode === "grammar" || (mode === "cloze" && !!item.part);
  if (grammar) return item.grammar ? [item.grammar.answer, ...item.grammar.distractors] : [];
  if (!item.archived && !item.phrase) return null;
  return mode === "enZh"
    ? [item.zh, ...item.distractorsZh!]
    : [item.term, ...item.distractorsEn!];
}

export function questionChoices(item: StudyItem, mode: QuestionMode) {
  return fixedQuestionChoices(item, mode) ?? vocabChoices(item, mode === "enZh" ? "enZh" : "zhEn");
}

// A word asked with four pictures, the word on top. The options are still the
// Chinese meanings, so a save or a screen without the pictures reads the same.
function pictureQuestion(item: StudyItem): Challenge | null {
  if (!hasClearPicture(item)) return null;
  const theme = THEMES.find(({ words }) => words.includes(item.id));
  const picked = [item], drawn = new Set([pictureOf(item.id)]);
  const others = shuffled(CLEAR_WORDS).filter(other => other.pos === item.pos)
    .sort((a, b) => Number(!!theme?.words.includes(b.id)) - Number(!!theme?.words.includes(a.id)));
  for (const other of others) {
    if (picked.length === 4) break;
    if (drawn.has(pictureOf(other.id)) || picked.some(one => senses(one.zh).some(a => senses(other.zh).some(b => sensesOverlap(a, b))))) continue;
    picked.push(other);
    drawn.add(pictureOf(other.id));
  }
  return picked.length < 4 ? null : { id: item.id, mode: "enZh", view: "picture", options: shuffled(picked.map(({ zh }) => zh)), answer: item.zh };
}

export function makeQuestion(item: StudyItem, mode: QuestionMode, view?: Challenge["view"]): Challenge {
  if (view === "picture" && mode === "enZh") {
    const drawn = pictureQuestion(item);
    if (drawn) return drawn;
  }
  if (view === "sound" && mode === "enZh" && canBeHeard(item)) return { ...makeQuestion(item, mode), view };
  const choices = questionChoices(item, mode);
  return { id: item.id, mode, options: shuffled(choices), answer: choices[0] };
}

function isSentence(mode: QuestionMode) {
  return mode === "grammar" || mode === "cloze" || mode === "wordSkill";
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

// Keep adaptive play inside a real level window: widen only when a filtered
// bank is too small, so a streak cannot throw the player several tiers away.
export function levelWindow<T extends StudyItem>(pool: T[], targetMmr: number) {
  for (const width of [260, 380, 520]) {
    const inside = pool.filter((item) => Math.abs(itemMmr(item) - targetMmr) <= width);
    if (inside.length >= 8) return inside;
  }
  return pool;
}

export function weaknessLabels(item: StudyItem) {
  const labels = [`主題：${item.topic}`];
  if (item.part) labels.push(`文法：${item.zh}`, `題型：Part ${item.part}・${item.zh}`);
  // Part 6 is a reading-cohesion skill, not just its grammar category:
  // without a Part-6-wide label, weakness drills for e.g. 連接詞介系詞
  // filled up with Part 5 items and never trained context reading.
  if (item.part === 6) labels.push("題型：Part 6 情境填空");
  if (item.wordSkill) labels.push(`題型：${item.wordSkill.skill}`);
  if (item.passage) labels.push(`題型：${item.passage.kind === "listening" ? "Part 3/4 聽力" : "Part 7 閱讀"}・${item.passage.skill}`);
  if (item.part2) labels.push(`題型：Part 2・${item.part2.trap}`);
  if (item.paraphrase) labels.push("題型：同義替換");
  if (!item.part && !item.wordSkill && !item.passage && !item.part2 && !item.paraphrase) labels.push("題型：單字");
  return labels;
}

export function weaknessDiagnosis(progress: Progress) {
  const groups = new Map<string, Counts & { mistakes: number; score: number; confidence: "低" | "中" | "高"; recentErrors: number; recentTotal: number; distinct: number }>();
  for (const [id, stats] of Object.entries(progress.items)) {
    const item = ITEM_BY_ID.get(id);
    if (!item || !stats.total) continue;
    for (const label of weaknessLabels(item)) {
      const group = groups.get(label) ?? { wins: 0, total: 0, mistakes: 0, score: 0, confidence: "低" as const, recentErrors: 0, recentTotal: 0, distinct: 0 };
      group.wins += stats.wins; group.total += stats.total; group.distinct += 1;
      group.mistakes += id in progress.mistakes ? 1 : 0;
      groups.set(label, group);
    }
  }
  // Recent form matters: a category mastered months ago but missed twice
  // this week should resurface, while old errors alone should fade.
  for (const match of progress.history) {
    const item = ITEM_BY_ID.get(match.id);
    if (!item) continue;
    for (const label of weaknessLabels(item)) {
      const group = groups.get(label);
      if (!group) continue;
      group.recentTotal += 1;
      if (!match.correct) group.recentErrors += 1;
    }
  }
  for (const [label, group] of groups) {
    const errors = group.total - group.wins;
    // Bayesian smoothing stops a 0/2 start from outranking a proven weakness.
    // The prior fades as evidence grows, and current mistakes keep a category
    // active until the learner demonstrates the correction twice.
    const smoothedErrorRate = (errors + 2) / (group.total + 6);
    // Every item carries a topic label plus a specific type/grammar label,
    // so raw scores let a broad topic outrank the actionable weakness and
    // revenge drills drift across unrelated question types. Discount the
    // topic, boost named grammar points, keep the rest as-is.
    const specificity = label.startsWith("主題：") ? 0.55 : label.startsWith("文法：") || label.startsWith("題型：Part 6") ? 1.15 : 1;
    // Recent bonus is net of recent correct answers in the same label:
    // counting errors alone kept the full bonus after the learner had
    // already answered the category correctly several times, so an
    // improving weakness never lost weight until the errors aged out of
    // the 30-answer history window.
    const recentExcess = Math.min(3, Math.max(0, group.recentErrors - (group.recentTotal - group.recentErrors)));
    // Immediate down-weighting: cumulative item stats decay only through
    // their denominator, so a category with many old errors kept pulling
    // drills long after the learner started answering it correctly (the
    // recentExcess bonus above merely stopped growing). Once the recent
    // window holds enough attempts in this label, scale the whole score
    // by how the recent error rate compares with the lifetime rate: a
    // clean recent run cuts the weight at once, a still-failing one keeps
    // it (recentExcess already adds the resurfacing bonus), and a label
    // not practised recently keeps its old weight untouched.
    const recentRate = (group.recentErrors + 0.5) / (group.recentTotal + 1);
    const recentFactor = group.recentTotal >= 4
      ? Math.min(1, Math.max(0.2, recentRate / Math.max(smoothedErrorRate, 0.1))) : 1;
    group.score = (smoothedErrorRate * Math.log2(group.distinct + 1) + Math.min(group.mistakes, 3) * 0.15 + recentExcess * 0.12) * specificity * recentFactor;
    group.confidence = group.distinct >= 12 ? "高" : group.distinct >= 6 ? "中" : "低";
  }
  const entries = [...groups.entries()];
  const part6Specific = entries.filter(([label]) => label.startsWith("題型：Part 6・"));
  return entries
    .filter(([label, counts]) => {
      // "題型：Part 6 情境填空" is the union of the per-category Part 6
      // labels; showing both (plus 文法：<cat>) filled the top-5 with the
      // same errors three times. Keep the broad row only when no specific
      // Part 6 row qualifies on its own, so a diffuse Part 6 weakness
      // still surfaces.
      if (label === "題型：Part 6 情境填空" && part6Specific.some(([, c]) => c.total - c.wins >= 2)) return false;
      // 文法：Part 6 句子插入 and 題型：Part 6・Part 6 句子插入 are the
      // exact same items; the type label drills Part 6 only, which is the
      // actionable one.
      if (label === "文法：Part 6 句子插入") return false;
      // Hierarchical dedup: 題型：Part 5/6・<cat> are subsets of 文法：<cat>
      // (Part 5 + Part 6). Showing both filled the top-5 with the same
      // errors twice. Keep a specific row when that part drives the
      // weakness (its error rate is at least the combined rate);
      // otherwise keep the combined grammar row, whose drill already
      // bonuses Part 6 items. (Part 5 was missing here, so a Part 5
      // weakness still occupied two of the five rows.)
      if (label.startsWith("文法：")) {
        for (const part of [5, 6]) {
          const specific = groups.get(`題型：Part ${part}・${label.slice(3)}`);
          if (specific && specific.total - specific.wins >= 2 &&
              (specific.total - specific.wins) / Math.max(1, specific.total) >=
              (counts.total - counts.wins) / Math.max(1, counts.total)) return false;
        }
      }
      for (const part of [5, 6]) {
        const prefix = `題型：Part ${part}・`;
        if (label.startsWith(prefix)) {
          const combined = groups.get(`文法：${label.slice(prefix.length)}`);
          if (combined && counts.total - counts.wins >= 2 &&
              (counts.total - counts.wins) / Math.max(1, counts.total) <
              (combined.total - combined.wins) / Math.max(1, combined.total)) return false;
        }
      }
      return true;
    })
    .map(([label, counts]) => ({ label, counts }))
    // The log-evidence term lets a 98/100 category keep a passing score
    // forever; a weakness also needs a smoothed error rate that is still
    // worth drilling, so mastered categories drop off (and stop pulling
    // revenge drills) once accuracy recovers.
    .filter(({ counts }) => counts.total - counts.wins >= 2 && counts.score > 0.18 &&
      (counts.total - counts.wins + 2) / (counts.total + 6) >= 0.1)
    .sort((a, b) => b.counts.score - a.counts.score);
}

function weaknessScores(progress: Progress) {
  return new Map(weaknessDiagnosis(progress).map(({ label, counts }) => [label, counts.score]));
}
function weaknessWeight(scores: Map<string, number>, item: StudyItem) {
  // Max, not sum: topic + specific labels double-counted one weakness and
  // could pull a question ~150 MMR away from the player's level.
  return Math.min(90, Math.max(0, ...weaknessLabels(item).map((label) => (scores.get(label) ?? 0) * 65)));
}

// The same headword lives in several banks under different IDs (vocab,
// grammar, paraphrase, word-skill): excluding only the exact ID let a
// just-revealed term reappear at once in another mode and test memory of
// the feedback. Passage sets leak the same way across their questions:
// after a companion's transcript reveal, its Q1 must not be redrawn cold
// while the set is still in `recent`. Generic grammar terms (function
// words, the sentence-insertion label) carry no such leak and stay exempt.
//
// Confusable pairs leak one step further: the feedback for one half
// explicitly teaches the other half ("ensure 接事情；assure 接人"), so
// serving assure in any bank while ensure is still in the exclusion
// window tests memory of that note, not knowledge. Every draw path below
// therefore blocks three things for recently seen items: the exact term,
// the same headword under a phrase term or inflected answer ("averse to"
// / "inferred" still reveal averse / infer), and every confusable mate of
// those headwords. Passage and Part 2 items carry no headword here, so
// passage companion continuation is never mate-blocked.
const GENERIC_TERMS = new Set(["sentence insertion", "which", "are", "is", "has", "have", "was", "were", "been", "being"]);
function lexicalKey(item: StudyItem): string | null {
  if (item.passage || item.part2) return null;
  const term = item.term.trim().toLowerCase();
  return term.length >= 3 && !GENERIC_TERMS.has(term) ? term : null;
}

// Function words are never confusable mates, however similar they look
// (than/then, whose/whom): pairing them would block ordinary grammar
// drills for no leak. The length floor in singleWord does most of this;
// the set covers the longer function words.
const FUNCTION_WORDS = new Set([...GENERIC_TERMS,
  "than", "then", "when", "what", "whose", "whom", "where", "which", "while",
  "there", "their", "these", "those", "would", "could", "should", "although",
  "because", "despite", "unless", "whether", "however", "therefore"]);
function singleWord(text: string | undefined): string | null {
  const word = text?.trim().toLowerCase() ?? "";
  return /^[a-z]+$/.test(word) && word.length >= 4 && !FUNCTION_WORDS.has(word) ? word : null;
}
// Plausible base forms of an inflected headword, most specific first.
// Only used to match against known headwords / confusable groups, so an
// over-generated variant (assess -> asses) is harmless: it matches
// nothing unless a group actually contains that spelling.
function stemVariants(word: string): string[] {
  const variants = [word];
  const add = (variant: string) => { if (variant.length >= 3 && !variants.includes(variant)) variants.push(variant); };
  if (word.endsWith("ies")) add(`${word.slice(0, -3)}y`);
  for (const suffix of ["ing", "ed", "es", "s"]) {
    if (!word.endsWith(suffix) || word.length - suffix.length < 3) continue;
    const base = word.slice(0, -suffix.length);
    add(base); add(`${base}e`);
    if (base.length >= 2 && base.at(-1) === base.at(-2)) { add(base.slice(0, -1)); add(`${base.slice(0, -1)}e`); }
  }
  return variants;
}
function exerciseOf(item: StudyItem) {
  return item.grammar ?? item.wordSkill ?? item.paraphrase;
}
// The headwords a question actually tests/reveals: a single-word term,
// plus a single-word exercise answer. The answer matters when the term is
// a phrase ("averse to" -> averse, "outside counsel" -> counsel) and for
// synonym drills, whose answer is the word the feedback teaches.
function rawHeads(item: StudyItem): string[] {
  if (item.passage || item.part2) return [];
  const heads = [singleWord(item.term), singleWord(exerciseOf(item)?.answer)]
    .filter((word): word is string => !!word);
  return [...new Set(heads)];
}
const headCache = new Map<string, readonly string[]>();
function lexicalHeads(item: StudyItem): readonly string[] {
  let heads = headCache.get(item.id);
  if (!heads) {
    heads = [...new Set(rawHeads(item).flatMap(stemVariants))]
      .filter((word) => word.length >= 4 && !FUNCTION_WORDS.has(word));
    headCache.set(item.id, heads);
  }
  return heads;
}
const BANK_HEADS = new Set([...ITEM_BY_ID.values()].flatMap(rawHeads));
const TERM_HEADS = new Set([...ITEM_BY_ID.values()]
  .map((item) => (item.passage || item.part2 ? null : singleWord(item.term)))
  .filter((word): word is string => !!word));
// One canonical spelling per confusable endpoint: the base form the bank
// tests as a term (alluded -> allude, inferred -> infer; inflected
// answers are themselves bank heads, so term heads win over the word as
// written), otherwise any bank-tested form, otherwise the word as
// written (complementary / censor are taught in notes before any bank
// item tests them; recording the pair now means a future item for that
// half is blocked from day one).
function canonicalHead(word: string): string {
  const variants = stemVariants(word);
  return variants.find((variant) => TERM_HEADS.has(variant))
    ?? variants.find((variant) => BANK_HEADS.has(variant)) ?? word;
}

// Curated confusable groups: the classic TOEIC pairs, including ones
// dynamic detection below cannot see (imply/infer and collaborate/
// corroborate are not orthographically close; considerate/considerable
// notes never name each other; waive/wave falls under the length floor).
// Groups whose mate has no bank item yet are harmless until one is added.
const CURATED_CONFUSABLE_GROUPS: readonly (readonly string[])[] = [
  ["ensure", "assure", "insure"],
  ["complement", "compliment", "complementary", "complimentary"],
  ["stationery", "stationary"], ["personal", "personnel"],
  ["adopt", "adapt", "adept"], ["principal", "principle"],
  ["economical", "economic"], ["comprehensive", "comprehensible"],
  ["discrete", "discreet"], ["elicit", "illicit"], ["imply", "infer"],
  ["averse", "adverse"], ["historic", "historical"], ["censure", "censor"],
  ["counsel", "council", "consul"], ["affect", "effect"], ["advice", "advise"],
  ["considerate", "considerable"], ["continuous", "continual"],
  ["device", "devise"], ["appraise", "apprise"], ["imminent", "eminent"],
  ["exceed", "excess", "access"], ["further", "farther"],
  ["process", "proceed", "precede"],
  ["respective", "respectful", "respectable", "respectively", "respectfully"],
  ["collaborate", "corroborate"], ["extend", "expand", "expend"],
  ["receipt", "recipe"], ["judicious", "judicial"], ["literal", "literary"],
  ["precedence", "precedent"], ["prospective", "perspective"], ["waive", "wave"],
  ["accept", "except"], ["cite", "site"], ["excerpt", "expect"],
  ["explicit", "implicit"], ["formally", "formerly"], ["intensive", "intense"],
  ["moral", "morale"], ["raise", "rise"], ["rational", "rationale"],
  ["review", "revise"], ["sensible", "sensitive"], ["statue", "statute"],
  ["casual", "causal"], ["decent", "descent"], ["definite", "definitive"],
  ["dual", "duel"], ["eligible", "illegible"], ["human", "humane"],
  ["idle", "idol"], ["liable", "libel"], ["official", "officious"],
  ["prescribe", "proscribe"], ["route", "root"], ["sometime", "sometimes"],
  ["thorough", "through"], ["lose", "loose"], ["altitude", "attitude"],
  ["conscience", "conscious"], ["dairy", "diary"], ["envelop", "envelope"],
  ["especially", "specially"], ["hard", "hardly"], ["latter", "later"],
  ["weather", "whether"],
  // Taught as contrasts in word-skill notes today, with only one half
  // tested as a headword so far; listed so the mate's base spelling is
  // recorded even where the note/distractor uses an inflected form.
  ["allude", "elude"], ["flout", "flaunt"], ["comply", "compile"],
  ["incur", "occur", "recur", "concur"], ["offset", "onset", "outset"],
  ["confirm", "confine", "conform"], ["perpetuate", "perpetrate"],
  ["complacent", "compliant"], ["incredulous", "incredible", "credulous"],
  ["regrettable", "regretful"], ["credible", "credulous"],
  ["overlook", "oversee", "oversight"], ["withdraw", "withhold"],
];

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1]));
    }
    row = next;
  }
  return row[b.length];
}
function commonPrefix(a: string, b: string): number {
  let length = 0;
  while (length < Math.min(a.length, b.length) && a[length] === b[length]) length += 1;
  return length;
}
// Orthographic closeness alone is not enough evidence (make/take,
// baggage/luggage): dynamic pairs additionally require the feedback note
// to name the mate, which is exactly the text that would leak it. The
// length floor keeps short generic words out entirely.
function confusableSpelling(a: string, b: string): boolean {
  return a !== b && a.length >= 5 && b.length >= 5
    && !FUNCTION_WORDS.has(a) && !FUNCTION_WORDS.has(b)
    && (editDistance(a, b) <= 2 || commonPrefix(a, b) >= 4);
}

// Adjacency, not connected components: a curated group blocks as a
// clique (every half teaches the others), but a dynamically detected
// pair blocks only its two endpoints. Transitive closure over dynamic
// edges chained comply-compile and complement-complete into one
// nine-word block where answering comply also barred compliment, which
// its feedback never taught.
const matesByHead = new Map<string, Set<string>>();
function linkConfusable(a: string, b: string) {
  if (a === b) return;
  for (const [word, mate] of [[a, b], [b, a]] as const) {
    const mates = matesByHead.get(word) ?? new Set<string>();
    mates.add(mate);
    matesByHead.set(word, mates);
  }
}
for (const group of CURATED_CONFUSABLE_GROUPS) {
  for (const a of group) for (const b of group) linkConfusable(a, b);
}
// Dynamic detection from the bank itself, so a newly added confusable
// drill is covered without editing the curated list:
// - Grammar "商務搭配與易混字" and word-skill items: a distractor the
//   note explicitly contrasts with the answer, spelled like a headword.
//   (Other grammar categories are excluded: their notes contrast word
//   forms and function words, which would flood the map with family
//   pairs like correctly/correct. Word-skill confusable drills are
//   spread across skills, so no skill filter there.)
// - Paraphrase and archived-legacy items: the note/tip names a similar
//   bank headword. A shared prefix is required here so a synonym the
//   note teaches (baggage/luggage) is not mistaken for a spelling pair,
//   and inflections of the headword itself never pair with it.
for (const item of ITEM_BY_ID.values()) {
  const exercise = exerciseOf(item);
  const heads = [...new Set(rawHeads(item).map(canonicalHead))];
  if (!heads.length) continue;
  if (exercise && (item.wordSkill || (item.grammar && item.zh === "商務搭配與易混字"))) {
    const note = exercise.note.toLowerCase();
    for (const distractor of exercise.distractors) {
      const word = singleWord(distractor);
      if (!word) continue;
      // The note must name the distractor (in any inflected form): that
      // sentence is the leak. A merely listed option the feedback never
      // explains (personal/personable) does not block its mate.
      const named = stemVariants(word).some((variant) => new RegExp(`\\b${variant}\\b`).test(note));
      if (!named) continue;
      const mate = canonicalHead(word);
      for (const head of heads) if (confusableSpelling(head, mate)) linkConfusable(head, mate);
    }
  } else if (item.paraphrase || item.archived) {
    const note = (item.paraphrase?.note ?? item.tip ?? "").toLowerCase();
    for (const word of new Set(note.match(/[a-z]+/g) ?? [])) {
      if (!BANK_HEADS.has(word)) continue;
      for (const head of heads) {
        if (stemVariants(head).includes(word) || stemVariants(word).includes(head)) continue;
        if (confusableSpelling(head, word) && commonPrefix(head, word) >= 2) linkConfusable(head, word);
      }
    }
  }
}
// Exported for audit/tests: every pair the draw paths enforce, as
// sorted [a, b] with a < b. Enforcement is per pair (adjacency above),
// so this list -- not any grouping of it -- is the exact contract.
export const CONFUSABLE_PAIRS: readonly (readonly [string, string])[] =
  [...matesByHead.entries()]
    .flatMap(([word, mates]) => [...mates]
      .filter((mate) => word < mate)
      .map((mate) => [word, mate] as const))
    .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

type SeenKeys = { terms: Set<string>; heads: Set<string>; mates: Set<string>; groups: Set<string> };
function seenKeys(ids: readonly string[]): SeenKeys {
  const seen: SeenKeys = { terms: new Set(), heads: new Set(), mates: new Set(), groups: new Set() };
  for (const id of ids) {
    const item = ITEM_BY_ID.get(id);
    if (!item) continue;
    const term = lexicalKey(item);
    if (term) seen.terms.add(term);
    for (const head of lexicalHeads(item)) {
      seen.heads.add(head);
      for (const mate of matesByHead.get(head) ?? []) seen.mates.add(mate);
    }
    if (item.passage?.groupId) seen.groups.add(item.passage.groupId);
  }
  return seen;
}
// A candidate is leaked by seen items when it repeats a seen term, tests
// a seen headword in any bank/form, or tests a confusable mate of one.
function blockedBySeen(item: StudyItem, seen: SeenKeys): boolean {
  const term = lexicalKey(item);
  if (term && seen.terms.has(term)) return true;
  return lexicalHeads(item).some((head) => seen.heads.has(head) || seen.mates.has(head));
}
// Draw the start of a passage when a later question is due. The companion
// itself earns review credit only when it is answered.
function reviewGroups(p: Progress, now: number) {
  const groups = new Set<string>();
  for (const [id, point] of Object.entries(p.weakPoints)) {
    const group = ITEM_BY_ID.get(id)?.passage?.groupId;
    if (group && point.due <= now) groups.add(group);
  }
  return groups;
}

// Spend the bank before repeating it. Drawing the nearest rating every time
// served the same few items over and over: a third of a month's questions
// were repeats while most of the bank stayed unseen.
export const FRESH_CHOICES = 4;
function leastSeen(band: StudyItem[], available: StudyItem[], p: Progress, rating: number) {
  const seen = (item: StudyItem) => p.items[item.id]?.total ?? 0;
  const near = (width: number) => (item: StudyItem) => !seen(item) && Math.abs(itemMmr(item) - rating) <= width;
  for (const [pool, width] of [[band, 260], [available, 260], [band, 420], [available, 420]] as const) {
    const fresh = pool.filter(near(width));
    if (fresh.length >= FRESH_CHOICES) return fresh;
  }
  const unseen = band.filter(item => !seen(item));
  return unseen.length ? unseen : null;
}
function fewest(band: StudyItem[], p: Progress) {
  const seen = (item: StudyItem) => p.items[item.id]?.total ?? 0;
  const least = Math.min(...band.map(seen));
  return band.filter(item => seen(item) === least);
}

// A text with several questions comes back whole, so one miss used to replay
// the entire set, right answers included. It is served once; its misses return
// one at a time in the daily review and the mistake drills (V2.41).
const playedSet = (p: Progress) => (item: StudyItem) => !!item.passage?.groupId && !!p.items[item.id]?.total;
export const unreadSet = (p: Progress) => { const played = playedSet(p); return (item: StudyItem) => !played(item); };

// Something this player has not seen, or a miss that is due again and not yet mastered.
export const freshFor = (p: Progress, now = Date.now()) => (item: StudyItem) => {
  if (playedSet(p)(item)) return false;
  const point = p.weakPoints[item.id];
  return point ? point.box < 3 && point.due <= now : !p.items[item.id]?.total;
};
const LISTENING_MODES = ["part2", "part34"] as const;
const WRITTEN_MODES = ["enZh", "zhEn", "grammar", "cloze", "wordSkill", "paraphrase"] as const;
const bankOf = (mode: QuestionMode) => mode === "part34" ? LISTENING34_ITEMS : mode === "reading7" ? READING7_ITEMS : mode === "part2" ? PART2_ITEMS
  : mode === "paraphrase" ? PARAPHRASE_ITEMS : mode === "wordSkill" ? WORD_SKILL_ITEMS : isSentence(mode) ? GRAMMAR_ITEMS : WORDS;
/** In a mixed run, a format with nothing new left at this level gives its turn to one that still has something. Listening only trades with listening. */
export function restocked<M extends QuestionMode>(mode: M, p: Progress, fits: (item: StudyItem, mode: QuestionMode) => boolean): M | QuestionMode {
  const fresh = freshFor(p);
  const left = (one: QuestionMode) => bankOf(one).filter(item => fresh(item) && (item.passage?.questionIndex ?? 1) === 1 && !extended(item)
    && (!item.part || item.part === preferredPart(one)) && fits(item, one)).length;
  if (left(mode)) return mode;
  const others = ((LISTENING_MODES as readonly QuestionMode[]).includes(mode) ? LISTENING_MODES : WRITTEN_MODES).filter(one => one !== mode).map(one => [one, left(one)] as const);
  let ticket = Math.random() * others.reduce((sum, [, count]) => sum + count, 0);
  return others.find(([, count]) => (ticket -= count) < 0)?.[0] ?? mode;
}

export function adaptivePool(pool: StudyItem[], p: Progress, mode: QuestionMode, form: number, now = Date.now(), roll = Math.random(), range?: RankRange) {
  const skill = p.abilities[abilityFor(mode)].rating;
  const beginner = skill < 920;
  const level = Math.max(EASIEST, skill - cushion(skill, form) - (warmingUp(p) ? WARM_UP : 0));
  const rating = range ? clamp(level, range.low, range.high) : level;
  const current = tierOfRating(rating);
  const groups = mode === "reading7" || mode === "part34" ? reviewGroups(p, now) : null;
  const due = (item: StudyItem) => p.weakPoints[item.id]?.due <= now
    || (item.passage?.groupId && groups?.has(item.passage.groupId));
  // With nothing new left at this level, an overdue miss teaches more than
  // an item the player already gets right.
  const again = pool.filter(unreadSet(p));
  const missed = again.filter(due);
  const dueAll = () => missed.length ? missed : pool.filter(due);
  const available = pool.filter(item => !p.weakPoints[item.id] && !due(item));
  // The ranked exclusion window already spaces repetitions. Allow a short
  // retrieval trial before the calendar deadline in fast sessions.
  // Finish items already climbing before starting more: spreading a small
  // review share over every miss would leave almost nothing mastered.
  const stage = (item: StudyItem) => {
    const box = p.weakPoints[item.id]?.box ?? 0;
    return box === 3 ? -1 : box;
  };
  const dueItems = roll < .15 ? missed : [];
  const furthest = Math.max(...dueItems.map(stage));
  const review = dueItems.filter(item => stage(item) === furthest);
  if (roll < .15 && !review.length) {
    for (const item of again) if (p.weakPoints[item.id]?.box === 0 && p.lastStudyId && p.lastStudyId !== item.id) review.push(item);
  }
  const target = roll >= .15 && roll < .25 && !beginner && form > -2 && form < 3 ? Math.min(6, current + 1) : current;
  // In a ranked match the band is the rank itself; bank tiers cut across it.
  const inOwn = !!range && rating >= range.own;
  const band = (tier: number) => available.filter(item => range
    ? itemMmr(item) <= range.high && itemMmr(item) >= range.own === inOwn : item.tier === tier);
  let candidates = review.length ? review : band(target);
  if (!candidates.length) candidates = band(current);
  if (!candidates.length) candidates = available.length ? available : pool;
  if (!review.length) candidates = leastSeen(candidates, available, p, rating) ?? (dueAll().length ? dueAll() : fewest(candidates, p));
  return { candidates, rating };
}

export function tagged(q: Challenge, p: Progress): Challenge {
  const item = ITEM_BY_ID.get(q.id)!;
  if (p.weakPoints[q.id]?.due <= Date.now()) return { ...q, tag: "review" };
  return item.tier > tierOfRating(p.abilities[abilityFor(q.mode)].rating)
    ? { ...q, tag: "challenge" } : q;
}

// Misses carry over from the last match, so a losing streak eases off at
// once. Hits only count inside this one: every match opens gently.
function formOf(p: Progress) {
  const run = recentRun(p);
  return run <= -2 ? run : Math.min(run, p.matchRun.answers.length);
}
// A set is as hard as its hardest question: the later ones follow on their own.
const setMmr = new Map<string, number>();
for (const item of PASSAGE_ITEMS) {
  const { groupId } = item.passage!;
  if (groupId) setMmr.set(groupId, Math.max(setMmr.get(groupId) ?? 0, itemMmr(item)));
}
const topMmr = (item: StudyItem) => setMmr.get(item.passage?.groupId ?? "") ?? itemMmr(item);
/** An unanswered question of an ordinary match that the player's rank would not be served. A text on screen is played to its end. */
export function aboveRank(p: Progress) {
  const item = p.round && !p.round.feedback ? ITEM_BY_ID.get(p.round.question.id) : undefined;
  return !!item && p.queue.mode === "mixed" && p.queue.difficulty === "auto" && p.queue.topic === "all"
    && !p.matchRun.village && !duelMockMode(p) && !item.passage && itemMmr(item) > rankRange(p).high;
}
const inRange = ({ low, high }: RankRange) => (item: StudyItem) => itemMmr(item) >= low && topMmr(item) <= high;

function chooseRanked(pool: StudyItem[], mode: QuestionMode, queue: Queue, mmr: number, recent: string[], progress?: Progress, adaptive = false, hard: readonly string[] = recent.slice(0, 1), range?: RankRange) {
  if (!pool.length) return null;
  const seen = new Set(recent);
  const seenAll = seenKeys(recent);
  const groupSeen = (item: StudyItem) => !!item.passage?.groupId && seenAll.groups.has(item.passage.groupId);
  // Fresh tier: nothing in the exclusion window may leak the draw -- no
  // repeated ID, passage set-mate, term, headword, or confusable mate of
  // any recently seen item.
  const fresh = pool.filter((item) => !seen.has(item.id) && !groupSeen(item)
    && !blockedBySeen(item, seenAll));
  // Niche-pool exhaustion may repeat an older recent item, but never the
  // just-revealed / on-screen questions (`hard`: previous draw, current
  // round, last match answer), their headword in another bank, their
  // confusable mate, or a set-mate of anything still in `recent`. If the
  // pool holds only those, the draw reports no question (null) instead
  // of serving the leaked mate.
  const hardSeen = seenKeys(hard);
  const others = fresh.length ? fresh : pool.filter((item) => item.id !== recent[0]
    && !hard.includes(item.id) && !groupSeen(item) && !blockedBySeen(item, hardSeen));
  if (!others.length) return null;
  const part = preferredPart(mode);
  const scores = progress ? weaknessScores(progress) : new Map<string, number>();
  const form = progress ? formOf(progress) : 0;
  const selection = progress && adaptive ? adaptivePool(others, progress, mode, form, undefined, undefined, range) : null;
  return nearest(selection?.candidates ?? others, (item) =>
    (queue.difficulty === "auto" ? Math.abs(itemMmr(item) - (selection?.rating ?? mmr)) : 0) + (part && item.part !== part ? 190 : 0)
      + (item.general ? 70 : 0)
      - (progress ? weaknessWeight(scores, item) : 0),
  ) ?? null;
}

export function rankedQuestion(progress: Progress, queue: Queue, previous = progress.recent): Challenge | null {
  const drawn = drawRanked(progress, queue, previous);
  const candidate = drawn ? tagged(drawn, progress) : null;
  if (!progress.muted) return candidate;
  if (candidate ? !requiresListening(candidate) : queue.mode !== "part2" && queue.mode !== "part34") return candidate;
  return silentQuestion(progress, previous);
}

export function requiresListening(question: Challenge) {
  return question.mode === "part2" || question.mode === "part34";
}

function silentQuestion(progress: Progress, previous: string[]) {
  const tier = duelMockMode(progress) ? 6 : progress.queue.difficulty;
  const words = tier === "auto" ? WORDS : WORDS.filter(item => fitsDifficulty(item, tier));
  const excluded = [...previous, ...(progress.active?.answers.map(a => a.id) ?? [])];
  if (progress.active) excluded.push(progress.active.question.id);
  const range = tier === "auto" && !progress.active ? rankRange(progress, formOf(progress)) : undefined;
  const word = chooseRanked(range ? words.filter(inRange(range)) : words, "enZh", progress.queue, progress.mmr, excluded, progress, tier === "auto", undefined, range)
    ?? chooseRanked(WORDS, "enZh", DEFAULT_QUEUE, progress.mmr, excluded)!;
  return tagged(makeQuestion(word, "enZh"), progress);
}

const SENTENCES_UNTIL = 850;
const BRIDGE_SENTENCES = PHRASE_ITEMS.filter(item => item.bridge || (item.rank && item.phrase === "sentence"));
function drawRanked(progress: Progress, queue: Queue, previous: string[]): Challenge | null {
  const { difficulty, mode, topic, grammarCat, revengeIds } = queue;
  // Passage sets: the companion question follows immediately in every
  // queue (locked passage, mixed rotation, revenge), instead of
  // scattering companions across unrelated matches where Q1's revealed
  // transcript/summary would leak Q2. The 990 blueprint keeps its fixed
  // composition and instead draws only singleton passage sets (below),
  // so its reveal can never contaminate a later companion. A companion
  // already answered in this match is never repeated.
  // Blueprint composition and mock timing must agree: keying composition
  // off the live toggle while timing/scoring key off the match snapshot
  // (duelMockMode) produced tier 5-6 blueprint questions under relaxed
  // timing with transcript peeking when mockValid was false (imported or
  // legacy saves, filters changed around the toggle).
  const blueprintActive = duelMockMode(progress) && mode === "mixed";
  // A multi-question set may only start if the whole set fits in the
  // slots left in this match. Starting one on the last question stranded
  // the companion into the next match after the summary had already
  // revealed Q1's verdict, score and explanation.
  const setFits = (item: StudyItem) => !item.passage
    || (item.passage.questionIndex ?? 1) > 1
    || progress.matchRun.answers.length + (item.passage.questionCount ?? 1) <= matchLength(progress);
  {
    // Continuation runs even under the blueprint: blueprint draws are
    // singleton-only, but a legacy/imported mockValid match can already
    // hold an answered multi-question Q1, and skipping its companion for
    // the next blueprint slot unmasked the score/LP/streak and disclosed
    // the deferred verdict before Q2 was ever answered. scoreRanked
    // withholds the mock label from such a match instead (below).
    // `recent` can be truncated or stale in an imported/legacy save; the
    // round on screen and the match record are stronger evidence of which
    // set question was just answered (or is still being answered).
    const roundItem = progress.round ? ITEM_BY_ID.get(progress.round.question.id) : undefined;
    const lastAnsweredItem = progress.matchRun.answers.at(-1)
      ? ITEM_BY_ID.get(progress.matchRun.answers.at(-1)!.id) : undefined;
    const previousItem = roundItem?.passage
        && (!!progress.round?.feedback || (roundItem.passage.questionIndex ?? 1) > 1)
      ? roundItem
      : (previous[0] ? ITEM_BY_ID.get(previous[0]) : undefined) ?? lastAnsweredItem;
    const groupId = previousItem?.passage?.groupId;
    const answered = new Set(progress.matchRun.answers.map((answer) => answer.id));
    // A fresh-match jump clears matchRun.answers but keeps the round, so
    // the feedback flag is the surviving evidence Q1 was already answered
    // (an unanswered Q1 redrawn by a filter change has no feedback and
    // must not force its companion).
    const previousAnswered = !!previousItem && (answered.has(previousItem.id)
      || (progress.round?.question.id === previousItem.id && !!progress.round.feedback));
    if (groupId && (previousItem.passage!.questionIndex ?? 1) < (previousItem.passage!.questionCount ?? 1)
        && previousAnswered) {
      const bank = previousItem.passage!.kind === "listening" ? LISTENING34_ITEMS : READING7_ITEMS;
      const companion = bank.find((item) => item.passage?.groupId === groupId
        && item.passage.questionIndex === (previousItem.passage!.questionIndex ?? 1) + 1
        && !answered.has(item.id));
      if (companion) return makeQuestion(companion, previousItem.passage!.kind === "listening" ? "part34" : "reading7");
    }
    // Changing filters while the companion itself is still unanswered
    // must re-serve that companion, not abandon the set: drawing an
    // unrelated question unmasked the score/LP/streak and disclosed the
    // deferred Q1 verdict before Q2 was ever answered.
    const predecessors = [previous[1] ? ITEM_BY_ID.get(previous[1]) : undefined, lastAnsweredItem];
    // A set that ended the last match is finished, although the fresh match
    // has no answers yet: serving its last question again asked it twice.
    if (groupId && (previousItem.passage!.questionIndex ?? 1) > 1 && !previousAnswered && progress.history[0]?.id !== previousItem.id
        && predecessors.some((predecessor) => predecessor?.passage?.groupId === groupId
          && (predecessor.passage.questionIndex ?? 1) === (previousItem.passage!.questionIndex ?? 1) - 1)) {
      return makeQuestion(previousItem, previousItem.passage!.kind === "listening" ? "part34" : "reading7");
    }
  }

  // Exclusion window for every draw below (revenge, blueprint, mixed,
  // single-mode): `recent` plus this match's answers and the round on
  // screen. `recent` alone can be truncated or stale in an imported /
  // legacy save, and a mate of an answer from earlier in this match (or
  // of the unanswered round a filter change is redrawing) would leak
  // exactly like a mate of a recent item. `hardIds` are the questions
  // whose feedback was just shown or is on screen now: pool-exhaustion
  // fallbacks may relax the wider window, never these.
  const roundId = progress.round?.question.id;
  const lastAnswerId = progress.matchRun.answers.at(-1)?.id;
  const exclusionIds = [...new Set([...previous,
    ...progress.matchRun.answers.map((answer) => answer.id).reverse(),
    ...(roundId ? [roundId] : [])])];
  const hardIds = [...new Set([previous[0], roundId, lastAnswerId]
    .filter((id): id is string => !!id))];

  if (mode === "revenge") {
    const recent = new Set(previous);
    const allMistakes = (revengeIds ?? Object.keys(progress.mistakes)).filter((id) => Object.hasOwn(progress.mistakes, id))
      .map((id) => ITEM_BY_ID.get(id)!).filter(Boolean);
    // Missed texts wait for the warm-up and the reading mode, unless reading
    // is the weakness the player asked for or all there is to go over.
    const quick = allMistakes.filter((item) => item.passage?.kind !== "reading");
    const short = !articlesOpen(progress) && !queue.weaknessLabel && quick.length > 0;
    const mistakeItems = short ? quick : allMistakes;
    // Historical weakness can outlive the mistake notebook: once every
    // current mistake is cleared, the profile still offers weakness drills,
    // so fall back to the diagnosed labels instead of an empty queue.
    const diagnosed = queue.weaknessLabel
      ? [queue.weaknessLabel]
      : mistakeItems.length
        ? [...new Set(mistakeItems.flatMap(weaknessLabels))]
        : weaknessDiagnosis(progress).slice(0, 3).map(({ label }) => label);
    // Similar-question revenge should train the failed skill, not merely
    // the same broad topic; topic-only matching stays as the fallback when
    // a mistake carries no specific label.
    const specific = diagnosed.filter((label) => !label.startsWith("主題："));
    const weakLabels = new Set(specific.length ? specific : diagnosed);
    // Similar drills come from the live bank only: scanning ITEM_BY_ID
    // resurrects archived legacy items for players who never owned them.
    // The mistake items themselves may be archived and stay drillable.
    const part6Drill = queue.weaknessLabel === "題型：Part 6 情境填空" || queue.weaknessLabel?.startsWith("題型：Part 6・");
    // A targeted weakness drill stays on that label: unrelated notebook
    // mistakes wait for the general revenge queue.
    const targetedMistakes = queue.weaknessLabel
      ? mistakeItems.filter((item) => weaknessLabels(item).includes(queue.weaknessLabel!))
      : mistakeItems;
    const answeredThisMatch = new Set(progress.matchRun.answers.map((answer) => answer.id));
    // Set order inside revenge: serving a companion mistake cold before
    // its earlier set-mate (also a targeted mistake) exposes that
    // mate's answer through the companion's stem/options/feedback note,
    // then asks the mate later in the same match. The earlier mate goes
    // first and the companion follows through the continuation above.
    const orderedMistakes = targetedMistakes.filter((item) => {
      if (!item.passage || (item.passage.questionIndex ?? 1) <= 1) return true;
      return !targetedMistakes.some((mate) => mate.passage?.groupId === item.passage!.groupId
        && (mate.passage?.questionIndex ?? 1) < (item.passage!.questionIndex ?? 1)
        && !answeredThisMatch.has(mate.id));
    });
    const targetedGroups = new Set(targetedMistakes
      .map((item) => item.passage?.groupId).filter(Boolean));
    const recentSeen = seenKeys(exclusionIds);
    const similar = [...ITEM_BY_ID.values()].filter((item) => !item.archived && !extended(item) && !(item.id in progress.mistakes)
      && !(short && item.passage?.kind === "reading") && !READS_ITEMS.includes(item)
      // Similar drills must not re-serve what was just seen (same ID, same
      // headword in another bank, its confusable mate, or a set-mate whose
      // reveal leaked it): the 85-point recent penalty was outweighed by
      // the weakness bonus, so a drill could open with the question
      // answered a minute ago -- or with the mate its feedback just
      // taught. Actual targeted mistakes keep their exemption below,
      // except the just-revealed questions.
      && !recent.has(item.id)
      && !blockedBySeen(item, recentSeen)
      && !(item.passage?.groupId && recentSeen.groups.has(item.passage.groupId))
      // A companion question must never enter cold through similar-drill
      // revenge: its set text/explanation may already have been revealed
      // after Q1, turning it into a memory test. Actual Q2 mistakes stay
      // drillable through targetedMistakes above. The set-mate of a
      // targeted mistake is likewise excluded from similar drills: after
      // a cold companion's feedback note, re-asking its Q1 as a "similar"
      // question tests the note, not comprehension.
      && (!item.passage || ((item.passage.questionIndex ?? 1) === 1
        && !targetedGroups.has(item.passage.groupId)))
      && setFits(item)
      && (!part6Drill || item.part === 6)
      && weaknessLabels(item).some((label) => weakLabels.has(label)));
    const filteredSimilar = similar
      .filter((item) => fitsDifficulty(item, difficulty) && matchesTopic(item, topic));
    // Similar drills stay inside the player's level window, but the
    // actual mistake items are always eligible: level-windowing them out
    // meant a low-MMR player who missed one hard item could play a full
    // revenge match without ever seeing the question they came to fix.
    // The window is a hard cap for similar drills, not a preference:
    // levelWindow's full-pool fallback let the weakness/Part 6 bonuses
    // pull a same-label question several tiers away into a niche drill.
    // A drill with no same-level similar question serves its targeted
    // mistakes only (or reports no question) instead of jumping tiers.
    // Similar drills keep to the rank as well; its own misses may be from anywhere.
    const { low, high } = rankRange(progress, formOf(progress));
    const level = clamp(progress.mmr, low, high);
    const windowedSimilar = difficulty === "auto"
      ? levelWindow(filteredSimilar.filter((item) => itemMmr(item) <= high), level)
        // 380 MMR is roughly one rank band; the old 520 cap let a
        // "same-level" weakness drill land more than a full tier away.
        .filter((item) => Math.abs(itemMmr(item) - level) <= 380)
      : filteredSimilar;
    const pool = (difficulty === "auto"
      ? [...orderedMistakes, ...windowedSimilar]
      : [...orderedMistakes.filter((item) => fitsDifficulty(item, difficulty) && matchesTopic(item, topic)), ...filteredSimilar])
      .filter(setFits);
    // One serving per question per match: the recent penalty alone let
    // the mistake bonus re-serve a just-answered item back-to-back,
    // which tests memory of the feedback just shown. A tiny drill whose
    // pool is exhausted reports no question (the empty panel offers the
    // mixed queue) instead of repeating an item answered minutes ago in
    // this same match.
    // Never re-ask a question whose feedback was just shown, its headword
    // in another bank, or its confusable mate: a one-mistake revenge
    // replay opened with that exact item and tested memory of the
    // reveal, and clearing the notebook then took no retention at all.
    // The mate block spans the whole exclusion window, not only the
    // previous question -- ensure answered three questions ago still
    // leaks assure now -- so a two-mistake ensure/assure drill serves
    // one half, then reports no question until the window clears,
    // rather than handing over the other half. A set-mate of a recent
    // question is likewise already leaked.
    // One exemption: a targeted mistake that is itself in the window
    // from an earlier match may repeat (the 85-point penalty below still
    // applies); it is blocked only by what *other* seen items reveal,
    // never by its own headword. The just-revealed questions get no
    // exemption.
    const exclusionSet = new Set(exclusionIds);
    const eligible = pool.filter((item) => {
      if (answeredThisMatch.has(item.id) || hardIds.includes(item.id)) return false;
      if (item.passage?.groupId && recentSeen.groups.has(item.passage.groupId)) return false;
      const seen = exclusionSet.has(item.id)
        ? seenKeys(exclusionIds.filter((id) => id !== item.id)) : recentSeen;
      return !blockedBySeen(item, seen);
    });
    const scores = weaknessScores(progress);
    const grammarWeakness = queue.weaknessLabel?.startsWith("文法：")
      ? queue.weaknessLabel.slice(3) : null;
    const part6Answered = grammarWeakness ? progress.matchRun.answers.filter((answer) => {
      const answered = ITEM_BY_ID.get(answer.id);
      return answered?.part === 6 && answered.zh === grammarWeakness;
    }).length : 0;
    const item = nearest(eligible, (entry) =>
      (recent.has(entry.id) ? 85 : 0)
      // Similar drills are hard-capped to the level window above; keep an
      // MMR term in the ranking so the weakness bonus still prefers the
      // closest level inside that window. Similar drills use
      // the full coefficient: at 0.35 the weakness (<=90) and Part 6 (95)
      // bonuses were worth ~260 MMR of level distance, so a same-label
      // question several tiers away could beat a same-level one. Actual
      // mistake items use 0.35 capped at 160: uncapped, a tier-6 mistake
      // missed by a low-MMR player in a 990 mock (distance ~2000) priced
      // at ~700-260 and never surfaced in its own revenge match.
      + (difficulty === "auto" ? entry.id in progress.mistakes
        ? Math.min(160, Math.abs(itemMmr(entry) - progress.mmr) * 0.35)
        : Math.abs(itemMmr(entry) - level) : 0)
      + (entry.id in progress.mistakes ? progress.mistakes[entry.id] * 40 - 260 : 0)
      // A grammar-point weakness aggregates Part 5 + Part 6, but the Part 5
      // pool is far larger, so nearest-level picking starved the Part 6
      // context-reading half of the drill. A modest Part 6 bonus keeps
      // both halves in rotation without leaving the level window.
      + (grammarWeakness && entry.part === 6 && entry.zh === grammarWeakness
        ? part6Answered === 0 ? -95 : part6Answered === 1 ? -45 : 0 : 0)
      - weaknessWeight(scores, entry));
    if (!item) return null;
    const modes: readonly QuestionMode[] = item.passage ? [item.passage.kind === "listening" ? "part34" : "reading7"]
      : item.part2 ? ["part2"] : item.paraphrase ? ["paraphrase"] : item.wordSkill ? ["wordSkill"]
      : item.part ? [item.part === 6 ? "cloze" : "grammar"]
      : item.archived ? QUESTION_MODES.filter((value) => !!questionPrompt(item, value))
        : item.phrase ? ["enZh"] : ["enZh", "zhEn"];
    // A vocabulary mistake is directional: missing zhEn (production) and
    // then being retested enZh (recognition) -- chosen at random here --
    // let the easier direction clear the notebook without ever
    // demonstrating the failed one. Retest the direction most recently
    // missed (history keeps the last 30 answers; aged-out misses fall
    // back to the random pick). itemAfterAnswer applies the same rule
    // to clearing, so a lucky opposite-direction answer elsewhere does
    // not count toward the two-correct exit either.
    const missedMode = progress.history.find((entry) =>
      entry.id === item.id && !entry.correct && (entry.mode === "enZh" || entry.mode === "zhEn"))?.mode;
    const mode = missedMode && modes.includes(missedMode)
      ? missedMode : modes[Math.floor(Math.random() * modes.length)];
    return makeQuestion(item, mode);
  }

  if (villageMatch(progress) && !blueprintActive) {
    const question = villageQuestion(progress, exclusionIds, hardIds);
    if (question) return question;
  }

  const blueprint = blueprintActive ? mockBlueprintMode(progress) : null;
  // Picking a question type by hand, or the 990 mock, still serves everything.
  const quick = !blueprint && mode === "mixed" && !articlesOpen(progress);
  const range = !blueprint && difficulty === "auto" ? rankRange(progress, formOf(progress)) : undefined;
  const turn = blueprint ?? (mode === "mixed" ? (quick ? SHORT_MODES : MIXED_MODES)[progress.mixedIndex] : mode);
  const firstMode = mode === "mixed" && range && topic === "all"
    ? restocked(turn, progress, item => inRange(range)(item) && !(quick && wordy(item))) : turn;
  // A blueprint slot has no cross-section fallback: swapping in another mode
  // when its pool is filtered empty would break the fixed composition.
  const modes = blueprint ? [blueprint] as const
    : mode === "mixed" ? [firstMode, isSentence(firstMode) ? "enZh" : "grammar"] as const : [firstMode];
  const boost = progress.streak >= 3 ? 70 + Math.min(progress.streak - 3, 3) * 25 : 0;
  const mmr = clamp(Math.max(550, progress.mmr) + boost + progress.momentum * 45, MMR_MIN, MMR_MAX);
  // The mock forces auto difficulty / all topics when switched on, but the
  // filters can still be changed afterwards. For a blueprint slot, relax
  // topic, then difficulty, before giving up, so the section is guaranteed
  // as long as its bank is non-empty.
  // Out of the village, half the word turns ask for a whole everyday sentence
  // until the bank's own sentences are in reach.
  if (quick && range && firstMode === "enZh" && topic === "all" && range.high < SENTENCES_UNTIL && Math.random() < .5) {
    const asked = new Set(exclusionIds);
    const fresh = fewest(BRIDGE_SENTENCES.filter(item => !asked.has(item.id) && inRange(range)(item)), progress);
    const target = clamp(progress.abilities.vocab.rating - cushion(progress.abilities.vocab.rating, 0), range.low, range.high);
    const item = nearest(fresh, one => Math.abs(itemMmr(one) - target));
    if (item) return makeQuestion(item, "enZh");
  }
  const attempts: Queue[] = blueprint
    ? [queue, { ...queue, topic: "all" }, { ...queue, topic: "all", difficulty: "auto" }]
    : [queue];
  // The rank first. Only when a hand-picked filter leaves too little there do
  // the closest questions from the ranks around it join in.
  for (const strict of range ? [true, false] : [false]) for (const attempt of attempts) {
    for (const candidateMode of modes) {
      const bank = bankOf(candidateMode);
      const answeredThisMatch = new Set(progress.matchRun.answers.map((answer) => answer.id));
      if (!blueprint && attempt.difficulty === "auto" && (candidateMode === "part34" || candidateMode === "reading7") && longTurn(progress)) {
        const long = bank.filter(item => item.passage!.long && (item.passage!.questionIndex ?? 1) === 1 && unreadSet(progress)(item)
          && setFits(item) && matchesTopic(item, attempt.topic));
        const skill = progress.abilities[abilityFor(candidateMode)].rating;
        const allowed = range ? long.filter(item => topMmr(item) <= range.high) : long;
        const near = allowed.filter(item => itemMmr(item) <= skill + 60);
        const [set] = shuffled(fewest(near.length ? near : allowed, progress));
        if (set) return makeQuestion(set, candidateMode);
      }
      if (!blueprint && attempt.difficulty === "auto" && candidateMode === "reading7" && mediumTurn(progress)) {
        const skill = progress.abilities.reading.rating;
        // Never far above the reader: only the length is meant to be new.
        const near = bank.filter(item => item.passage!.medium && (item.passage!.questionIndex ?? 1) === 1 && unreadSet(progress)(item)
          && setFits(item) && matchesTopic(item, attempt.topic) && itemMmr(item) <= skill + 90 && topMmr(item) <= (range?.high ?? MMR_MAX));
        const close = near.filter(item => itemMmr(item) >= skill - 380);
        const [set] = shuffled(fewest(close.length ? close : near, progress));
        if (set) return makeQuestion(set, candidateMode);
      }
      const pool = bank.filter((item) =>
        (!strict || inRange(range!)(item)) && !extended(item) && !(quick && wordy(item)) &&
        // The first bank tier, still held by older saves, is not a beginner's
        // choice; starters only join it for someone near the bottom.
        (typeof attempt.difficulty !== "number" || !isStarter(item) || progress.mmr < 660) &&
        // One serving per question per match in every queue, not only
        // revenge: a niche filter (tier + topic + grammar point) has a
        // pool smaller than a match, and the recent penalty alone let
        // chooseRanked re-serve an item answered earlier in this match.
        !answeredThisMatch.has(item.id) &&
        // Passage sets start at question 1; companions enter only through
        // the continuation above, never as a cold first question.
        (!item.passage || (item.passage.questionIndex ?? 1) === 1) &&
        setFits(item) &&
        // Blueprint slots cannot serve the companion next without breaking
        // the fixed composition, so they draw singleton sets only; a
        // multi-question Q1 there would either leak Q2 or defer its
        // explanation forever.
        (!blueprint || !item.passage || (item.passage.questionCount ?? 1) === 1) &&
        // A 990 mock must actually draw 990-depth items (tier 6, the
        // 950-990 training band), whatever the player's MMR. Tier 5 is
        // the 860-945 band: drawing it for a low-MMR player and then
        // reporting "close to the 990 target" overstated the result.
        (!blueprint || item.tier === 6) &&
        fitsDifficulty(item, attempt.difficulty) && matchesTopic(item, attempt.topic) &&
        // Blueprint slots are Part 5 grammar and Part 6 cloze specifically:
        // the soft part penalty in chooseRanked let a same-level Part 6
        // item fill the grammar slot (and vice versa), so a "990 mock"
        // could contain no Part 5 or no Part 6 at all.
        (!blueprint || candidateMode !== "grammar" || item.part === 5) &&
        (!blueprint || candidateMode !== "cloze" || item.part === 6) &&
        ((mode !== "grammar" && mode !== "cloze") || !grammarCat || grammarCat === "all" || item.zh === grammarCat),
      );
      if (strict && mode !== "mixed" && pool.length < 12) continue;
      const item = chooseRanked(pool, candidateMode, attempt, mmr, exclusionIds, blueprint ? undefined : progress, !blueprint && attempt.difficulty === "auto", hardIds, range);
      // In-code blueprint guard, independent of the pool filters above:
      // a blueprint slot must never return a below-tier, multi-question
      // or wrong-part item even if a future pool change lets one through.
      // Weakness weighting is already disabled for blueprint slots by
      // passing no progress to chooseRanked.
      if (item && blueprint && (item.tier !== 6
        || (item.passage && (item.passage.questionCount ?? 1) > 1)
        || (candidateMode === "grammar" && item.part !== 5)
        || (candidateMode === "cloze" && item.part !== 6))) continue;
      if (item) return makeQuestion(item, candidateMode);
    }
  }
  return null;
}

const SHORT_FROM = 380;
// One village question: a taught word, a phrase built from known words, or a
// normal draw in the format this slot asks for.
function villageQuestion(p: Progress, exclusionIds: string[], hardIds: string[]): Challenge | null {
  const answered = new Set(p.matchRun.answers.map(answer => answer.id));
  const excluded = new Set([...exclusionIds, ...answered]);
  // Bringing a word back on purpose is a review, and is labelled as one.
  const again = (question: Challenge): Challenge => p.items[question.id]?.total ? { ...question, tag: "review" } : question;
  const range = rankRange(p);
  let slot = villageSlot(p);
  if (slot === "taught") {
    const left = (p.matchRun.lesson ?? []).filter(id => !answered.has(id)).flatMap(id => ITEM_BY_ID.get(id) ?? []);
    // The last taught word is asked the other way round once the player has
    // some footing: see the Chinese, pick the English.
    if (left.length) return again(left.length === 1 && p.mmr >= 470 ? makeQuestion(left[0], "zhEn")
      : makeQuestion(left[0], "enZh", taughtView(p, left.length)));
    slot = "enZh";
  }
  if (slot === "recall") {
    const item = pickRecall(p, excluded);
    if (item) return again(makeQuestion(item, (p.items[item.id]?.run ?? 0) > 0 ? "zhEn" : "enZh"));
    slot = "phrase";
  }
  if (slot === "sound") {
    const item = pickRecall(p, excluded);
    if (item) return again(makeQuestion(item, "enZh", p.muted ? "picture" : "sound"));
    slot = "phrase";
  }
  if (slot === "phrase" || slot === "sentence") {
    // Phrases run out first here. A new one of the other kind, then a new short
    // question once those have joined in, then a new word, before a known phrase.
    const picks = [slot, slot === "phrase" ? "sentence" : "phrase"].flatMap(kind => pickPhrase(p, kind as "phrase" | "sentence", itemMmr, excluded, range.high) ?? []);
    const unseen = picks.find(item => !p.items[item.id]?.total);
    const other = !unseen && [...(p.mmr >= SHORT_FROM ? shuffled(["grammar", "wordSkill", "paraphrase"] as const) : []), "enZh" as const]
      .find(mode => bankOf(mode).some(item => item.tier === 1 && itemMmr(item) <= range.high && !p.items[item.id]?.total && !excluded.has(item.id)));
    const item = unseen ?? (other ? undefined : picks[0]);
    if (item) return makeQuestion(item, "enZh");
    slot = other || "enZh";
  }
  const lesson = new Set(p.matchRun.lesson);
  const pool = bankOf(slot).filter(item => item.tier === 1 && itemMmr(item) <= range.high && !answered.has(item.id) && !lesson.has(item.id)
    && (!item.passage || (item.passage.questionCount ?? 1) === 1));
  const item = chooseRanked(pool, slot, p.queue, p.mmr, exclusionIds, p, true, hardIds, { ...range, low: 0 });
  return item ? makeQuestion(item, item.part ? (item.part === 6 ? "cloze" : "grammar") : slot) : null;
}

// --- Passing on a text (V2.27) ---------------------------------------------
// A text in a master match is a chance for extra LP, never a chore: it can be
// swapped for a short question at no cost, and the rest of the match is short
// too. Exam conditions keep every question as drawn.
export const READING_LP = 4;
export const MAX_READING_LP = 12;
const bonusMatch = (p: Progress) => p.queue.mode === "mixed" && p.rank.step >= MASTER_STEP && !duelMockMode(p);
export function canSkipArticle(p: Progress) {
  const { round } = p;
  return !!round && !round.feedback && round.question.mode === "reading7" && !p.timedMode && articlesOpen(p) && bonusMatch(p)
    && (ITEM_BY_ID.get(round.question.id)?.passage?.questionIndex ?? 1) === 1;
}
export function skipArticle(p: Progress): Progress {
  if (!canSkipArticle(p)) return p;
  const next = { ...p, matchRun: { ...p.matchRun, shortOnly: true } };
  const question = rankedQuestion(next, next.queue);
  if (!question) return p;
  return { ...next, round: { question, feedback: null, startedAt: null, timedFrom: null },
    recent: [question.id, ...p.recent.filter(id => id !== question.id)].slice(0, 12) };
}
// Extra LP for the reading questions answered right in this match.
export function readingLp(p: Progress) {
  if (!bonusMatch(p)) return 0;
  return Math.min(MAX_READING_LP, READING_LP * p.matchRun.answers.filter(answer => answer.correct && answer.mode === "reading7").length);
}

export function enqueue(progress: Progress, queue = progress.queue): Progress {
  if (!progress.matchRun.answers.length) {
    const { village: _, theme: _theme, lesson, lessonDone, ...run } = progress.matchRun;
    progress = { ...progress, matchRun: { ...run, length: progress.mockMode ? 7 : progress.duelLength ?? 7 } };
    if (entersVillage(progress, queue)) {
      // Redrawing before the first answer keeps the words already on screen.
      const theme = currentTheme(progress);
      const words = lesson?.length ? lesson
        : pickLesson(progress, itemMmr, (item, taken) => blockedBySeen(item, seenKeys(taken)), theme?.words, rankRange(progress).high);
      progress = { ...progress, queue, matchRun: { ...progress.matchRun, village: true, ...(theme && { theme: theme.id }), lesson: words, ...(lesson?.length && lessonDone ? { lessonDone } : {}) } };
    }
  }
  const question = rankedQuestion(progress, queue);
  // Lock the duel opponent when a fresh match is queued; a locked opponent
  // from an in-progress match (including one restored from a save) is kept.
  const matchRun = progress.matchRun.answers.length === 0
    ? { ...progress.matchRun, mock: undefined,
        // A 990 mock is only valid when the whole match runs the blueprint
        // from question one; enabling it mid-match must not relabel earlier
        // untimed low-tier answers as a mock result.
        mockValid: !!progress.mockMode && queue.mode === "mixed" && queue.difficulty === "auto" && queue.topic === "all",
        nonce: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`,
        opponentId: opponentFor({ ...progress, matchRun: { ...progress.matchRun, opponentId: undefined } }).id }
    : progress.matchRun.opponentId ? progress.matchRun
    : { ...progress.matchRun, opponentId: opponentFor(progress).id };
  return {
    ...progress, queue, matchRun,
    round: question ? { question, feedback: null, startedAt: null, timedFrom: null } : null,
    recent: question ? [question.id, ...progress.recent.filter((id) => id !== question.id)].slice(0, 12) : progress.recent,
  };
}

const START_PROBE = 650;
export const PLACEMENT_GOLD = 200;
// What a player can say about themselves before the first question. It sets
// where the run starts and is weighed into the first estimate, so the same
// ten answers can land a division or two apart. Play corrects it from there.
export const SELF_LEVELS = [
  { rating: VILLAGE_START, label: "幾乎不會", hint: "從零開始，看圖學單字，先教再考", village: true },
  { rating: 560, label: "剛起步", hint: "大約國中程度，基本單字還不太熟", village: false },
  { rating: 950, label: "看得懂簡單英文", hint: "大約多益 400–600", village: false },
  { rating: 1500, label: "工作上用得到", hint: "大約多益 600–800", village: false },
  { rating: 2050, label: "相當熟練", hint: "多益 800 以上", village: false },
] as const;
// Placement may ask below the lowest rank to tell a true beginner apart from
// someone in iron. The estimate itself still ends inside the ladder.
export const PROBE_MIN = 200;

function estimateAbility(answers: PlacementAnswer[], prior?: number) {
  // Posterior mean on a grid. Integrate past the playable endpoints
  // to avoid pulling beginner and expert estimates toward the middle.
  const outcomes = answers.map(a => ({ difficulty: itemMmr(ITEM_BY_ID.get(a.id)!), correct: a.correct }));
  const [center, spread] = prior === undefined ? [1400, 1000] : [prior, 620];
  let mass = 0, moment = 0;
  for (let theta = -200; theta <= 3300; theta += 10) {
    let weight = Math.exp(-.5 * ((theta - center) / spread) ** 2);
    for (const { difficulty, correct } of outcomes) {
      const probability = successProbability(theta, difficulty);
      weight *= correct ? probability : 1 - probability;
    }
    mass += weight;
    moment += weight * theta;
  }
  return clamp(Math.round(moment / mass), MMR_MIN, MMR_MAX);
}

// Placement must not re-ask what ranked just showed (including the
// unanswered round on screen, whose answer placement feedback would
// hand over before the player returns to it), and vice versa below.
function placementExclusions(progress?: Progress): string[] {
  if (!progress) return [];
  // History joins recent/round/match: an imported save can carry a
  // truncated `recent` while its last 30 answers (with feedback already
  // seen) still sit in history, and a probe redrawn from there measures
  // memory of the reveal, not ability. Order matters only at the head:
  // the round on screen, the latest draw and the last match answer come
  // first, because placementQuestion's pool-exhaustion fallback treats
  // the first entries as just-revealed and never relaxes their mates.
  const hardFirst = [progress.round?.question.id, progress.recent[0],
    progress.matchRun.answers.at(-1)?.id];
  return [...new Set([...hardFirst,
    ...progress.recent,
    ...progress.matchRun.answers.map((answer) => answer.id).reverse(),
    ...progress.history.map((answer) => answer.id)]
    .filter((id): id is string => !!id))];
}

const placementBanks = {
  enZh: WORDS, zhEn: WORDS, grammar: GRAMMAR_ITEMS, cloze: GRAMMAR_ITEMS,
  wordSkill: WORD_SKILL_ITEMS, reading7: READING7_ITEMS, paraphrase: PARAPHRASE_ITEMS,
  part2: PART2_ITEMS, part34: LISTENING34_ITEMS,
};

function advancedProbe(item: StudyItem) {
  return item.tier >= 3 && (item.cefr === "B2" || item.cefr === "C1");
}

function placementQuestion(probe: number, answers: PlacementAnswer[], progress?: Progress): Challenge {
  const exclude = placementExclusions(progress);
  const slot = PLACEMENT_MODES[answers.length];
  const mode = progress?.muted && slot === "part2" ? "grammar"
    : progress?.muted && slot === "part34" ? "paraphrase" : slot;
  const seenIds = [...answers.map(({ id }) => id), ...exclude];
  const seen = new Set(seenIds);
  // Same headword or confusable mate, different bank/ID: a vocab probe's
  // feedback reveals the meaning (and, for a confusable, teaches its
  // mate), so a later word-skill/grammar probe on that term or mate (or
  // on the ranked question just seen, via `exclude`) would measure
  // memory of the reveal, not ability.
  const seenAll = seenKeys(seenIds);
  const categoryCounts = new Map<string, number>();
  for (const { id } of answers) {
    const item = ITEM_BY_ID.get(id)!;
    if (item.part) categoryCounts.set(item.zh, (categoryCounts.get(item.zh) ?? 0) + 1);
  }
  const part = preferredPart(mode);
  // Filter before nearest-neighbour fallback so relaxing recency never
  // admits a passage fragment or a B1 question at an advanced probe.
  const bank = placementBanks[mode].filter(item => {
    if (item.passage?.groupId || (item.passage?.questionCount ?? 1) > 1) return false;
    if (probe >= TIER_RATINGS[6][0] && item.tier !== 6) return false;
    if (item.tier < 3) return probe < TIER_RATINGS[3][0];
    if (!advancedProbe(item)) return false;
    return mode !== "enZh" ||
      ["商務合約", "財務金融", "人資管理", "行銷營運", "職場辦公"].includes(item.topic);
  });
  const distance = (entry: StudyItem) =>
    Math.abs(itemMmr(entry) - probe) + (part && entry.part !== part ? 90 : 0)
      + (entry.part ? (categoryCounts.get(entry.zh) ?? 0) * 85 : 0);
  // Tiered fallback, mirroring chooseRanked: first block mates of the
  // whole exclusion window; if that ever emptied the bank, relax to the
  // just-revealed questions only (last probe answer + the hard head of
  // `exclude`), then to repeating an older seen item. The just-revealed
  // mate is never served. Placement has no empty state to return, and
  // with real banks (hundreds of items vs a handful of mates) the first
  // tier always has candidates; the final nearest() is unreachable
  // unless a bank shrinks to a single confusable group.
  const hardIds = [answers.at(-1)?.id, ...exclude.slice(0, 3)]
    .filter((id): id is string => !!id);
  const hardSeen = seenKeys(hardIds);
  const pick = (blocked: SeenKeys, excludeSeen: boolean) => nearest(
    levelWindow(bank.filter((item) => !hardIds.includes(item.id)
      && (!excludeSeen || !seen.has(item.id)) && !blockedBySeen(item, blocked)), probe),
    distance);
  const item = pick(seenAll, true) ?? pick(hardSeen, true) ?? pick(hardSeen, false)
    ?? nearest(bank, distance)!;
  return makeQuestion(item, mode);
}

export function startPlacement(progress?: Progress, prior?: number): PlacementRun {
  // Open a little below the stated level, so the first answer feels good.
  const probe = prior === undefined ? START_PROBE : Math.max(PROBE_MIN, prior - 200);
  return { ...(prior === undefined ? {} : { prior }), startedAt: Date.now(), probe, answers: [], question: placementQuestion(probe, [], progress), picked: null };
}

// A save can hold a placement run and a ranked round at once (import,
// cross-tab sync, legacy state) even though the UI never starts one
// during the other. Either side can then contaminate the other: the
// probe may be the ranked question on screen (or one just answered,
// whose feedback already revealed it), and the ranked question may be
// an item placement already answered. Repair by redrawing only the
// contaminated, still-unanswered side; answered feedback is never
// redrawn. Called on parse (load/sync/import) and on every App commit,
// so contamination created while a formal match finishes ahead of a
// waiting placement run is repaired before placement is reachable.
export function repairPlacementOverlap(progress: Progress): Progress {
  // Shared by load, import, cross-tab sync and every local update. Preserve
  // the opponent, match nonce and all previously scored answers.
  if (progress.muted && progress.round && !progress.round.feedback && requiresListening(progress.round.question)) {
    const question = silentQuestion(progress, progress.recent);
    progress = { ...progress, recent: [question.id, ...progress.recent.slice(1)],
      round: { question, feedback: null, startedAt: null, timedFrom: null } };
  }
  const active = progress.active;
  if (!active) return progress;
  let next = progress;
  const roundItem = next.round && !next.round.feedback
    ? ITEM_BY_ID.get(next.round.question.id) : undefined;
  if (roundItem && next.matchRun.answers.length < matchLength(next) && active.answers.length) {
    const answeredIds = active.answers.map((answer) => answer.id);
    // Contamination includes the confusable mate: a placement probe on
    // ensure whose feedback taught assure must not leave an assure round
    // waiting to be answered (and vice versa below).
    if (answeredIds.includes(roundItem.id) || blockedBySeen(roundItem, seenKeys(answeredIds))) {
      // Placement answers join `recent` (as they do when placement
      // completes) so the redraw -- and later draws -- cannot serve
      // another just-revealed probe item either.
      next = enqueue({ ...next,
        recent: [...answeredIds].reverse().concat(next.recent)
          .filter((id, index, all) => all.indexOf(id) === index).slice(0, 12) });
    }
  }
  if (next.active && next.active.picked === null && next.active.answers.length < PLACEMENT_LENGTH) {
    const probeItem = ITEM_BY_ID.get(next.active.question.id);
    const seenIds = placementExclusions(next);
    if (probeItem && ((next.muted && requiresListening(next.active.question)) || seenIds.includes(probeItem.id)
        || blockedBySeen(probeItem, seenKeys(seenIds)))) {
      next = { ...next, active: { ...next.active,
        question: placementQuestion(next.active.probe, next.active.answers, next) } };
    }
  }
  return next;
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
  if (answer.mode === "enZh" || answer.mode === "zhEn" || answer.mode === "paraphrase" || (answer.mode === "wordSkill" && item?.wordSkill?.skill !== "文法弱點")) keys.push("vocabulary");
  if (answer.mode === "grammar" || answer.mode === "cloze" || (answer.mode === "wordSkill" && ["詞形變化", "文法弱點"].includes(item?.wordSkill?.skill ?? ""))) keys.push("grammar");
  if (item && item.topic !== "日常溝通" && item.topic !== "文法搭配") keys.push("workplace");
  if (answer.mode === "cloze" || answer.mode === "part34" || answer.mode === "reading7" || answer.mode === "wordSkill" || (answer.mode === "grammar" && item?.topic === "文法搭配")) keys.push("context");
  const next = { ...skills };
  for (const skill of keys) {
    next[skill] = { total: skills[skill].total + 1, wins: skills[skill].wins + Number(answer.correct) };
  }
  return next;
}

export function placementSkills(answers: PlacementAnswer[]) {
  return answers.reduce(countSkill, emptySkills());
}

function itemAfterAnswer(progress: Progress, question: Challenge, correct: boolean, at: number, ranked = false) {
  const id = question.id;
  const old = progress.items[id] ?? { wins: 0, total: 0, run: 0 };
  const item: ItemProgress = { ...old, wins: old.wins + Number(correct), total: old.total + 1, run: correct ? old.run + 1 : 0 };
  const mistakes = { ...progress.mistakes };
  if (!correct) {
    mistakes[id] = 0;
    if (item.srs) item.srs = { ...item.srs, due: at };
  } else if (id in mistakes) {
    // Vocabulary direction matters (see the revenge draw): recognising
    // enZh does not demonstrate the zhEn production that was missed, so
    // an opposite-direction correct answer neither advances nor resets
    // the two-correct exit. Only the enZh/zhEn pair is directional --
    // grammar/cloze serve the same exercise either way. History is the
    // pre-answer record here; a miss aged out of it clears normally.
    const missedMode = question.mode === "enZh" || question.mode === "zhEn"
      ? progress.history.find((entry) => entry.id === id && !entry.correct
          && (entry.mode === "enZh" || entry.mode === "zhEn"))?.mode
      : undefined;
    if (!missedMode || missedMode === question.mode) {
      if (mistakes[id] >= 1) delete mistakes[id];
      else mistakes[id] += 1;
    }
  }
  const skills = countSkill(progress.skills, { id, mode: question.mode, correct });
  const source = ITEM_BY_ID.get(id)!;
  const cat = source.part ? source.zh : undefined;
  const previous = cat ? progress.grammarCats[cat] : undefined;
  const grammarCats = cat && previous ? {
    ...progress.grammarCats, [cat]: { wins: previous.wins + Number(correct), total: previous.total + 1 },
  } : progress.grammarCats;
  const key = abilityFor(question.mode);
  const previousRating = progress.abilities[key].rating;
  // A cold start or an immediate retry carries less independent evidence.
  const repeat = !progress.lastStudyId || progress.lastStudyId === id;
  const drift = ranked ? surprise(progress) : 0;
  const surprised = Math.abs(drift) >= SURPRISE && (drift > 0) === correct;
  const settling = progress.placements.length > 0 && !progress.active && answersSincePlacement(progress) < SETTLING;
  const factor = (repeat ? 42 : SKILL_K * (surprised ? 1.9 : settling ? 1.35 : 1)) * (question.hinted ? HELPED : 1);
  const next = elo(previousRating, source, correct, factor);
  // An easy correct answer (or a hard miss) can round to zero on the integer scale.
  const rating = next === previousRating ? clamp(next + (correct ? 1 : -1), MMR_MIN, MMR_MAX) : next;
  // Skills are related: an unexpected result says something about all of them.
  const spill = repeat ? 0 : surprised ? .55 : settling ? .25 : 0;
  const learned = Object.fromEntries(abilities.map(other => [other, other === key ? estimate(rating)
    : spill ? estimate(clamp(Math.round(progress.abilities[other].rating + (rating - previousRating) * spill), MMR_MIN, MMR_MAX))
    : progress.abilities[other]])) as Progress["abilities"];
  const passage = source.passage;
  const doubleEnd = passage?.passage2 && passage.questionIndex === passage.questionCount
    && passage.groupId && ITEM_BY_ID.get(progress.lastStudyId)?.passage?.groupId === passage.groupId
    && progress.lastStudyId !== source.id;
  const talk = passage?.kind === "listening" && /^(Announcement|Speaker):/.test(passage.passage ?? "");
  return { items: { ...progress.items, [id]: item }, mistakes, skills, grammarCats,
    abilities: learned,
    levels: answered(progress, key, itemMmr(source), correct, !question.hinted && !progress.items[id]?.total, at),
    doubleSets: progress.doubleSets + Number(!!doubleEnd),
    talkCorrect: progress.talkCorrect + Number(correct && talk),
    ...reviewWeakPoint(progress, id, correct, at, question.tag === "review") };
}

export function scorePractice(p: Progress, q: Challenge & { card?: unknown }, correct: boolean, at: number, combo = 0): Progress {
  if (!q.card && q.practiceTurn !== undefined) {
    if (q.practiceTurn !== (p.practiceTurns ?? 0)) return p;
    const paid = Object.fromEntries(Object.entries(p.practicePaid ?? {}).filter(([, time]) => at - time < 600_000));
    if (!Object.hasOwn(paid, q.id)) {
      const practiceTurns = q.practiceTurn + 1;
      const reward = (correct ? 4 + (combo >= 3 ? 1 : 0) : 0) + (practiceTurns % 7 === 0 ? 5 : 0);
      p = { ...p, practiceTurns, practicePaid: { ...paid, [q.id]: at }, coins: (p.coins ?? 0) + reward };
    }
  }
  const activity = newActivity(p, at, q.tag === "review", combo);
  // The repeat cooldown limits coin rewards only. Count every accepted answer.
  p = { ...p, casualPlayed: (p.casualPlayed ?? 0) + 1, casualWins: (p.casualWins ?? 0) + Number(correct) };
  if (!q.card) return learningRewards({ ...p, ...activity, ...itemAfterAnswer(p, q, correct, at) }, at);
  // Personal cards have no calibrated difficulty. Assume an even match.
  const vocab = estimate(clamp(p.abilities.vocab.rating + (correct ? 21 : -21), MMR_MIN, MMR_MAX));
  return learningRewards({ ...p, ...activity, abilities: { ...p.abilities, vocab }, ...reviewWeakPoint(p, "custom:" + q.id, correct, at) }, at);
}

// 自由練習 itself. The campaign warm-up uses the same screen, and the reading mode
// the same scoring, but neither counts towards the rewards of this mode.
// A row of right answers is one sitting on questions the app picked. A set list
// of old mistakes, the player's own cards and a question seen in the last ten
// minutes do not add to it.
export function scoreDrill(p: Progress, q: Challenge & { card?: unknown }, correct: boolean, at: number, combo = 0, warmup = false, listed = false): Progress {
  const answered = scorePractice(p, q, correct, at, combo);
  if (answered === p || warmup) return answered;
  const seen = q.card || at - (p.practicePaid?.[q.id] ?? -Infinity) < 600_000;
  const before = combo > 1 && !listed ? p.records?.drillRun ?? 0 : 0;
  const drillRun = !correct || listed ? 0 : before + Number(!seen);
  const next = { ...answered, records: { ...answered.records, drillRun, drill: Math.max(answered.records?.drill ?? 0, drillRun) } };
  if (!correct) return next;
  const quests = next.quests.date === localDay(at) ? { ...next.quests, drills: (next.quests.drills ?? 0) + 1 } : next.quests;
  return learningRewards({ ...next, drillCorrect: (next.drillCorrect ?? 0) + 1, quests }, at);
}

// Listening limits must fit the advertised two-play budget at real TTS
// speed for the item actually drawn, not only the median item: the
// longest tier-6 Part 3/4 text (~71 words) needs ~57s for two plays at
// ~2.5 words/sec (rate 0.96), and the longest Part 2 (~54 spoken words
// with the masked options) ~43s, so fixed 60s/35s limits timed the
// player out during the second play the chip promised, with no
// answering time. Scale from the spoken word count above the floor;
// pace verdicts use the same limit as denominator, so a longer item
// getting more time does not inflate the pace reading. duel.ts mirrors
// this formula for AI timing/scoring -- keep the two in sync.
function listeningLimit(question: Challenge, floor: number) {
  const item = ITEM_BY_ID.get(question.id);
  const spoken = question.mode === "part34"
    ? `${item?.passage?.passage ?? ""} ${item?.passage?.question ?? ""}`
    : `${item?.part2?.question ?? ""} ${item?.part2?.answer ?? ""} ${item?.part2?.distractors.join(" ") ?? ""} Option A Option B Option C`;
  const words = spoken.split(/\s+/).filter(Boolean).length;
  const allowance = question.mode === "part34" ? 8_000 : 6_000;
  return Math.max(floor, Math.ceil((words * 2 / 2.5 * 1000 + allowance) / 1000) * 1000);
}

// A full-length text needs reading time on top of the usual answer time.
// Later questions of the set go back to a text already read.
export function longReadingMs(item?: StudyItem) {
  const passage = item?.passage;
  if (!(passage?.long || passage?.medium) || passage.kind !== "reading") return 0;
  return (passage.questionIndex ?? 1) === 1 ? Math.ceil((passage.passage ?? "").split(/\s+/).length * .36) * 1000 : 15_000;
}

export function rankTimeLimit(question: Challenge, mockMode = false) {
  // 990 pace: short Part 5/vocab items must be decided quickly, while
  // listening keeps time for TTS playback and reading keeps scanning time.
  if (mockMode) {
    if (question.mode === "part34") return listeningLimit(question, 60_000);
    if (question.mode === "reading7") return 40_000;
    if (question.mode === "part2") return listeningLimit(question, 35_000);
    const item = ITEM_BY_ID.get(question.id);
    // Sentence insertion requires reading the whole context and four full
    // sentences; the 25s word-cloze pace would measure skimming, not cohesion.
    if (item?.zh === "Part 6 句子插入") return 35_000;
    return item?.part === 6 ? 25_000 : 15_000;
  }
  // Timed (non-mock) listening runs the same two-play, no-transcript
  // exam rules as the mock, so both listening modes need room for two
  // full TTS plays plus answering time, at the relaxed non-mock pace.
  if (question.mode === "part34") return listeningLimit(question, 65_000);
  if (question.mode === "reading7") return 45_000 + longReadingMs(ITEM_BY_ID.get(question.id));
  const item = ITEM_BY_ID.get(question.id);
  if (item?.zh === "Part 6 句子插入") return 45_000;
  return question.mode === "part2" ? listeningLimit(question, 35_000) : item?.part === 6 ? 25_000 : 20_000;
}
// The 990 summary label is earned by the answers actually played, not by
// the mockValid/mock snapshot alone: an imported or legacy snapshot can
// sit on seven off-blueprint or below-tier answers, and labelling that
// match a 990 mock (with a 990 pace verdict) misstates what was trained.
// Composition is a multiset (slot order may differ when a legacy set
// filled a slot early); either vocabulary direction fills the vocab slot.
export function isMockBlueprintMatch(answers: MatchAnswer[]) {
  if (answers.length !== MATCH_LENGTH) return false;
  const modes = answers.map((answer) => answer.mode === "zhEn" ? "enZh" : answer.mode).sort();
  const blueprint = [...MOCK_BLUEPRINT].sort();
  if (modes.some((mode, index) => mode !== blueprint[index])) return false;
  return answers.every((answer) => {
    const item = ITEM_BY_ID.get(answer.id);
    if (!item) return false;
    // Mode and item must agree, not only the mode multiset: an imported
    // snapshot could label tier-6 vocabulary items as part34/reading7
    // answers and earn the 990 label without any listening or reading.
    const modeMatches = answer.mode === "part2" ? !!item.part2
      : answer.mode === "part34" ? item.passage?.kind === "listening"
      : answer.mode === "reading7" ? item.passage?.kind === "reading"
      : answer.mode === "wordSkill" ? !!item.wordSkill
      : answer.mode === "grammar" ? item.part === 5
      : answer.mode === "cloze" ? item.part === 6
      : !item.part && !item.passage && !item.part2 && !item.paraphrase && !item.wordSkill;
    return modeMatches && item.tier === 6
      && (!item.passage || (item.passage.questionCount ?? 1) === 1);
  });
}
export function mockReport(answers: MatchAnswer[]) {
  if (!answers.length) return null;
  const groups = [
    { label: "聽力", modes: ["part2", "part34"] },
    { label: "閱讀", modes: ["reading7", "paraphrase"] },
    { label: "文法", modes: ["grammar", "cloze", "wordSkill"] },
    { label: "字彙", modes: ["enZh", "zhEn"] },
  ] as const;
  const sections = groups.map(({ label, modes }) => {
    const rows = answers.filter((answer) => (modes as readonly string[]).includes(answer.mode));
    return {
      label, total: rows.length, wins: rows.filter((answer) => answer.correct).length,
      pace: rows.length ? rows.reduce((sum, answer) => sum + answer.responseMs / rankTimeLimit({ id: answer.id, mode: answer.mode, options: [], answer: "" }, true), 0) / rows.length : 0,
    };
  }).filter((section) => section.total > 0);
  const accuracy = answers.filter((answer) => answer.correct).length / answers.length;
  const pace = sections.reduce((sum, section) => sum + section.pace * section.total, 0) / answers.length;
  const weakest = [...sections].sort((a, b) => a.wins / a.total - b.wins / b.total || b.pace - a.pace)[0];
  const weakestAccuracy = weakest.wins / weakest.total;
  // Seven questions cannot certify a 990 pace: one miss in a two-question
  // section is noise, so the top verdict also needs every section clean
  // and the label below calls the result a rough estimate.
  const verdict = accuracy === 1 && pace <= 0.65 ? "本場全對且節奏接近 990 訓練目標"
    : accuracy >= 6 / 7 && pace <= 0.65 && weakestAccuracy >= 0.5 ? "準度與節奏接近 990 訓練目標"
    : accuracy >= 0.8 && pace <= 0.85 ? "接近高分節奏，先補最弱分項"
    : accuracy >= 0.65 ? "先提高準度，再壓縮作答時間" : "先回到同程度弱點專練";
  return { accuracy, pace, sections, weakest, verdict };
}
export function mockPaceLabel(answers: MatchAnswer[]) {
  const report = mockReport(answers);
  if (!report) return "";
  const detail = report.sections.map((section) =>
    `${section.label} ${section.wins}/${section.total}（節奏 ${Math.round(section.pace * 100)}%）`).join("・");
  // A perfect mock has no weakest section to drill; naming the slowest
  // clean section as a weakness teaches the wrong next step.
  const next = report.accuracy === 1
    ? "下一步維持限時節奏並輪換弱點專練"
    : `下一步專練${report.weakest.label}`;
  // Composition from the answers actually played, not the blueprint
  // constant: an imported/legacy mock snapshot can hold other modes, and
  // the fixed "聽力 2・閱讀 1・文法 3・字彙 1" then misstates the match.
  const composition = ["聽力", "閱讀", "文法", "字彙"].map((label) =>
    `${label} ${report.sections.find((section) => section.label === label)?.total ?? 0}`).join("・");
  return `990 模擬（${answers.length} 題粗估，組成：${composition}，非正式考試比例）：正確率 ${Math.round(report.accuracy * 100)}%・節奏 ${Math.round(report.pace * 100)}% 限時・${detail}。${report.verdict}；${next}（不保證滿分）`;
}

export function rankedDeadline(round: RankedRound | null, mockMode = false) {
  // A paused (backgrounded) round has no live deadline: background time must
  // never time the player out.
  return round?.timedFrom != null && !round.feedback && round.pausedAt == null
    ? round.timedFrom + rankTimeLimit(round.question, mockMode) : null;
}

// Freeze the round clock when the page is hidden. pausedAt is persisted with
// the round, so even if the OS kills the PWA while backgrounded, the next
// launch resumes with the same remaining time instead of an expired deadline.
export function pauseRankedClock(progress: Progress, at: number): Progress {
  const round = progress.round;
  if (!round || round.feedback || round.pausedAt != null) return progress;
  return { ...progress, round: { ...round, pausedAt: at } };
}

// Shift both clock anchors forward by the hidden span: the countdown keeps
// its remaining time and responseMs excludes background time entirely.
export function resumeRankedClock(progress: Progress, at: number): Progress {
  const round = progress.round;
  // Only the ranked tab runs the duel clock: resuming on foreground while
  // the player is reading their profile would restart the countdown (and
  // the response-time meter) behind another screen.
  if (!round || round.pausedAt == null || progress.tab !== "ranked") return progress;
  const shift = Math.max(0, at - round.pausedAt);
  return {
    ...progress,
    round: {
      ...round, pausedAt: null,
      startedAt: round.startedAt == null ? null : round.startedAt + shift,
      timedFrom: round.timedFrom == null ? null : round.timedFrom + shift,
    },
  };
}

export function startRankedClock(progress: Progress, at: number): Progress {
  const round = progress.round;
  if (!round || round.feedback || round.pausedAt != null || progress.tab !== "ranked" || lessonPending(progress.matchRun)) return progress;
  // Future anchors (device clock moved backwards, cross-device save)
  // would hold the countdown at full and push the deadline out by the
  // skew; clamp them to now so the limit is the limit.
  const startedAt = Math.min(round.startedAt ?? at, at);
  // Key the deadline off the match's mock snapshot, not the live toggle:
  // an imported/legacy mock (mockValid true, toggle off) otherwise got a
  // startedAt with no timedFrom, so the countdown never ran and the
  // "990 mock" question could be answered untimed.
  const rawTimedFrom = progress.timedMode || duelMockMode(progress) ? round.timedFrom ?? Math.max(at, startedAt) : null;
  const timedFrom = rawTimedFrom === null ? null : Math.min(rawTimedFrom, at);
  if (round.startedAt === startedAt && round.timedFrom === timedFrom) return progress;
  return { ...progress, round: { ...round, startedAt, timedFrom } };
}

export function scoreRanked(progress: Progress, option: number, at: number): Progress {
  const round = progress.round;
  // Never score while paused: a countdown tick racing the visibility change
  // must not turn background time into a timeout.
  if (!round || round.feedback || round.pausedAt != null || progress.matchRun.answers.length >= matchLength(progress)) return progress;
  const helped = !!round.hinted || !!progress.matchRun.lesson?.includes(round.question.id);
  const question = helped ? { ...round.question, hinted: true } : round.question;
  const deadline = progress.timedMode || duelMockMode(progress) ? rankedDeadline(round, duelMockMode(progress)) : null;
  const timedOut = deadline !== null && at >= deadline;
  if (!timedOut && (!Number.isInteger(option) || option < 0 || option >= question.options.length)) return progress;
  const picked = timedOut ? -1 : option;
  const answeredAt = timedOut ? deadline : at;
  // A round scored before its clock ever started (click racing the start
  // effect, restored save) has no measurable response time: credit the
  // full time limit instead of 0ms, which handed out max speed points and
  // the 2-second fast-answer achievement for free.
  // A future startedAt (device clock moved backwards, cross-device save
  // scored before startRankedClock's clamp effect ran) is the same
  // unmeasurable case: clamping the negative span to 0 credited max
  // speed points and the fast-answer achievement for free.
  const limit = rankTimeLimit(question, duelMockMode(progress));
  const responseMs = round.startedAt == null || round.startedAt > answeredAt
    ? limit : clamp(answeredAt - round.startedAt, 0, Math.max(MAX_RESPONSE_MS, limit));
  const item = ITEM_BY_ID.get(question.id)!;
  const correct = question.options[picked] === question.answer;
  const streak = correct ? progress.streak + 1 : 0;
  const bonus = streak >= 3 ? Math.min(streak, 8) : 0;
  const answer: MatchAnswer = { id: item.id, mode: question.mode, correct, delta: 0, responseMs, cat: item.part ? item.zh : undefined };
  const answers = [...progress.matchRun.answers, answer];
  const activity = newActivity(progress, at, question.tag === "review", comboCount(answers));
  const completedDuel = answers.length === matchLength(progress);
  const duelProgress = { ...progress, matchRun: { ...progress.matchRun, answers, firstWinBonus: 0, pendingLp: completedDuel,
    mock: completedDuel ? !!progress.matchRun.mockValid : progress.matchRun.mock } };
  const duel = completedDuel ? duelScores(duelProgress) : null;
  const duelKey = completedDuel ? progress.matchRun.nonce ?? answers.map((entry) => entry.id).join("|") : "";
  // No lastMatchKey dedupe: scoreRanked already refuses to score a
  // completed match, so the only matches it ever blocked were legitimate
  // later matches that happened to draw the same seven ids in the same
  // order (revenge replays do exactly this) — those silently earned no
  // stats, coins or achievements. lastMatchKey is still recorded.
  const awardDuel = !!duel;
  const duelWin = !!duel && duel.player > duel.ai;
  const duelDraw = !!duel && duel.player === duel.ai;
  const beforeFinal = completedDuel ? duelScores({ ...progress, matchRun: { ...progress.matchRun, answers: answers.slice(0, -1), firstWinBonus: 0 } }) : null;
  const achievements = { ...(progress.achievements ?? {}) };
  const unlock = (id: string, condition: boolean) => { if (condition && !achievements[id]) achievements[id] = at; };
  unlock("correct-100", progress.wins + Number(correct) >= 100);
  unlock("correct-500", progress.wins + Number(correct) >= 500);
  unlock("correct-1000", progress.wins + Number(correct) >= 1000);
  unlock("streak-10", Math.max(progress.best, streak) >= 10);
  unlock("daily-7", activity.dailyStreak >= 7);
  // Five in a row is earned the moment it happens, not only if the player
  // also finishes the match; abandoning after five must not void it.
  unlock("five-streak", answers.slice(-5).length === 5 && answers.slice(-5).every((entry) => entry.correct));
  if (awardDuel && duel) {
    unlock("first-duel-win", duelWin);
    // Speed only counts together with accuracy: a single fast tap rewarded guessing.
    unlock("fast-answer", answers.filter((entry) => !entry.correct).length <= 1
      && answers.reduce((sum, entry) => sum + entry.responseMs, 0) <= 12_000 * answers.length);
    unlock("final-comeback", duelWin && !!beforeFinal && beforeFinal.player < beforeFinal.ai && correct);
    unlock("perfect-duel", duelWin && answers.every((entry) => entry.correct));
    unlock("close-win", duelWin && duel.player - duel.ai <= 10);
    unlock("night-duel", new Date(at).getHours() < 3);
    unlock("boss-win", duelWin && !!duel.opponent.boss);
    unlock("matches-10", (progress.duelStats?.matches ?? 0) + 1 >= 10);
    unlock("matches-50", (progress.duelStats?.matches ?? 0) + 1 >= 50);
    unlock("wins-10", (progress.duelStats?.wins ?? 0) + Number(duelWin) >= 10);
    unlock("wins-25", (progress.duelStats?.wins ?? 0) + Number(duelWin) >= 25);
  }
  const duelStats = awardDuel && duel ? {
    matches: (progress.duelStats?.matches ?? 0) + 1,
    wins: (progress.duelStats?.wins ?? 0) + Number(duelWin),
    losses: (progress.duelStats?.losses ?? 0) + Number(!duelWin && !duelDraw),
    draws: (progress.duelStats?.draws ?? 0) + Number(duelDraw),
    bestScore: Math.max(progress.duelStats?.bestScore ?? 0, duel.player),
    bossWins: duelWin && duel.opponent.boss && !progress.duelStats?.bossWins.includes(duel.opponent.id)
      ? [...(progress.duelStats?.bossWins ?? []), duel.opponent.id] : progress.duelStats?.bossWins ?? [],
    lastMatchKey: duelKey,
  } : progress.duelStats;
  const withDuel = { ...duelProgress, duelStats, achievements };
  const inventory = [...new Set([...(progress.inventory ?? []),
    ...COLLECTIBLES.filter((item) => item.test(withDuel)).map((item) => item.id)])];
  const coins = (progress.coins ?? 0) + (awardDuel && duel ? duelReward(duel.player, duel.ai) : 0);

  const duelStreak = awardDuel ? (duelWin ? progress.duelStreak + 1 : 0) : progress.duelStreak;
  return learningRewards({
    ...progress, duelStreak, bestDuelStreak: Math.max(progress.bestDuelStreak, duelStreak), ...activity, ...itemAfterAnswer(progress, question, correct, at, true),
    duelStats, achievements, inventory, coins,
    quests: { ...activity.quests, duels: (activity.quests.duels ?? 0) + Number(completedDuel && questsOpen({ ...progress, ...activity }, at)) },
    ...(duel ? { log: logMatch(activity.log, at, answers.filter(entry => entry.correct).length, answers.length, duelWin ? 1 : duelDraw ? 0 : -1) } : {}),
    // Blueprint slots do not consume the general mixed rotation, so leaving
    // the mock resumes mixed exactly where it left off. Village matches have
    // their own plan and leave it alone too.
    mixedIndex: progress.queue.mode === "mixed" && !duelMockMode(progress) && !progress.matchRun.village && (item.passage?.questionIndex ?? 1) === 1 ? (progress.mixedIndex + 1) % MIXED_MODES.length : progress.mixedIndex,
    mmr: elo(progress.mmr, item, correct, helped ? 65 * HELPED : 65),
    streak, best: Math.max(progress.best, streak), momentum: correct ? 0 : Math.max(-4, progress.momentum - 1),
    wins: progress.wins + Number(correct), played: progress.played + 1,
    timedCount: progress.timedCount + 1, totalResponseMs: progress.totalResponseMs + responseMs,
    matchRun: duelProgress.matchRun,
    history: [{ responseMs, id: item.id, mode: question.mode, revenge: progress.queue.mode === "revenge", correct, delta: 0, at }, ...progress.history].slice(0, 30),
    round: { ...round, feedback: { picked, delta: 0, bonusStreak: bonus ? streak : 0,
      protected: false, shieldUsed: false, promotion: "", timedOut, responseMs } },
  }, at);
}

export function scorePlacement(progress: Progress, picked: number, at: number): Progress {
  const active = progress.active;
  if (!active || active.picked !== null || !active.question.options[picked]) return progress;
  const item = ITEM_BY_ID.get(active.question.id)!;
  const correct = active.question.options[picked] === active.question.answer;
  const answers = [...active.answers, { id: item.id, mode: active.question.mode, correct }];
  const theta = estimateAbility(answers, active.prior);
  // Ask slightly below the running estimate: about two in three are right,
  // which tells almost as much as a coin flip and feels far better. Never
  // climb more than one band at once, and always step down after a miss.
  const misses = answers.length - 1 - answers.findLastIndex(entry => entry.correct);
  const probe = clamp(correct ? clamp(theta - 60, active.probe + 40, active.probe + 380)
    : Math.min(active.probe - (misses >= 2 ? 260 : 140), theta - 110), PROBE_MIN, MMR_MAX);
  return {
    ...progress, ...newActivity(progress, at), ...itemAfterAnswer(progress, active.question, correct, at),
    active: { ...active, picked, answers, probe },
  };
}

export function openPlacement(progress: Progress, prior?: number, at = Date.now()): Progress {
  return { ...progress, active: startPlacement(progress, prior), log: logPlacement(progress, at, "start") };
}

// "I know almost nothing": ten questions would only prove it. Start at the
// bottom of iron, in the village, and let play correct the guess.
export function enterVillage(progress: Progress, at: number): Progress {
  const mmr = VILLAGE_START, rank = { step: 0, lp: 0, zeroLosses: 0, promo: null };
  const opened = { ...progress, log: logPlacement(progress, at, "start") };
  return enqueue({
    ...opened, log: logPlacement(opened, at, "finish"),
    peakStep: Math.max(peakStep(progress), rank.step), roadStep: roadStep(progress),
    coins: (progress.coins ?? 0) + (progress.placements.length ? 0 : PLACEMENT_GOLD),
    abilities: seedAbilities(mmr), levels: placed(progress, seedAbilities(mmr)), mmr, rank, momentum: 0, streak: 0, active: null, mockMode: false,
    matchRun: { answers: [], firstWinBonus: 0 },
    placements: [{ date: at, mmr, rank, answers: [], answered: progress.played + progress.casualPlayed }, ...progress.placements].slice(0, 20),
  }, DEFAULT_QUEUE);
}

export function advancePlacement(progress: Progress, at: number): Progress {
  if (!progress.active || progress.active.picked === null) return progress;
  const { probe, answers, prior } = progress.active;
  if (answers.length < PLACEMENT_LENGTH) return { ...progress, active: { ...(prior === undefined ? {} : { prior }), startedAt: at, probe, answers, picked: null, question: placementQuestion(probe, answers, progress) } };
  const mmr = estimateAbility(answers, prior);
  const rank = rankFromMmr(mmr);
  // Refit the same IRT model to each skill at the difficulties actually served.
  const calibrated = seedAbilities(mmr);
  const unanimous = answers.every(a => a.correct === answers[0].correct);
  for (const key of abilities) {
    const evidence = answers.filter(a => abilityFor(a.mode) === key);
    if (!evidence.length) continue;
    // Two equivalent observations from the shared estimate stabilize sparse skills.
    const n = evidence.length;
    calibrated[key] = estimate(unanimous ? mmr : Math.round((2 * mmr + n * estimateAbility(evidence, mmr)) / (n + 2)));
  }
  return enqueue({
    ...progress, log: logPlacement(progress, at, "finish"),
    peakStep: Math.max(peakStep(progress), rank.step), roadStep: roadStep(progress),
    // The first chest is on the house, so the reward loop shows itself.
    coins: (progress.coins ?? 0) + (progress.placements.length ? 0 : PLACEMENT_GOLD), abilities: calibrated, levels: placed(progress, calibrated), mmr, rank, momentum: 0, streak: 0, active: null,
    // Placement answers join `recent` so the first ranked draw after
    // placement cannot immediately re-ask a probe whose feedback was
    // just shown. Placement items are never passage sets, so this
    // cannot disturb setVerdictPending's predecessor check (placement
    // also cannot start while a set verdict is deferred).
    recent: [...answers.map((answer) => answer.id).reverse(), ...progress.recent]
      .filter((id, index, all) => all.indexOf(id) === index).slice(0, 12),
    placements: [{ date: at, mmr, rank, answers, answered: progress.played + progress.casualPlayed }, ...progress.placements].slice(0, 20),
  });
}

export function percentage(counts: Counts) {
  return counts.total ? Math.round(100 * counts.wins / counts.total) : 0;
}

export function grammarDiagnosis(progress: Progress) {
  // Evidence-weighted smoothed error rate, matching weaknessDiagnosis:
  // the smoothed rate alone still let one miss in one attempt (3/7)
  // outrank a proven weakness (2 errors in 20, 4/26) for the one-tap
  // drill, sending the player to drill a category on a single sample.
  // The log-evidence term lets proven errors win while a category that
  // keeps failing still rises as its attempts accumulate.
  // A category with no errors scores zero, not the smoothing prior: the
  // phantom prior let a 1/1 all-correct category outrank a real error
  // buried in a large sample.
  const score = (counts: Counts) => counts.total - counts.wins === 0 ? 0
    : (counts.total - counts.wins + 2) / (counts.total + 6) * Math.log2(counts.total + 1);
  return GRAMMAR_CATEGORIES.map((cat) => ({ cat, counts: progress.grammarCats[cat] }))
    .sort((a, b) => Number(!a.counts.total) - Number(!b.counts.total)
      || score(b.counts) - score(a.counts)
      // Equal scores: the category with more proven errors is the safer
      // one-tap drill than a 1/2 sample.
      || (b.counts.total - b.counts.wins) - (a.counts.total - a.counts.wins));
}

export function aggregate(progress: Progress, include: (item: StudyItem) => boolean): Counts {
  return Object.entries(progress.items).reduce((result: Counts, [id, stats]) => {
    const item = ITEM_BY_ID.get(id);
    if (!item || !include(item)) return result;
    return { total: result.total + stats.total, wins: result.wins + stats.wins };
  }, { wins: 0, total: 0 });
}

// Only a newly completed run carries pendingLp. Consuming it and updating
// rank in one save also makes repeated reveal callbacks harmless.
export function settleDuel(p: Progress): Progress {
  const run = p.matchRun;
  if (!run.pendingLp || run.answers.length !== matchLength(p)) return p;
  const { player, ai, opponent } = duelScores(p);
  const win = player > ai;
  const margin = Math.min(5, Math.floor(Math.abs(player - ai) / 150));
  const target = rankFromMmr(p.mmr);
  const gap = (target.step - p.rank.step) * 100 + target.lp - p.rank.lp;
  // Recover lagging saves gradually, retaining BO3 and daily rewards.
  // The first matches after placement still belong to it, so the rank may
  // travel further towards the level the questions are already served at.
  const settling = p.placements.length > 0 && answersSincePlacement(p) <= SETTLING;
  const adjustment = settling ? clamp(Math.trunc(gap / 4), -14, 80) : clamp(Math.trunc(gap / 8), -12, 50);
  const catchUp = Math.min(CATCH_UP, adjustment);
  // Reading pays on top of a win or a draw and softens a defeat, down to zero.
  const plain = win ? 14 + catchUp + opponent.tier + (opponent.boss ? 3 : 0) + margin
    : player === ai || (p.rank.lp === 0 && target.step >= p.rank.step) ? 0
    : Math.min(0, -12 - margin + adjustment);
  const reading = player < ai ? Math.min(-plain, readingLp(p)) : readingLp(p);
  const base = plain + reading;
  // In-flight saves from the per-answer engine already banked these LP.
  const banked = run.answers.reduce((sum, a) => sum + a.delta, 0);
  const points = Math.max(0, p.rank.step * 100 + p.rank.lp - banked);
  const rank = banked ? { step: Math.min(MAX_RANK_STEP, Math.floor(points / 100)),
    lp: points >= (MAX_RANK_STEP + 1) * 100 ? 100 : points % 100, zeroLosses: 0, promo: null } : p.rank;
  const promo = rank.promo;
  const stars = payStars(p);
  // Losing in the village costs nothing while the player is still in iron.
  const spared = !!run.village && !win && player !== ai && rank.step < 4;
  const first = win && p.firstWinDay !== p.day;
  const reward = win ? Math.min(50, p.pendingDailyLp + (first ? 15 : 0)) : 0;
  const changed = spared ? { rank, applied: 0, protected: false, shieldUsed: false } : promo && player !== ai
    ? { ...playPromotion(rank, win), protected: false, shieldUsed: false }
    : changeLp(rank, Math.min(MAX_WIN_LP, base + reward), p.demotionShield);
  const used = !win || promo ? 0 : Math.max(0, changed.applied - base);
  const achievements = { ...p.achievements };
  if (promo?.lostFirst && win && changed.rank.step > rank.step)
    achievements["promo-comeback"] ??= p.history[0]?.at ?? Date.now();
  const promotion = changed.rank.step > rank.step ? rankName(rankView(changed.rank)) : "";
  const delta = changed.applied;
  return learningRewards({ ...p, ...(stars.route && { route: stars.route, coins: (p.coins ?? 0) + stars.coins }), rankClimbs: p.rankClimbs + Math.max(0, changed.rank.step - rank.step), peakStep: Math.max(peakStep(p), changed.rank.step), roadStep: win ? advanceRoad(p, Math.max(peakStep(p), changed.rank.step)) : p.roadStep, achievements, rank: changed.rank,
    pendingDailyLp: changed.rank.step === MAX_RANK_STEP && changed.rank.lp === 100 ? 0
      : p.pendingDailyLp + (first ? 15 : 0) - used,
    firstWinDay: first ? p.day : p.firstWinDay,
    demotionShield: first ? Math.max(1, p.demotionShield) : p.demotionShield - Number(changed.shieldUsed),
    matchRun: { ...run, ...stars.run, pendingLp: false, firstWinBonus: first ? 15 : 0,
      ...(win && !promo && catchUp > 0 && { catchUp }),
      ...(reading > 0 && !promo && { readingLp: reading }),
      answers: run.answers.map((a, i) => ({ ...a, delta: i === run.answers.length - 1 ? delta : 0 })) },
    history: p.history.map((h, i) => i === 0 ? { ...h, delta } : h),
    round: p.round?.feedback ? { ...p.round, feedback: { ...p.round.feedback, delta, promotion,
      protected: changed.protected, shieldUsed: changed.shieldUsed } } : p.round,
  }, p.history[0]?.at ?? Date.now());
}

export function milestones(before: Progress, next: Progress, at: number): Progress {
  next = learningRewards(next, at);
  const achievements = { ...next.achievements };
  if (next.customCards.length >= 10) achievements["deck-10"] ??= at;
  if (next.bookmarks.length >= 20) achievements["stars-20"] ??= at;
  if ((next.played > before.played || next.daily > before.daily) && new Date(at).getHours() < 4)
    achievements.owl ??= at;
  if (Object.keys(before.mistakes).length && !Object.keys(next.mistakes).length)
    achievements["clear-book"] ??= at;
  if (GRAMMAR_CATEGORIES.every(cat => {
    const { total, wins } = next.grammarCats[cat];
    return total >= 5 && wins * 5 >= total * 4;
  })) achievements["grammar-80"] ??= at;
  if (next.rank.step >= 12) achievements.gold ??= at;
  if (next.rank.step >= 16) achievements.platinum ??= at;
  if (next.rank.step >= 24) achievements.diamond ??= at;
  for (const id of ["gatekeeper", "final-990"])
    if (next.duelStats?.bossWins.includes(id)) achievements[id] ??= at;
  return Object.keys(achievements).length === Object.keys(next.achievements ?? {}).length
    ? next : { ...next, achievements };
}
