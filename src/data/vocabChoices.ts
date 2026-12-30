import type { StudyItem } from "../types";
import { CEFR_LEVELS, WORDS } from "./wordBank";

type Gloss = { term: string; zh: string; topic?: string };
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
  [["council", "委員會、議會"], ["counsel", "法律顧問、建議"]],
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
  [["sensible", "明智的、合理的"], ["sensitive", "敏感的"]],
  [["historic", "歷史上著名的"], ["historical", "歷史的、史實的"]],
  [["averse", "不願意的、反對的"], ["adverse", "不利的"]],
  [["markup", "加價幅度"], ["markdown", "降價幅度"]],
  [["upskilling", "提升現有技能"], ["reskilling", "學習全新技能"]],
  [["cite", "引用、引述"], ["site", "地點、工地"], ["sight", "視力、景象"]],
  [["premises", "場所、房地產"], ["premise", "前提、假設"]],
] as const;

const confusables = new Map<string, Gloss[]>();
for (const group of CONFUSABLE_GROUPS) {
  // Keep the hand-written disambiguating gloss (economical 節省成本的 vs
  // economic 經濟層面的, wave 揮手 vs waive 免除). Substituting the bank
  // gloss here silently discarded it whenever the word was in the bank.
  // The target item itself still uses its bank gloss as the correct option;
  // these entries only supply distractor glosses.
  const entries = group.map(([term, zh]) => ({ term, zh }));
  for (const entry of entries) confusables.set(entry.term, entries);
}

// Function words have small POS pools. These additional distractors keep their
// options at the target POS and within one CEFR level.
const functionWords = [
  { term: "because", zh: "因為", pos: "conj.", cefr: "A2" },
  { term: "although", zh: "雖然", pos: "conj.", cefr: "B1" },
  { term: "whereas", zh: "然而（兩項對比）", pos: "conj.", cefr: "B2" },
  { term: "provided that", zh: "只要符合以下條件", pos: "conj.", cefr: "B2" },
  { term: "even if", zh: "即使", pos: "conj.", cefr: "B1" },
  { term: "in case", zh: "以防萬一", pos: "conj.", cefr: "B2" },
  { term: "subsequent to", zh: "在某事之後", pos: "prep.", cefr: "C1" },
  { term: "according to", zh: "根據", pos: "prep.", cefr: "B1" },
  { term: "pursuant to", zh: "依照條款或命令", pos: "prep.", cefr: "C1" },
  { term: "in lieu of", zh: "代替某事物", pos: "prep.", cefr: "C1" },
  { term: "hundred", zh: "一百", pos: "num.", cefr: "A2" },
  { term: "thousand", zh: "一千", pos: "num.", cefr: "A2" },
  { term: "million", zh: "一百萬", pos: "num.", cefr: "A2" },
] as const;

// Traps whose words or glosses may not be in the bank, for the answer screen.
export const TRAP_GLOSSES: readonly Gloss[] = [...CONFUSABLE_GROUPS.flat().map(([term, zh]) => ({ term, zh })), ...functionWords];

const byPosAndLevel = new Map<string, Gloss[]>();
for (const word of [...WORDS, ...functionWords.filter(({ term }) => !wordByTerm.has(term))]) {
  const key = `${word.pos}:${word.cefr}`;
  const bucket = byPosAndLevel.get(key) ?? [];
  bucket.push(word);
  byPosAndLevel.set(key, bucket);
}

