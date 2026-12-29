import type { StudyItem, CustomCard } from "../types";
import type { QuestionMode } from "../types";
import { ITEM_BY_ID, WORDS, isStarter } from "../data/wordBank";
import { TRAP_GLOSSES } from "../data/vocabChoices";
import optionZh from "../data/optionZh.json";
const dictionary = new Map(WORDS.map(w => [w.term.toLowerCase(), w.zh]));
// Later entries win, and a starter must not take over an existing gloss.
const reverse = new Map([...WORDS.filter(isStarter), ...WORDS.filter(w => !isStarter(w))].map(w => [w.zh, w.term]));
const trapZh = new Map(TRAP_GLOSSES.map(({ term, zh }) => [term, zh]));
const trapTerm = new Map(TRAP_GLOSSES.map(({ term, zh }) => [zh, term]));
const optionsZh: Record<string, string[] | undefined> = optionZh;

// What an option means, for the answer screen: Chinese for an English option,
// the English word for a Chinese one. Sentence questions carry their own
// Chinese in the order [answer, ...distractors], because the same words can
// mean something else in another sentence.
export function optionGloss(item: StudyItem, mode: QuestionMode, option: string): string | undefined {
  const own = item.grammar ?? item.wordSkill ?? item.paraphrase ?? item.part2 ?? item.passage;
  if (own) return optionsZh[item.id]?.[[own.answer, ...own.distractors].indexOf(option)];
  if (mode === "enZh") {
    if (option === item.zh) return item.term;
    return item.distractorsEn?.[item.distractorsZh?.indexOf(option) ?? -1] ?? trapTerm.get(option) ?? reverse.get(option);
  }
  if (option === item.term) return item.zh;
  return item.distractorsZh?.[item.distractorsEn?.indexOf(option) ?? -1] ?? trapZh.get(option) ?? dictionary.get(option.toLowerCase());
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
  const example = exercise?.completed ?? item.completed ?? item.exampleEn ?? item.usage?.en
    ?? contexts.get(word.toLowerCase()) ?? `What does “${word}” mean?`;
  return { word, meaning, example };
}
