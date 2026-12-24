import type { Progress, StudyItem, CustomCard } from "../types";
import { ITEM_BY_ID, WORDS } from "../data/wordBank";
const dictionary = new Map(WORDS.map(w => [w.term.toLowerCase(), w.zh]));
const reverse = new Map(WORDS.map(w => [w.zh, w.term]));
export function optionMeaning(text: string) {
  return dictionary.get(text.trim().toLowerCase()) ?? reverse.get(text);
}

// Shared interpolation anchors for both sections. Combine reading skills
// before rounding so section scores always add to the displayed total.
export function predictedScore(a: Progress["abilities"]) {
  const anchors = [[400,5],[500,180],[600,225],[920,280],[1200,350],[1700,400],[2100,450],[2500,485],[2800,495]];
  function section(rating: number) {
    const i = anchors.findIndex(([x]) => rating <= x);
    if (i < 0) return 495;
    if (!i) return 5;
    const [x,y] = anchors[i-1], [end,high] = anchors[i];
    return 5 * Math.round((y + (high-y)*(rating-x)/(end-x))/5);
  }
  const listening = section(a.listening.rating);
  const reading = section((a.vocab.rating*2+a.grammar.rating*3+a.reading.rating*4+a.paraphrase.rating)/10);
  return { listening, reading, total: listening + reading };
}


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
