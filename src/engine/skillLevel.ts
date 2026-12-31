import { ITEM_BY_ID } from "../data/wordBank";
import type { Ability, Progress, SkillKey, SkillLevel, SkillLevels } from "../types";
import { clamp, MMR_MAX, MMR_MIN } from "./rankSystem";

// 各科程度 (V2.51): how good a player is at words, grammar, listening and
// reading, in the five colours of the TOEIC certificate. Shown on the stats page
// and inside the modes, never on the main screen or in a ranked match.
//
// Words, grammar and listening are kept apart from `abilities`, which picks the
// questions: that number moves by up to a hundred points per answer so that
// difficulty reacts at once, and a colour read from it would change every few
// days for no reason. This one keeps an estimate and how unsure it is, so it
// settles as answers come in. Reading follows the reading mode's own level
// (engine/reading.ts), so the colour and the texts always agree.
//
// Nothing here changes which questions are asked, the rank or the predicted
// score. engine/skillView.ts turns it into what the screens show.
// `from` is the first score of a colour, `mmr` the same place on the ability scale.
export const LEVELS = [
  { zh: "橘色", toeic: "10–215", from: 10, mmr: MMR_MIN, color: "#f39a4a" },
  { zh: "棕色", toeic: "220–465", from: 220, mmr: 340, color: "#b98360" },
  { zh: "綠色", toeic: "470–725", from: 470, mmr: 658, color: "#4fcf8b" },
  { zh: "藍色", toeic: "730–855", from: 730, mmr: 1350, color: "#5aa9ff" },
  { zh: "金色", toeic: "860 以上", from: 860, mmr: 1940, color: "#ffd257" },
] as const;
type Measured = Exclude<SkillKey, "reading">;
const MEASURED: readonly Measured[] = ["vocab", "grammar", "listening"];
const KEYS: readonly SkillKey[] = [...MEASURED, "reading"];

// A colour shows once a skill has this many answers, or reading this many texts.
export const SHOWN_AFTER = 15, TEXTS_NEEDED = 3;
// How far past a line the estimate has to be before the colour changes, so a
// player standing on one does not go back and forth. The reading level moves in
// steps of 50, so 30 there means going back takes at least two steps.
const MARGIN = 40, SCORE_MARGIN = 30;
// Spread of the estimate: before anything is known, after ten placement
// answers, and in a save from before V2.51 that has played for a while.
const UNKNOWN = 350, PLACED = 220, PLAYED = 150;
const DRIFT = 60;      // people change, so no estimate is ever final
const NOT_FRESH = .4;  // a question seen before, or answered with a hint

type Scale = "from" | "mmr";
const bandAt = (value: number, scale: Scale) => Math.max(0, LEVELS.findLastIndex(level => value >= level[scale]));
export function settle(band: number, value: number, scale: Scale) {
  const margin = scale === "mmr" ? MARGIN : SCORE_MARGIN;
  while (band < LEVELS.length - 1 && value >= LEVELS[band + 1][scale] + margin) band++;
  while (band > 0 && value < LEVELS[band][scale] - margin) band--;
  return band;
}
const start = (rating: number, spread: number, answers: number): SkillLevel => {
  const band = bandAt(rating, "mmr");
  return { rating, spread, answers, band, top: answers >= SHOWN_AFTER ? band : -1 };
};

/** The three measured skills. A save from before V2.51 starts from its abilities and the answers it already has. */
export function levelsOf(p: Progress): Record<Measured, SkillLevel> {
  const { vocab, grammar, listening } = p.levels ?? {};
  if (vocab && grammar && listening) return { vocab, grammar, listening };
  const answers = { vocab: 0, grammar: 0, listening: 0, reading: 0 };
  for (const [id, { total }] of Object.entries(p.items)) {
    const item = ITEM_BY_ID.get(id);
    if (item) answers[item.passage?.kind ?? (item.part2 ? "listening" : item.part || item.wordSkill ? "grammar" : "vocab")] += total;
  }
  return Object.fromEntries(MEASURED.map(key => [key, p.levels?.[key]
    ?? start(p.abilities[key].rating, answers[key] >= SHOWN_AFTER ? PLAYED : p.placements.length ? PLACED : UNKNOWN, answers[key])])) as Record<Measured, SkillLevel>;
}

