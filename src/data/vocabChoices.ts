import type { StudyItem } from "../types";
import { CEFR_LEVELS, WORDS } from "./wordBank";

type Gloss = { term: string; zh: string };
const wordByTerm = new Map(WORDS.map((word) => [word.term, word]));

const CONFUSABLE_GROUPS = [
  [["affect", "影響"], ["effect", "效果、結果"]],
  [["ensure", "確保"], ["assure", "向某人保證"], ["insure", "為財物投保"]],
  [["compliment", "讚美"], ["complement", "襯托、補足"]],
  [["stationery", "文具、信紙"], ["stationary", "靜止的"]],
  [["principal", "本金"], ["principle", "原則"]],
  [["adapt", "適應、改編"], ["adopt", "採納、採用"]],
  [["appraise", "估價、評估"], ["apprise", "正式告知"]],
  [["economical", "節省成本的"], ["economic", "經濟層面的"]],
  [["considerate", "體貼的"], ["considerable", "相當多的"]],
  [["comprehensive", "全面的"], ["comprehensible", "容易理解的"]],
  [["respectful", "恭敬的"], ["respective", "各自的"], ["respectable", "值得尊敬的"]],
  [["continual", "反覆發生的"], ["continuous", "持續不中斷的"]],
  [["efficient", "有效率的"], ["effective", "能達到預期效果的"]],
  [["personnel", "員工、人事"], ["personal", "個人的"]],
  [["advice", "建議"], ["advise", "提供建議、正式通知"]],
  [["device", "裝置"], ["devise", "想出、擬定"]],
  [["council", "委員會、議會"], ["counsel", "法律顧問"]],
  [["precede", "先於"], ["proceed", "繼續進行"]],
  [["expand", "擴大"], ["expend", "耗用"]],
  [["access", "使用權、進入管道"], ["excess", "超額部分"]],
  [["accept", "接受"], ["except", "除了"]],
  [["infer", "推論"], ["imply", "暗示"]],
  [["collaborate", "合作"], ["corroborate", "提供佐證"]],
  [["discreet", "謹慎低調的"], ["discrete", "彼此獨立的"]],
  [["eminent", "卓越知名的"], ["imminent", "即將發生的"]],
  [["elicit", "引出回應"], ["illicit", "非法的"]],
  [["receipt", "收據"], ["recipe", "食譜"]],
  [["waive", "免除"], ["wave", "揮手"]],
  [["brake", "煞車"], ["break", "休息時間"]],
  [["perspective", "觀點"], ["prospective", "預期將成為的"]],
  [["altogether", "總共、完全"], ["together", "一起"]],
] as const;

const confusables = new Map<string, Gloss[]>();
for (const group of CONFUSABLE_GROUPS) {
  const entries = group.map(([term, zh]) => wordByTerm.get(term) ?? { term, zh });
  for (const entry of entries) confusables.set(entry.term, entries);
}

// Function words have small POS pools. These additional distractors keep their
// options at the target POS and within one CEFR level.
const functionWords = [
  { term: "because", zh: "因為", pos: "conj.", cefr: "A2" },
  { term: "although", zh: "雖然", pos: "conj.", cefr: "B1" },
  { term: "whereas", zh: "然而（兩項對比）", pos: "conj.", cefr: "B2" },
  { term: "provided that", zh: "只要符合以下條件", pos: "conj.", cefr: "B2" },
  { term: "inasmuch as", zh: "就某個層面而言", pos: "conj.", cefr: "C1" },
  { term: "lest", zh: "以免", pos: "conj.", cefr: "C2" },
  { term: "subsequent to", zh: "在某事之後", pos: "prep.", cefr: "C1" },
  { term: "at variance with", zh: "與某事有出入", pos: "prep.", cefr: "C1" },
  { term: "pursuant to", zh: "依照條款或命令", pos: "prep.", cefr: "C2" },
  { term: "in lieu of", zh: "代替某事物", pos: "prep.", cefr: "C2" },
] as const;

const byPosAndLevel = new Map<string, Gloss[]>();
for (const word of [...WORDS, ...functionWords.filter(({ term }) => !wordByTerm.has(term))]) {
  const key = `${word.pos}:${word.cefr}`;
  const bucket = byPosAndLevel.get(key) ?? [];
  bucket.push(word);
  byPosAndLevel.set(key, bucket);
}

function senses(gloss: string) {
  return gloss.normalize("NFKC").split(/[、,;／]/).map((sense) => sense.trim());
}

function nearbyWords(item: StudyItem) {
  const index = CEFR_LEVELS.indexOf(item.cefr);
  const adjacent = CEFR_LEVELS.slice(Math.max(0, index - 1), index + 2);
  return adjacent.flatMap((level) => byPosAndLevel.get(`${item.pos}:${level}`) ?? []);
}

export function isVocabChoiceSet(item: StudyItem, mode: "enZh" | "zhEn", options: string[]) {
  const candidates = [item, ...(confusables.get(item.term) ?? []), ...nearbyWords(item)];
  const field = mode === "enZh" ? "zh" : "term";
  return options.includes(item[field]) && options.every((option) => candidates.some((word) => word[field] === option));
}

export function vocabChoices(item: StudyItem, mode: "enZh" | "zhEn") {
  const accepted: Gloss[] = [item];
  const seenTerms = new Set([item.term]);
  const seenSenses = new Set(senses(item.zh));
  function add(candidate: Gloss) {
    if (seenTerms.has(candidate.term)) return;
    const meanings = senses(candidate.zh);
    if (meanings.some((meaning) => seenSenses.has(meaning))) return;
    accepted.push(candidate);
    seenTerms.add(candidate.term);
    meanings.forEach((meaning) => seenSenses.add(meaning));
  }

  confusables.get(item.term)?.forEach(add);
  const pool = nearbyWords(item);
  // Sample without replacement without shuffling hundreds of rows per question.
  for (let remaining = pool.length; accepted.length < 4 && remaining > 0; remaining -= 1) {
    const random = Math.floor(Math.random() * remaining);
    add(pool[random]);
    pool[random] = pool[remaining - 1];
  }
  return accepted.slice(0, 4).map((entry) => mode === "enZh" ? entry.zh : entry.term);
}