// Synonymous gloss senses: 重大的 (major) vs 重要的 (significant) are
// different strings but the same answer in zh->en mode, so a distractor
// carrying either would be a second defensible answer. Canonicalise each
// group to its first member before comparing.
const SENSE_SYNONYMS = new Map<string, string>();
for (const group of [
  ["重要", "重大"], ["巨大", "龐大"], ["高興", "愉快"], ["正確", "準確"],
  ["主要", "首要"], ["必要", "必須"], ["普通", "一般"], ["出售", "販售"],
  ["幫助", "協助"], ["使用", "利用"], ["製造", "生產"], ["修理", "修復"],
  ["選擇", "挑選"], ["同意", "贊成"], ["允許", "許可"], ["需要", "需求"],
  ["討厭", "厭惡"], ["相信", "信任"], ["公司", "企業"], ["顧客", "客戶"],
  ["員工", "職員"], ["經理", "主管"], ["合約", "契約"], ["計畫", "方案"],
  ["答案", "解答"], ["結果", "成果"], ["方法", "方式"], ["利益", "好處"],
  ["缺點", "弱點"], ["經驗", "經歷"], ["廣告", "宣傳"], ["地點", "場所", "位置"],
  ["標準", "準則"], ["規則", "規定"], ["法律", "法規"], ["政策", "方針"],
  ["組織", "機構"], ["部門", "單位"], ["管理", "經營"], ["描述", "描繪"],
  ["證明", "證實"], ["通知", "告知"], ["發布", "發表"], ["提議", "建議"],
  ["要求", "請求"], ["批准", "核准"], ["拒絕", "駁回"], ["取消", "撤銷"],
  ["延後", "推遲"], ["增加", "提高"], ["減少", "降低"], ["維持", "保持"],
  ["避免", "防止"], ["困難", "艱難"], ["收入", "收益"], ["速度", "速率"],
  ["領導", "帶領"], ["解釋", "說明"], ["迅速", "快速"], ["簡單", "容易"],
  ["聰明", "機智"], ["美麗", "漂亮"], ["便宜", "廉價"], ["昂貴", "高價"],
  ["強壯", "堅固"], ["相同", "一樣"], ["不同", "相異"], ["可能", "有可能"],
  ["有用", "有幫助"], ["危險", "有風險"], ["安全", "穩妥"], ["安靜", "寧靜"],
  ["吵鬧", "喧鬧"], ["乾淨", "清潔"], ["髒", "骯髒"], ["忙碌", "繁忙"],
  ["有名", "著名"], ["特別", "特殊"], ["奇怪", "奇特"], ["有趣", "有意思"],
  ["無聊", "乏味"], ["疲倦", "疲勞"], ["富有", "有錢"], ["貧窮", "貧困"],
  ["年輕", "年少"], ["年老", "年邁"], ["開始", "展開"], ["購買", "買入"],
  ["回答", "回覆"], ["建造", "興建"], ["禁止", "不准"], ["喜歡", "喜愛"],
  ["懷疑", "質疑"], ["知道", "了解"], ["學習", "研習"], ["教導", "教授"],
  ["價格", "價錢"], ["費用", "成本"], ["原因", "理由"], ["目標", "目的"],
  ["機會", "機遇"], ["技能", "技巧"], ["知識", "學問"], ["資訊", "訊息"],
  ["產品", "商品"], ["品質", "質量"], ["數量", "數目"], ["距離", "路程"],
  ["方向", "方位"], ["種類", "類型"], ["制度", "體制"], ["團隊", "小組"],
  ["檢查", "查核"], ["評估", "評量"], ["分析", "解析"], ["比較", "對照"],
  ["確認", "核實"], ["宣布", "公布"], ["申請", "申辦"], ["提前", "提早"],
  ["改善", "改進"], ["發展", "成長"], ["擴大", "擴充"], ["縮小", "縮減"],
  ["改變", "變更"], ["保護", "保障"],
  // Near-synonym senses that share no exact string: without these, a
  // distractor glossed 擔保 could sit beside a target glossed 保證 and
  // both would be defensible in zh->en mode.
  ["保證", "擔保", "承諾"], ["通常", "一般", "普通"], ["阻止", "防止", "避免"],
  ["取得", "獲得", "得到"], ["缺乏", "不足", "短缺"], ["結束", "終止", "完結"],
  ["執行", "實施", "落實"], ["分配", "分派", "分發"], ["促進", "推動", "推進"],
  ["供應", "提供", "供給"], ["處理", "辦理", "應付"], ["保護", "維護", "守護"],
  ["破壞", "損壞", "毀壞"], ["精確", "精準", "準確", "正確"], ["允許", "許可", "授權", "准許", "批准", "核准"],
  ["大量", "許多", "眾多"], ["聯合", "結合", "合併"], ["調查", "查核", "檢查"],
  ["能力", "才能", "本領", "技能", "技巧"], ["種類", "類別", "類型"], ["保留", "保存", "留存"],
  ["連續", "接連", "不斷"], ["關聯", "相關", "聯繫"], ["主張", "宣稱", "聲稱"],
  ["解僱", "開除", "免職"], ["利用", "運用", "使用"], ["結果", "後果", "成果"],
  ["承認", "認可", "接受"], ["管理", "治理", "經營"], ["完成", "達成", "實現"],
  // Second wave: delay/postpone/defer, modify/adjust, inspect/check and
  // place/region class glosses share no exact sense string, so a distractor
  // carrying the near-synonym gloss was a second defensible answer.
  ["延遲", "延後", "推遲", "延期", "緩辦"], ["改變", "變更", "修改", "調整", "修訂"],
  ["調查", "查核", "檢查", "檢閱", "檢驗", "核對", "審查"],
  ["地點", "場所", "位置", "地方", "區域", "地區", "地帶"],
  ["產品", "商品", "貨物"], ["材料", "素材", "資料", "物質", "東西", "物品"],
  ["裝置", "設備", "裝備", "儀器", "工具", "器械", "用具", "設施"],
  ["回答", "回覆", "回應", "反應"], ["取得", "獲得", "得到", "收到", "接到"],
  ["同意", "贊成", "接受", "承認"], ["需要", "需求", "要求", "請求"],
  ["增加", "提高", "提升", "增強"], ["減少", "降低", "削減", "下降"],
  ["限制", "約束", "限度", "界限"], ["責任", "職責", "負擔", "任務"],
  // Third wave: crucial/key, sufficient/ample, cautious/prudent and
  // conference/seminar class glosses, plus stipulate's 明文規定 beside
  // provide's 規定 sense and 認可 beside 同意 (the earlier 承認 group
  // canonicalised 認可 away from 同意 when groups overwrote each other).
  ["重要", "關鍵", "至關重要"], ["足夠", "充足", "充分"],
  ["謹慎", "審慎", "小心"], ["會議", "研討會", "討論會", "專題討論會"],
  ["規則", "規定", "明文規定"], ["同意", "認可", "贊同"],
  // Fourth wave: trade-off's 取捨/權衡 and churn's 客戶流失 beside
  // attrition's 人員流失 share no exact sense string, so either could sit
  // beside the other as a second defensible zh->en answer.
  ["取捨", "權衡"], ["流失", "客戶流失", "人員流失"],
  // Fifth wave: apportion's 分攤 beside allocate/assign's 分配,
  // discretionary's 自行裁量 beside discretion's 自由裁量, proprietary's
  // 專有 beside exclusive's 獨佔, subcontractor's 分包商 beside
  // contractor's 承包商 and ultimately's 最終 beside eventually's 終於
  // share no exact sense string.
  ["分配", "分攤"], ["自由裁量", "自行裁量"], ["獨佔", "專有"],
  ["承包商", "分包商"], ["最終", "終於", "終究"],
  // Starter words (V2.18): study/read, road/street, evening/night, desk/table,
  // see/look and the like are one answer to someone learning them.
  ["學習", "讀書", "念書", "閱讀"], ["馬路", "街道", "路"], ["夜晚", "傍晚", "晚間", "深夜"],
  ["桌子", "書桌", "辦公桌", "餐桌"], ["城市", "都市", "城鎮"], ["看見", "看到", "看", "注視"],
  ["喜歡", "熱愛", "愛"], ["拿", "搬", "提", "帶來"], ["家", "家庭", "住處", "家人"],
  ["小孩", "孩子", "寶寶", "嬰兒"], ["說", "講"], ["結束", "停止", "停下"], ["老闆", "上司"],
  ["煮飯", "烹煮", "製作", "做"], ["來", "抵達", "到達"], ["離開", "出發", "去", "前往"], ["工作", "職業", "差事"],
  ["步道", "小徑", "小路", "路徑", "途徑", "路線"],
  ["肉", "肉類", "雞肉", "魚"], ["米飯", "米", "食物"], ["水果", "蘋果"], ["人們", "男人", "女人"],
]) for (const sense of group) SENSE_SYNONYMS.set(sense, group[0]);

