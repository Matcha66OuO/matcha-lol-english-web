import type { GrammarItem, ParaphraseItem, Part2Item, PassageItem, Progress, RankId, WordSkillItem, StudyItem, Topic, Triple, VocabRow } from "../types";
import { LEGACY_ITEMS } from "./legacyWordBank";
import grammarData from "./toeicGrammar.json";
import vocabData from "./toeicVocab.json";
import wordFrequency from "./wordFrequency.json";
import recallExamples from "./recallExamples.json";
import wordExamples from "./wordExamples.json";
import part2Data from "./toeicPart2.json";
import paraphraseData from "./toeicParaphrase.json";
import listeningFoundationData from "./toeicListeningFoundation.json";
import listeningAdvancedData from "./toeicListeningAdvanced.json";
import readingFoundationData from "./toeicReadingFoundation.json";
import readingAdvancedData from "./toeicReadingAdvanced.json";
import longData from "./toeicLong.json";
import midData from "./toeicMid.json";
import starterData from "./toeicStarter.json";
import bridgeData from "./toeicBridge.json";
import moreData from "./toeicMore.json";
import readsData from "./toeicReads.json";
import translations from "./sentenceZh.json";
import wordSkillData from "./toeicWordSkills.json";

export const TIERS = [1, 2, 3, 4, 5, 6] as const;
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const TOPICS = ["職場辦公", "商務合約", "財務金融", "行銷營運", "人資管理", "旅遊交通", "日常溝通", "文法搭配"] as const;
export const GRAMMAR_CATEGORIES = [
  "詞性變化", "時態語態", "主詞動詞一致", "關係子句", "分詞構句",
  "動名詞不定詞", "連接詞介系詞", "假設與倒裝", "比較與數量", "商務搭配與易混字", "Part 6 句子插入",
] as const;

// Difficulty tier is explicit data, allocated by content features
// (prompt/passage length, category/trap complexity, distractor similarity,
// term length and sense count) and frozen into each bank row. It must
// never be re-derived from an ID hash: a hash bridge promoted arbitrary
// B1/B2 items across the tier boundary regardless of what they ask.
// The Chinese for every sentence question and Part 2 reply, by question id
// (V2.23). Rewording a question means rewording its line there too.
const sentenceZh: Record<string, string> = translations.sentences;
const replyZh: Record<string, string> = translations.replies;

const exampleByTerm = new Map<string, Pick<StudyItem, "exampleEn" | "sentenceZh">>();
for (const { id, term, cat, answer, prompt } of grammarData) {
  if (cat === "商務搭配與易混字" && term === answer && /^[a-z]+$/.test(term) && !exampleByTerm.has(term)) {
    exampleByTerm.set(term, { exampleEn: prompt.replace("_____", () => answer), sentenceZh: sentenceZh[id] });
  }
}

// Zipf frequency x 10 (see docs/DATA_SOURCES.md): 50 is everyday, 30 is rare.
const frequency: Record<string, number> = wordFrequency;
const examples = new Map(Object.entries(recallExamples));
// [English, Chinese] for every word without an example above.
const usages = new Map(Object.entries(wordExamples));

// Starter vocabulary (V2.18) carries its own example and translation, because
// a beginner sees the word taught before it is asked.
type StarterRow = [...VocabRow, exampleEn: string, exampleZh: string];
const STARTER_WORDS: StudyItem[] = (starterData.words as StarterRow[]).map(([term, ipa, pos, zh, cefr, topic, , tier, exampleEn, exampleZh]) =>
  ({ id: `v:${term}`, term, ipa, pos, zh, cefr, topic, tier, frequency: frequency[term], exampleEn, exampleZh }));

const BANK_WORDS: StudyItem[] = (vocabData as VocabRow[]).map(([term, ipa, pos, zh, cefr, topic, src, tier]) => {
  const id = `v:${term}`;
  // Oxford-only rows are general English (sacred, regime); the TOEIC and
  // business service lists are what a test taker needs first.
  const general = src === "Ox5k";
  const example = examples.get(term) ?? exampleByTerm.get(term);
  const usage = example ? undefined : usages.get(term);
  return { id, term, ipa, pos, zh, cefr, topic, tier, general, frequency: frequency[term], ...example, ...(usage && { usage: { en: usage[0], zh: usage[1] } }) };
});

