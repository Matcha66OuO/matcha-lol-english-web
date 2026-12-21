import type { Cefr, GrammarItem, ParaphraseItem, Part2Item, Progress, StudyItem, Tier, Topic, VocabRow } from "../types";
import { LEGACY_ITEMS } from "./legacyWordBank";
import grammarData from "./toeicGrammar.json";
import vocabData from "./toeicVocab.json";
import part2Data from "./toeicPart2.json";
import paraphraseData from "./toeicParaphrase.json";

export const TIERS = [1, 2, 3, 4, 5, 6] as const;
export const CEFR_LEVELS = ["A2", "B1", "B2", "C1", "C2"] as const;
export const TOPICS = ["職場辦公", "商務合約", "財務金融", "行銷營運", "人資管理", "旅遊交通", "日常溝通", "文法搭配"] as const;
export const GRAMMAR_CATEGORIES = [
  "詞性變化", "時態語態", "主詞動詞一致", "關係子句", "分詞構句",
  "動名詞不定詞", "連接詞介系詞", "假設與倒裝", "比較與數量", "商務搭配與易混字",
] as const;

function itemTier(cefr: Cefr, id: string): Tier {
  // Keep the bridge assignment stable across dataset reordering and added rows.
  let hash = 0;
  for (const char of id) hash = (Math.imul(31, hash) + char.codePointAt(0)!) >>> 0;
  if (cefr === "B1") return hash % 4 === 0 ? 3 : 2;
  if (cefr === "B2") return hash % 5 === 0 ? 3 : 4;
  return cefr === "A2" ? 1 : cefr === "C1" ? 5 : 6;
}

const exampleByTerm = new Map<string, string>();
for (const { term, cat, answer, prompt } of grammarData) {
  if (cat === "商務搭配與易混字" && term === answer && /^[a-z]+$/.test(term) && !exampleByTerm.has(term)) {
    exampleByTerm.set(term, prompt.replace("_____", () => answer));
  }
}

export const WORDS: StudyItem[] = (vocabData as VocabRow[]).map(([term, ipa, pos, zh, cefr, topic]) => {
  const id = `v:${term}`;
  return { id, term, ipa, pos, zh, cefr, topic, tier: itemTier(cefr, id), exampleEn: exampleByTerm.get(term) };
});

export const GRAMMAR_ITEMS: StudyItem[] = (grammarData as GrammarItem[]).map((grammar) => ({
  id: grammar.id, term: grammar.term, zh: grammar.cat, cefr: grammar.cefr, topic: grammar.topic,
  tier: itemTier(grammar.cefr, grammar.id), grammar, part: grammar.part,
  exampleEn: grammar.prompt.replace("_____", () => grammar.answer), tip: grammar.note,
}));

export const PART2_ITEMS: StudyItem[] = (part2Data as Part2Item[]).map((part2) => ({
  id: part2.id, term: part2.question, zh: part2.questionZh, cefr: part2.cefr, topic: part2.topic,
  tier: itemTier(part2.cefr, part2.id), part2, exampleEn: part2.question,
  exampleZh: part2.questionZh, tip: part2.note,
}));

export const PARAPHRASE_ITEMS: StudyItem[] = (paraphraseData as ParaphraseItem[]).map((paraphrase) => ({
  id: paraphrase.id, term: paraphrase.term, zh: paraphrase.answer, cefr: paraphrase.cefr, topic: paraphrase.topic,
  tier: itemTier(paraphrase.cefr, paraphrase.id), paraphrase, exampleEn: paraphrase.prompt, tip: paraphrase.note,
}));

const wordsPerGrammar = Math.ceil(WORDS.length / GRAMMAR_ITEMS.length);
export const ITEMS = GRAMMAR_ITEMS.flatMap((grammar, index) => [
  ...WORDS.slice(index * wordsPerGrammar, (index + 1) * wordsPerGrammar), grammar,
]);
export const ITEM_BY_ID = new Map([...ITEMS, ...LEGACY_ITEMS, ...PART2_ITEMS, ...PARAPHRASE_ITEMS].map((item) => [item.id, item]));
const numberFormat = new Intl.NumberFormat("zh-TW");
export const BANK_LABEL = `${numberFormat.format(WORDS.length)} 字庫・${numberFormat.format(GRAMMAR_ITEMS.length)} 多益文法`;

export function matchesTopic(item: StudyItem, topic: Topic | "all") {
  return topic === "all" || item.topic === topic || (topic === "文法搭配" && item.part !== undefined);
}

export function savedLegacyItems(progress: Progress) {
  const bookmarks = new Set(progress.bookmarks);
  return LEGACY_ITEMS.filter(({ id }) => bookmarks.has(id) || id in progress.items || id in progress.mistakes);
}
