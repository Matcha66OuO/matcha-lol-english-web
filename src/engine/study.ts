import type { StudyItem, CustomCard } from "../types";
import { ITEM_BY_ID, WORDS, isStarter } from "../data/wordBank";
const dictionary = new Map(WORDS.map(w => [w.term.toLowerCase(), w.zh]));
// Later entries win, and a starter must not take over an existing gloss.
const reverse = new Map([...WORDS.filter(isStarter), ...WORDS.filter(w => !isStarter(w))].map(w => [w.zh, w.term]));
export function optionMeaning(text: string) {
  return dictionary.get(text.trim().toLowerCase()) ?? reverse.get(text);
}

export { predictedScore, scoreRange, scoreGoal, targetGap } from "./predictedScore";

// Prefer an actual usage example from another bank when the vocabulary
// row has none. Only match complete words in already filled sentences.
const contexts = new Map<string, string>();
for (const item of ITEM_BY_ID.values()) {
  for (const sentence of item.exampleEn?.split(/(?<=[.!?])\s+/) ?? []) {
    if (sentence.includes("___") || sentence.length > 180 || !/[.!?]$/.test(sentence)) continue;
    for (const word of sentence.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) ?? []) {
      if (dictionary.has(word) && !contexts.has(word)) contexts.set(word, sentence);
    }
  }
}

export function expressionCard(item: StudyItem): CustomCard | null {
  const exercise = item.grammar ?? item.wordSkill ?? item.paraphrase;
  const word = (item.paraphrase || item.wordSkill?.skill === "詞彙搭配" ? item.term
    : exercise?.answer ?? item.passage?.answer ?? item.term).trim();
  const meaning = item.part2?.questionZh ?? dictionary.get(word.toLowerCase())
    ?? (exercise || item.passage ? item.tip : item.zh);
  if (!word || !meaning) return null;
  const example = exercise?.completed ?? item.completed ?? item.exampleEn
    ?? contexts.get(word.toLowerCase()) ?? `What does “${word}” mean?`;
  return { word, meaning, example };
}