// Starters come last so nothing that walks the bank in order changes for
// players who are past them.
export const WORDS: StudyItem[] = [...BANK_WORDS, ...STARTER_WORDS];
export const isStarter = (item: Pick<StudyItem, "cefr">) => item.cefr === "A1";

// Bridge questions (V2.29) lead from the starters to the bank: whole sentences
// with everyday words first, then the first workplace ones. They are rated in a
// group of their own, so adding them moved no other question.
const bridgeIds = new Set(Object.values(bridgeData).flatMap((rows) => rows.map(({ id }) => id)));
const bridge = ({ id }: { id: string }) => bridgeIds.has(id) ? { bridge: true as const } : {};
// More questions for the ranks that ran out first (V2.35). Each row names the
// rank it was written for and is rated only inside it, so adding more here
// never moves a question that players already know.
const writtenFor = new Map([...Object.values(moreData), readsData].flatMap((rows) => rows.map(({ id, rank }) => [id, rank as RankId] as const)));
const extra = (row: { id: string }) => writtenFor.has(row.id) ? { rank: writtenFor.get(row.id) } : bridge(row);

// Phrases and short sentences only run English to Chinese: several English
// wordings could be right the other way round.
type PhraseRow = Pick<StudyItem, "id" | "term" | "zh" | "cefr" | "topic" | "tier"> & { kind: "phrase" | "sentence"; distractorsZh: Triple };
export const PHRASE_ITEMS: StudyItem[] = ([...starterData.phrases, ...bridgeData.phrases, ...moreData.phrases] as PhraseRow[]).map(({ kind, ...row }) => ({ ...row, phrase: kind, ...extra(row) }));

export const GRAMMAR_ITEMS: StudyItem[] = ([...grammarData, ...starterData.grammar, ...bridgeData.grammar, ...moreData.grammar] as GrammarItem[]).map((grammar) => ({
  id: grammar.id, term: grammar.term, zh: grammar.cat, cefr: grammar.cefr, topic: grammar.topic,
  tier: grammar.tier, grammar, part: grammar.part, ...extra(grammar),
  exampleEn: grammar.prompt.replace("_____", () => grammar.answer), sentenceZh: grammar.promptZh ?? sentenceZh[grammar.id], tip: grammar.note,
}));

export const PART2_ITEMS: StudyItem[] = ([...part2Data, ...starterData.part2, ...bridgeData.part2, ...moreData.part2] as Part2Item[]).map((part2) => ({
  id: part2.id, term: part2.question, zh: part2.questionZh, cefr: part2.cefr, topic: part2.topic,
  tier: part2.tier, part2, ...extra(part2), exampleEn: part2.question,
  exampleZh: part2.questionZh, replyZh: replyZh[part2.id], tip: part2.note,
}));

export const PARAPHRASE_ITEMS: StudyItem[] = ([...paraphraseData, ...starterData.paraphrase, ...bridgeData.paraphrase, ...moreData.paraphrase] as ParaphraseItem[]).map((paraphrase) => ({
  id: paraphrase.id, term: paraphrase.term, zh: paraphrase.answer, cefr: paraphrase.cefr, topic: paraphrase.topic,
  tier: paraphrase.tier, paraphrase, ...extra(paraphrase), exampleEn: paraphrase.prompt, sentenceZh: paraphrase.promptZh ?? sentenceZh[paraphrase.id], tip: paraphrase.note,
}));

