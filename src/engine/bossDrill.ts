import { GRAMMAR_ITEMS, PARAPHRASE_ITEMS, WORD_SKILL_ITEMS, WORDS } from "../data/wordBank";
import type { Progress, StudyItem } from "../types";
import { itemMmr } from "./adaptiveEngine";
import { BOSS_BY_ID } from "./bosses";

// One round of short questions on this month's theme, at the player's own level. Listening
// and passages stay out, so it also works with the sound off.
export const THEME_SIZE = 7;
export function themeSet(p: Progress, boss: string, random = Math.random) {
  const topic = BOSS_BY_ID.get(boss)?.topic;
  const busy = [p.active?.question.id, p.round?.question.id];
  const pick = (bank: StudyItem[], rating: number, count: number) => {
    const near = bank.filter(item => item.topic === topic && !item.archived && !busy.includes(item.id))
      // Unseen first, then whatever sits closest to the player.
      .map(item => ({ id: item.id, gap: Math.abs(itemMmr(item) - rating) + (p.items[item.id]?.total ? 150 : 0) + random() * 60 }))
      .sort((a, b) => a.gap - b.gap).slice(0, count * 3);
    return near.map(entry => ({ ...entry, order: random() })).sort((a, b) => a.order - b.order).slice(0, count).map(entry => entry.id);
  };
  const { vocab, grammar, paraphrase } = p.abilities;
  // A touch below the player's level: this is practice, not a test.
  const ids = [...pick(WORDS, vocab.rating - 80, 3), ...pick(GRAMMAR_ITEMS, grammar.rating - 80, 2),
    ...pick(WORD_SKILL_ITEMS, vocab.rating - 80, 1), ...pick(PARAPHRASE_ITEMS, paraphrase.rating - 80, 1)];
  return ids.map(id => ({ id, order: random() })).sort((a, b) => a.order - b.order).map(entry => entry.id);
}
