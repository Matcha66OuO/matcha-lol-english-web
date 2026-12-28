import routeData from "../data/route.json";
import { ITEM_BY_ID } from "../data/wordBank";
import type { Challenge, MatchRun, Progress, StudyItem } from "../types";

// The road for someone starting from zero (V2.29): twelve everyday themes,
// each with three stars. A village match teaches three words of one theme, and
// a star is earned by the number of different words of that theme answered
// right at least once, so guessing the same word again never counts.

export type Theme = { id: string; name: string; emoji: string; words: string[] };
export const THEMES: Theme[] = routeData.themes.map(theme => ({ ...theme, words: theme.words.map(term => `v:${term}`) }));
export const STAR_WORDS = [8, 16, 24];
export const STAR_GOLD = [50, 30, 30];
const themeById = new Map(THEMES.map(theme => [theme.id, theme]));
export const themeOf = (id?: string) => themeById.get(id ?? "");

export const wordsLearned = (p: Pick<Progress, "items">, theme: Theme) => theme.words.filter(id => (p.items[id]?.wins ?? 0) > 0).length;
export const starsOf = (p: Pick<Progress, "items">, theme: Theme) => {
  const learned = wordsLearned(p, theme);
  return STAR_WORDS.filter(goal => learned >= goal).length;
};

/** One star everywhere first, so the first weeks touch every part of a day. */
export function currentTheme(p: Pick<Progress, "items">): Theme | undefined {
  const stars = THEMES.map(theme => starsOf(p, theme));
  const least = Math.min(...stars);
  return least >= STAR_WORDS.length ? undefined : THEMES[stars.indexOf(least)];
}

export const routeFinished = (p: Pick<Progress, "items">) => THEMES.every(theme => starsOf(p, theme) > 0);

/** Gold for the stars this match's theme reached. Each star pays once. */
export function payStars(p: Progress): { coins: number; route?: Record<string, number>; run?: Pick<MatchRun, "stars"> } {
  const theme = themeOf(p.matchRun.theme);
  if (!theme) return { coins: 0 };
  const paid = p.route?.[theme.id] ?? 0, now = starsOf(p, theme);
  if (now <= paid) return { coins: 0 };
  const coins = STAR_GOLD.slice(paid, now).reduce((sum, gold) => sum + gold, 0);
  return { coins, route: { ...p.route, [theme.id]: now }, run: { stars: now - paid } };
}

export function cleanRoute(value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const kept = Object.entries(value).filter(([id, stars]) => themeById.has(id)
    && Number.isInteger(stars) && stars >= 1 && stars <= STAR_WORDS.length);
  return kept.length ? Object.fromEntries(kept) : undefined;
}

export function mergeRoute(a?: Record<string, number>, b?: Record<string, number>) {
  if (!a || !b) return a ?? b;
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(id => [id, Math.max(a[id] ?? 0, b[id] ?? 0)]));
}

// --- Words shown as pictures or only heard ---------------------------------
const pictures = new Map(Object.entries(routeData.pictures).map(([term, emoji]) => [`v:${term}`, emoji]));
export const pictureOf = (id: string) => pictures.get(id);
// Only pictures nobody could read as another word are used in a question.
export const CLEAR_WORDS = routeData.clear.flatMap(term => ITEM_BY_ID.get(`v:${term}`) ?? []);
const clearIds = new Set(CLEAR_WORDS.map(item => item.id));
const pictureByZh = new Map(CLEAR_WORDS.map(item => [`${item.pos}:${item.zh}`, pictures.get(item.id)!]));
export const hasClearPicture = (item: StudyItem) => clearIds.has(item.id);

/** The pictures of a picture question, in option order. Undefined shows the plain question. */
export function pictureOptions(question: Challenge, item: StudyItem): string[] | undefined {
  if (question.view !== "picture" || question.mode !== "enZh") return undefined;
  const list = question.options.flatMap(zh => pictureByZh.get(`${item.pos}:${zh}`) ?? []);
  return list.length === question.options.length && new Set(list).size === list.length ? list : undefined;
}

// These sound the same as another beginner word, so hearing them is not enough.
const SAME_SOUND = new Set(["son", "sun", "aunt", "ant", "two", "eight", "four", "one", "right", "write", "see", "sea", "here", "know", "new", "red", "read", "meet", "meat", "buy", "week", "hour", "bear", "wear", "son", "ate", "pair"].map(term => `v:${term}`));
export const canBeHeard = (item: StudyItem) => !item.phrase && !SAME_SOUND.has(item.id);