export function senses(gloss: string) {
  // Normalise before comparing: 汽油 vs 汽油（美式） and 重要 vs 重要的 are
  // the same sense, so a distractor carrying either would be a second
  // defensible answer even though the raw strings differ. Adverb glosses
  // end in 地 where the adjective/noun sense does not (完全地 vs 完全),
  // so strip that too, but only from longer senses: 土地/當地 are nouns
  // whose 地 is part of the word, not a suffix.
  return gloss.normalize("NFKC").split(/[、，,；;／/]/)
    .map((sense) => sense.trim().replace(/（[^）]*）/g, "").replace(/[的]$/, "")
      .replace(/(?<=..)地$/, ""))
    .map((sense) => SENSE_SYNONYMS.get(sense) ?? sense);
}

// Exact-sense comparison misses compound glosses: 謹慎低調 (discreet)
// beside 謹慎 (wary), or 會議 beside 視訊會議, share no identical sense
// string yet the distractor gloss is still defensible. Treat containment
// as overlap for pool distractors, except when the longer sense is the
// negation of the shorter (正式 vs 非正式, 必要 vs 不必要, 幾乎 vs
// 幾乎不): those are antonym distractors, not second answers.
export function sensesOverlap(a: string, b: string) {
  if (a === b) return true;
  if (a.length < 2 || b.length < 2) return false;
  const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
  if (!longer.includes(shorter)) return false;
  if (longer === `非${shorter}` || longer === `不${shorter}` ||
      longer === `無${shorter}` || longer === `未${shorter}` ||
      longer === `${shorter}不`) return false;
  return true;
}