// Passage bank ships as four chunks (listening/reading x foundation/
// advanced) so a phone update re-downloads only the band that changed
// instead of one ~500 kB monolith; IDs and save data are unaffected.
const passageData = [
  ...listeningFoundationData, ...listeningAdvancedData,
  ...readingFoundationData, ...readingAdvancedData, ...midData, ...longData, ...starterData.passages, ...bridgeData.passages, ...moreData.passages,
] as PassageItem[];
const reads = readsData as unknown as PassageItem[];
const passageBaseByGroup = new Map([...passageData, ...reads]
  .filter((row) => (row.questionIndex ?? 1) === 1)
  .map((row) => [row.groupId ?? row.id, row]));
const passageItem = (row: PassageItem): StudyItem => {
  const base = passageBaseByGroup.get(row.groupId ?? row.id);
  const passage: PassageItem = {
    ...row,
    passage: row.passage ?? base?.passage ?? "",
    passage2: base?.passage2,
    passageZh: row.passageZh ?? base?.passageZh ?? "",
  };
  return {
    id: passage.id, term: passage.question, zh: passage.skill, cefr: passage.cefr, topic: passage.topic,
    tier: passage.tier, passage, ...extra(passage), exampleEn: [passage.passage, passage.passage2].filter(Boolean).join("\n\n"), exampleZh: passage.passageZh, tip: passage.note,
  };
};
export const PASSAGE_ITEMS: StudyItem[] = passageData.map(passageItem);
export const WORD_SKILL_ITEMS: StudyItem[] = ([...wordSkillData, ...starterData.wordSkill, ...bridgeData.wordSkill, ...moreData.wordSkill] as WordSkillItem[]).map((wordSkill) => ({
  id: wordSkill.id, term: wordSkill.term, zh: wordSkill.skill, cefr: wordSkill.cefr, topic: wordSkill.topic,
  tier: wordSkill.tier, wordSkill, ...extra(wordSkill), exampleEn: wordSkill.prompt.replace("_____", () => wordSkill.answer), sentenceZh: wordSkill.promptZh ?? sentenceZh[wordSkill.id], tip: wordSkill.note,
}));
export const LISTENING34_ITEMS = PASSAGE_ITEMS.filter((item) => item.passage!.kind === "listening");
export const READING7_ITEMS = PASSAGE_ITEMS.filter((item) => item.passage!.kind === "reading");
// Texts written for the reading mode (V2.49). Nothing else draws them, so
// matches, practice and placement keep the questions they had.
export const READS_ITEMS: StudyItem[] = reads.map(passageItem);
export const READING_MODE_ITEMS = [...READING7_ITEMS, ...READS_ITEMS];

const wordsPerGrammar = Math.ceil(BANK_WORDS.length / grammarData.length);
export const ITEMS = [...GRAMMAR_ITEMS.slice(0, grammarData.length).flatMap((grammar, index) => [
  ...BANK_WORDS.slice(index * wordsPerGrammar, (index + 1) * wordsPerGrammar), grammar,
]), ...STARTER_WORDS, ...PHRASE_ITEMS, ...GRAMMAR_ITEMS.slice(grammarData.length)];
export const ITEM_BY_ID = new Map([...ITEMS, ...LEGACY_ITEMS, ...PART2_ITEMS, ...PARAPHRASE_ITEMS, ...PASSAGE_ITEMS, ...WORD_SKILL_ITEMS, ...READS_ITEMS].map((item) => [item.id, item]));
const numberFormat = new Intl.NumberFormat("zh-TW");
export const BANK_LABEL = `${numberFormat.format(WORDS.length)} 字庫・${numberFormat.format(GRAMMAR_ITEMS.length)} 文法・${LISTENING34_ITEMS.length} 情境聽力・${READING_MODE_ITEMS.length} 短文閱讀・${WORD_SKILL_ITEMS.length} 單字文法專練`;

export function matchesTopic(item: StudyItem, topic: Topic | "all") {
  return topic === "all" || item.topic === topic || (topic === "文法搭配" && item.part !== undefined);
}

export function savedLegacyItems(progress: Progress) {
  const bookmarks = new Set(progress.bookmarks);
  return LEGACY_ITEMS.filter(({ id }) => bookmarks.has(id) || id in progress.items || id in progress.mistakes);
}
