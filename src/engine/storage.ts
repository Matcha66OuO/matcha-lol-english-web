import { ITEM_BY_ID, TIERS, TOPICS } from "../data/wordBank";
import type { Challenge, Difficulty, Progress, Topic } from "../types";
import { localDay } from "./activity";
import { DEFAULT_QUEUE, emptySkills, enqueue, fixedQuestionChoices, MODE_LABEL, PLACEMENT_LENGTH, QUESTION_MODES, SKILL_LABELS } from "./adaptiveEngine";
import { LEGACY_TOPICS } from "../data/legacyWordBank";
import { isVocabChoiceSet } from "../data/vocabChoices";
import { MAX_RANK_STEP, MMR_MAX, MMR_MIN } from "./rankSystem";

export const STORAGE_KEY = "matcha_lol_english_web_v1";
const MAX_DATA_SIZE = 2_000_000;
const MAX_TIMESTAMP = 8_640_000_000_000_000;

export function initialProgress(at = Date.now()): Progress {
  return enqueue({
    version: 2, mmr: MMR_MIN, rank: { step: 0, lp: 0, zeroLosses: 0 },
    streak: 0, best: 0, momentum: 0, wins: 0, played: 0,
    items: {}, skills: emptySkills(), mistakes: {}, bookmarks: [],
    day: localDay(at), daily: 0, goal: 15, accent: "US", sound: true, tab: "ranked",
    queue: { ...DEFAULT_QUEUE }, round: null, recent: [], mixedIndex: 0,
    history: [], placements: [], active: null,
  });
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function member<const T>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

function itemId(value: unknown): value is string {
  return typeof value === "string" && ITEM_BY_ID.has(value);
}

function rank(value: unknown) {
  return record(value) && integer(value.step, 0, MAX_RANK_STEP) && integer(value.lp, 0, 100) && integer(value.zeroLosses, 0, 1);
}

function counts(value: unknown): value is Record<string, unknown> & { wins: number; total: number } {
  return record(value) && integer(value.total) && integer(value.wins, 0, value.total);
}

function itemProgress(value: unknown) {
  if (!counts(value) || !integer(value.run, 0, value.wins)) return false;
  const srs = value.srs;
  return srs === undefined || (record(srs) && integer(srs.due, 0, MAX_TIMESTAMP) && typeof srs.ease === "number" &&
    srs.ease >= 1.3 && srs.ease <= 4 && integer(srs.interval, 0, 3650) && integer(srs.reviews) && integer(srs.reps, 0, srs.reviews));
}

function challenge(value: unknown): value is Challenge {
  if (!record(value) || !itemId(value.id) || !member(QUESTION_MODES, value.mode) || !Array.isArray(value.options)) return false;
  const { options } = value;
  const item = ITEM_BY_ID.get(value.id)!;
  const sentence = value.mode === "grammar" || value.mode === "cloze";
  if (!item.archived && sentence !== !!item.part) return false;
  if (options.length !== 4 || options.some((option) =>
    typeof option !== "string" || !option.trim() || option.length > 400) ||
    new Set(options.map((option: string) => option.normalize("NFKC").trim().toLowerCase())).size !== 4) return false;
  const fixed = fixedQuestionChoices(item, value.mode);
  if (fixed) return value.answer === fixed[0] && fixed.length === 4 && fixed.every((option) => options.includes(option));
  if (value.mode !== "enZh" && value.mode !== "zhEn") return false;
  const correct = value.mode === "enZh" ? item.zh : item.term;
  return value.answer === correct && isVocabChoiceSet(item, value.mode, options);
}

function answer(value: unknown) {
  return record(value) && itemId(value.id) && member(QUESTION_MODES, value.mode) && typeof value.correct === "boolean";
}

function rankedRound(value: unknown) {
  if (value === null) return true;
  if (!record(value) || !challenge(value.question)) return false;
  const feedback = value.feedback;
  return feedback === null || (record(feedback) && integer(feedback.picked, 0, 3) && integer(feedback.delta, -100, 100) &&
    integer(feedback.bonusStreak) && typeof feedback.protected === "boolean" &&
    typeof feedback.promotion === "string" && feedback.promotion.length <= 20);
}

function placementRun(value: unknown) {
  if (value === null) return true;
  if (!record(value) || !integer(value.probe, MMR_MIN, MMR_MAX) || !challenge(value.question) ||
    !Array.isArray(value.answers) || !value.answers.every(answer)) return false;
  if (value.picked === null) return value.answers.length < PLACEMENT_LENGTH;
  const last = value.answers.at(-1);
  return integer(value.picked, 0, 3) && value.answers.length <= PLACEMENT_LENGTH && last?.id === value.question.id &&
    last.mode === value.question.mode && last.correct === (value.question.options[value.picked] === value.question.answer);
}

function validProgress(value: unknown): value is Progress {
  if (!record(value) || value.version !== 2 || !integer(value.mmr, MMR_MIN, MMR_MAX) || !rank(value.rank)) return false;
  const { items, skills, mistakes, bookmarks, queue, history, placements, recent } = value;
  return integer(value.streak) && integer(value.best, value.streak) && integer(value.momentum, -4, 0) &&
    integer(value.played) && integer(value.wins, 0, value.played) &&
    record(items) && Object.entries(items).every(([id, stats]) => itemId(id) && itemProgress(stats)) &&
    record(skills) && Object.keys(SKILL_LABELS).every((key) => counts(skills[key])) &&
    record(mistakes) && Object.entries(mistakes).every(([id, stage]) => itemId(id) && integer(stage, 0, 1)) &&
    Array.isArray(bookmarks) && bookmarks.length <= ITEM_BY_ID.size && bookmarks.every(itemId) &&
    typeof value.day === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(value.day) && integer(value.daily) &&
    member([10, 15, 20, 30], value.goal) && member(["US", "UK"], value.accent) && typeof value.sound === "boolean" &&
    member(["ranked", "placement", "cards", "profile"], value.tab) &&
    record(queue) && member(["auto", ...TIERS], queue.difficulty) &&
    typeof queue.mode === "string" && Object.hasOwn(MODE_LABEL, queue.mode) &&
    (queue.topic === "all" || member(TOPICS, queue.topic)) && rankedRound(value.round) && integer(value.mixedIndex, 0, 4) &&
    Array.isArray(recent) && recent.length <= 12 && recent.every(itemId) &&
    Array.isArray(history) && history.length <= 30 && history.every((match) =>
      answer(match) && typeof match.revenge === "boolean" && integer(match.delta, -100, 100) && integer(match.at, 0, MAX_TIMESTAMP),
    ) &&
    Array.isArray(placements) && placements.length <= 20 && placements.every((result) =>
      record(result) && integer(result.date, 0, MAX_TIMESTAMP) && integer(result.mmr, MMR_MIN, MMR_MAX) && rank(result.rank) &&
      Array.isArray(result.answers) && result.answers.length === PLACEMENT_LENGTH && result.answers.every(answer),
    ) && placementRun(value.active);
}

const LEGACY_DIFFICULTIES: Record<1 | 2 | 3 | 4, Difficulty> = { 1: 1, 2: 2, 3: 4, 4: 5 };

function migrateProgress(value: unknown) {
  if (!record(value) || value.version !== 1 || !record(value.queue)) return value;
  const { difficulty, topic } = value.queue;
  const mappedDifficulty: Difficulty = member([1, 2, 3, 4], difficulty) ? LEGACY_DIFFICULTIES[difficulty] : "auto";
  const mappedTopic: Topic | "all" = member(TOPICS, topic) ? topic
    : typeof topic === "string" && Object.hasOwn(LEGACY_TOPICS, topic)
      ? LEGACY_TOPICS[topic as keyof typeof LEGACY_TOPICS] : "all";
  return { ...value, version: 2, queue: { ...value.queue, difficulty: mappedDifficulty, topic: mappedTopic }, mixedIndex: 0 };
}

export function parseProgress(raw: string | null): Progress | null {
  if (!raw || raw.length > MAX_DATA_SIZE) return null;
  try {
    const original: unknown = JSON.parse(raw);
    const value = migrateProgress(original);
    if (!validProgress(value)) return null;
    return original !== value && value.round === null ? enqueue(value) : value;
  } catch {
    return null;
  }
}

export function loadProgress() {
  try {
    return parseProgress(localStorage.getItem(STORAGE_KEY)) ?? initialProgress();
  } catch {
    return initialProgress();
  }
}

export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

async function readBytes(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_DATA_SIZE) {
        await reader.cancel();
        throw new Error("Save code exceeds size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export async function encodeSaveCode(progress: Progress) {
  const blob = new Blob([JSON.stringify(progress)]);
  if (typeof CompressionStream !== "undefined") {
    const bytes = await readBytes(blob.stream().pipeThrough(new CompressionStream("gzip")));
    return `MA1Z.${base64Url(bytes)}`;
  }
  return `MA1.${base64Url(new Uint8Array(await blob.arrayBuffer()))}`;
}

export async function decodeSaveCode(code: string) {
  const clean = code.trim();
  if (clean.length > Math.ceil(MAX_DATA_SIZE * 4 / 3) + 6) return null;
  const matched = /^MA1(Z?)\.([A-Za-z0-9_-]+)$/.exec(clean);
  if (!matched) return null;
  try {
    const bytes = Uint8Array.from(atob(matched[2].replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
    const data = matched[1]
      ? await readBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")))
      : bytes;
    return parseProgress(new TextDecoder("utf-8", { fatal: true }).decode(data));
  } catch {
    return null;
  }
}