// Two glosses can both be right without sharing a whole sense: trail's
// 步道、小徑 once stood beside 路徑、途徑. Senses that the bank glosses one word
// with (路徑、途徑、路線) count as the same meaning, and so do senses with a
// telling character in common. The pool is large, so nothing is lost by leaving
// such a word out; confusable pairs made by hand are not affected.
const together = new Map<string, Set<string>>();
for (const word of WORDS) {
  const meanings = senses(word.zh);
  for (const meaning of meanings) together.set(meaning, new Set([...together.get(meaning) ?? [], ...meanings]));
}
const COMMON = new Set("的地得使不性人者化有無可被一在成為自以員家力物事品學器機會公");
const opposite = (a: string, b: string) => ["非", "不", "無", "未"].some(no => a === no + b || b === no + a);
/** Whether both senses could answer for the same word. */
export function sensesClose(a: string, b: string) {
  return sensesOverlap(a, b) || !!together.get(a)?.has(b)
    || (!opposite(a, b) && [...a].some(char => !COMMON.has(char) && b.includes(char)));
}

function nearbyWords(item: StudyItem) {
  const index = CEFR_LEVELS.indexOf(item.cefr);
  // A beginner is only tested against other starter words, and nobody else is
  // offered "eat" as a wrong answer.
  const adjacent = item.cefr === "A1" ? ["A1"] : CEFR_LEVELS.slice(Math.max(1, index - 1), index + 2);
  const nearby = adjacent.flatMap((level) => byPosAndLevel.get(`${item.pos}:${level}`) ?? []);
  // Small POS pools (pronouns, numerals) must still yield four options.
  return nearby.length >= 8 ? nearby
    : CEFR_LEVELS.flatMap((level) => byPosAndLevel.get(`${item.pos}:${level}`) ?? []);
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
  function add(candidate: Gloss, compoundCheck = true, close = sensesClose) {
    if (seenTerms.has(candidate.term)) return;
    const meanings = senses(candidate.zh);
    const overlaps = compoundCheck
      ? meanings.some((meaning) => [...seenSenses].some((seen) => close(meaning, seen)))
      : meanings.some((meaning) => seenSenses.has(meaning));
    if (overlaps) return;
    accepted.push(candidate);
    seenTerms.add(candidate.term);
    meanings.forEach((meaning) => seenSenses.add(meaning));
  }

  // Confusable pairs are designed traps whose hand glosses intentionally
  // sit close (advice 建議 vs advise 提供建議, historic 歷史上著名的 vs
  // historical 歷史的): exact-sense rejection only, or the compound check
  // would silently disable the very pairs the group exists for.
  confusables.get(item.term)?.forEach((candidate) => add(candidate, false));
  // Prefer same-topic distractors with a similar gloss shape so the answer
  // is not the only multi-sense or same-field option, then widen in stages.
  // The final stage widens the level window but never the part of speech:
  // an all-bank fallback would make the answer the only option at its POS,
  // which is itself an elimination cue for tiny pools (pronouns, numerals).
  const nearby = nearbyWords(item);
  const senseCount = senses(item.zh).length;
  const stages = [
    nearby.filter((word) => "topic" in word && word.topic === item.topic && Math.abs(senses(word.zh).length - senseCount) <= 1),
    nearby,
    WORDS.filter((word) => word.pos === item.pos && (word.cefr !== "A1" || item.cefr === "A1")),
  ];
  // The small parts of speech may have nothing else left: then the plain check.
  for (const [stage, close] of [...stages.map(stage => [stage, sensesClose] as const), [stages[2], sensesOverlap] as const]) {
    const pool = [...stage];
    for (let remaining = pool.length; accepted.length < 4 && remaining > 0; remaining -= 1) {
      const random = Math.floor(Math.random() * remaining);
      add(pool[random], true, close);
      pool[random] = pool[remaining - 1];
    }
    if (accepted.length >= 4) break;
  }
  return accepted.slice(0, 4).map((entry) => mode === "enZh" ? entry.zh : entry.term);
}
