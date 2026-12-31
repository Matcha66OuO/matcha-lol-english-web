import type { Progress, SkillKey, SkillLevel } from "../types";
import { clamp, MMR_MAX } from "./rankSystem";
import { readingLevel, textsMet } from "./reading";
import { LEVELS, levelsOf, readingAt, SHOWN_AFTER, TEXTS_NEEDED } from "./skillLevel";

// What the screens show of 各科程度. The rules are in engine/skillLevel.ts.
/** `source` is the tab in 自由練習 that trains it. */
export const SKILLS = [
  { key: "vocab", name: "單字", source: 1 }, { key: "grammar", name: "文法", source: 2 },
  { key: "listening", name: "聽力", source: 4 }, { key: "reading", name: "閱讀", source: 3 },
] as const satisfies readonly { key: SkillKey; name: string; source: number }[];
const DAY = 86_400_000, TOP_SCORE = 990;

const stateOf = (p: Progress, key: SkillKey): SkillLevel => key === "reading" ? readingAt(p, readingLevel(p), textsMet(p)) : levelsOf(p)[key];

export type SkillView = { key: SkillKey; name: string; source: number; level: typeof LEVELS[number]; next?: typeof LEVELS[number]; band: number;
  /** How far into the colour, 0 to 1. */
  part: number;
  /** Answers, or texts, still needed before the colour shows. */
  needed: number;
  /** A new best colour within the last day. */
  fresh: boolean };
export function skillView(p: Progress, key: SkillKey, at = Date.now()): SkillView {
  const { rating, answers, band, at: since } = stateOf(p, key), reading = key === "reading", scale = reading ? "from" : "mmr";
  const from = LEVELS[band][scale], to = LEVELS[band + 1]?.[scale] ?? (reading ? TOP_SCORE : MMR_MAX);
  return { ...SKILLS.find(skill => skill.key === key)!, level: LEVELS[band], next: LEVELS[band + 1], band,
    part: clamp((rating - from) / (to - from), .04, .96), needed: Math.max(0, (reading ? TEXTS_NEEDED : SHOWN_AFTER) - answers),
    fresh: since !== undefined && at >= since && at - since < DAY };
}
/** The skill worth practising first: clearly behind the best one. */
export function weakest(p: Progress): SkillView | undefined {
  const place = (view: SkillView) => view.band + view.part;
  const shown = SKILLS.map(({ key }) => skillView(p, key)).filter(view => !view.needed).sort((a, b) => place(a) - place(b));
  return shown.length > 1 && place(shown.at(-1)!) - place(shown[0]) >= .4 ? shown[0] : undefined;
}
/** Skills that reached a new best colour in between, or showed one for the first time. */
export function raised(before: Progress, after: Progress): SkillKey[] {
  if (!after.levels || after.levels === before.levels) return [];
  return SKILLS.flatMap(({ key }) => stateOf(after, key).top > stateOf(before, key).top ? [key] : []);
}