/** One answer to a question of this difficulty. Reading only moves with a finished text. */
export function answered(p: Progress, ability: Ability, difficulty: number, correct: boolean, fresh: boolean, at: number): Progress["levels"] {
  if (ability === "reading") return p.levels;
  // The same meaning in other words is word knowledge.
  const key = ability === "paraphrase" ? "vocab" : ability, all = levelsOf(p), old = all[key];
  // The same curve that picks the questions: a guess is right one time in four.
  const known = 1 / (1 + Math.exp((difficulty - old.rating) / 185)), chance = .25 + .73 * known;
  const slope = .73 * known * (1 - known) / 185, noise = chance * (1 - chance), weight = fresh ? 1 : NOT_FRESH;
  const variance = 1 / (1 / (old.spread ** 2 + DRIFT) + weight * slope * slope / noise);
  const rating = clamp(old.rating + weight * variance * slope / noise * (Number(correct) - chance), MMR_MIN, MMR_MAX);
  const answers = old.answers + 1;
  const band = answers <= SHOWN_AFTER ? bandAt(rating, "mmr") : settle(old.band, rating, "mmr");
  return { ...p.levels, ...all, [key]: { ...reached(old, band, answers >= SHOWN_AFTER, at), rating: round(rating), spread: round(Math.sqrt(variance)), answers } };
}
const round = (value: number) => Math.round(value * 100) / 100;
function reached(old: SkillLevel, band: number, shown: boolean, at: number): SkillLevel {
  return shown && band > old.top ? { ...old, band, top: band, at } : { ...old, band };
}

/** After a placement test: skills with too few answers of their own start from its result. */
export function placed(p: Progress, abilities: Progress["abilities"]): Progress["levels"] {
  const all = levelsOf(p);
  return { ...p.levels, ...Object.fromEntries(MEASURED.map(key => [key, all[key].answers < SHOWN_AFTER ? start(abilities[key].rating, PLACED, all[key].answers) : all[key]])) };
}

/** The reading mode's level as a colour. `rating` is its TOEIC score here, and `answers` counts texts. */
export function readingAt(p: Progress, score: number, texts: number): SkillLevel {
  const old = p.levels?.reading, shown = texts >= TEXTS_NEEDED;
  const band = old && old.answers >= TEXTS_NEEDED ? settle(old.band, score, "from") : bandAt(score, "from");
  return { rating: score, spread: 0, answers: texts, band, top: old?.top ?? (shown ? band : -1), ...(old?.at !== undefined && { at: old.at }) };
}
/** A text was finished: the level may have moved. */
export function readText(p: Progress, score: number, texts: number, at: number): Progress["levels"] {
  const now = readingAt(p, score, texts);
  return { ...p.levels, reading: reached(now, now.band, texts >= TEXTS_NEEDED, at) };
}

// The save ---------------------------------------------------------------------
const number = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
/** A skill that cannot be read is left out, and starts again from the abilities. */
export function cleanLevels(value: unknown): Partial<SkillLevels> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const found = KEYS.flatMap(key => {
    const raw = (value as Record<string, unknown>)[key];
    if (!raw || typeof raw !== "object") return [];
    const { rating, spread, answers, band, top, at } = raw as Record<string, unknown>;
    if (!number(rating, MMR_MIN, MMR_MAX) || !number(spread, 0, UNKNOWN * 2) || (key !== "reading" && spread < 1) || !number(answers, 0, 1e9) || !Number.isInteger(answers)
      || !number(band, 0, LEVELS.length - 1) || !Number.isInteger(band) || !number(top, -1, LEVELS.length - 1) || !Number.isInteger(top)) return [];
    return [[key, { rating, spread, answers, band, top, ...(number(at, 0, 8.64e15) && { at }) }] as const];
  });
  return found.length ? Object.fromEntries(found) : undefined;
}
/** Two devices: the one with more answers in a skill knows it better. */
export function mergeLevels(a: Progress, b: Progress): Progress["levels"] {
  if (!a.levels && !b.levels) return undefined;
  const [x, y]: Partial<SkillLevels>[] = [{ ...a.levels, ...levelsOf(a) }, { ...b.levels, ...levelsOf(b) }];
  return Object.fromEntries(KEYS.flatMap(key => {
    const [u, v] = [x[key], y[key]];
    if (!u || !v) return u ?? v ? [[key, u ?? v]] : [];
    const best = v.answers > u.answers || (v.answers === u.answers && v.rating > u.rating) ? v : u;
    return [[key, { ...best, top: Math.max(u.top, v.top) }]];
  }));
}
