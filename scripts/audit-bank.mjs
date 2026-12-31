import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import simplifiedToTraditional from "opencc-js/dict/STCharacters";
import traditionalToSimplified from "opencc-js/dict/TSCharacters";
import taiwanVariants from "opencc-js/dict/TWVariants";

const cefrLevels = ["A2", "B1", "B2", "C1", "C2"];
const topics = ["職場辦公", "商務合約", "財務金融", "行銷營運", "人資管理", "旅遊交通", "日常溝通", "文法搭配"];
const categoryMinimums = {
  詞性變化: 55, 時態語態: 40, 主詞動詞一致: 35, 關係子句: 35, 分詞構句: 40,
  動名詞不定詞: 35, 連接詞介系詞: 45, 假設與倒裝: 40, 比較與數量: 35, 商務搭配與易混字: 60, "Part 6 句子插入": 48,
};
const positions = ["n.", "v.", "adj.", "adv.", "prep.", "conj.", "pron.", "num."];
const dictionary = (entries) => entries.split("|").map((entry) => entry.split(" "));
const st = dictionary(simplifiedToTraditional);

// These forms are also legitimate Traditional characters in their own senses,
// for example 王后, 公里, 核准 and 月台. OpenCC conversion is context-dependent.
const sharedForms = "岩伙后占斗游征采准凶干里佣台划峰";
const traditionalCharacters = new Set([
  ...dictionary(traditionalToSimplified).map(([key]) => key),
  ...st.flatMap(([, ...values]) => values),
  ...dictionary(taiwanVariants).flat(),
  ...sharedForms,
]);
const simplifiedOnly = new Set(st.map(([key]) => key).filter((key) => !traditionalCharacters.has(key)));
const errors = [];
const vocab = loadBank("toeicVocab.json");
const grammar = loadBank("toeicGrammar.json");
const part2 = loadBank("toeicPart2.json");
const paraphrase = loadBank("toeicParaphrase.json");
// Passage bank is split by kind x level band so phone updates only
// re-download the changed chunk; a row filed in the wrong band would
// silently defeat that, so band membership is audited per file.
const passageFiles = [
  ["toeicListeningFoundation.json", "listening", 1, 3],
  ["toeicListeningAdvanced.json", "listening", 4, 6],
  ["toeicReadingFoundation.json", "reading", 1, 3],
  ["toeicReadingAdvanced.json", "reading", 4, 6],
];
const passages = passageFiles.flatMap(([name, kind, minTier, maxTier]) => {
  const rows = loadBank(name);
  for (const row of rows)
    if (row.kind !== kind || row.tier < minTier || row.tier > maxTier)
      errors.push(`${name}: ${row.id} is ${row.kind}/tier ${row.tier}, expected ${kind}/tier ${minTier}-${maxTier}`);
  return rows;
});
if (existsSync(new URL("../src/data/toeicPassages.json", import.meta.url)))
  errors.push("toeicPassages.json monolith is back; passages must stay split into four band files");
const wordSkills = loadBank("toeicWordSkills.json");
const words = new Set();
const ids = new Set();
const prompts = new Set();
const vocabCefr = counter(cefrLevels);
const grammarCefr = counter(cefrLevels);
const vocabTopics = counter(topics);
const grammarTopics = counter(topics);
const grammarCats = counter(Object.keys(categoryMinimums));
const grammarParts = counter([5, 6]);
const part2Cefr = counter(cefrLevels);
const part2Topics = counter(topics);
const paraphraseCefr = counter(cefrLevels);
const paraphraseTopics = counter(topics);
const passageCefr = { listening: counter(cefrLevels), reading: counter(cefrLevels) };
const passageTiers = { listening: counter([1,2,3,4,5,6]), reading: counter([1,2,3,4,5,6]) };
const passageTopics = counter(topics);
const passageSkills = counter(["主旨","細節","推論","目的","下一步"]);
const wordSkillKinds = counter(["詞彙搭配","詞形變化","同義反義","情境填空","文法弱點"]);
const wordSkillCefr = counter(cefrLevels);
const wordSkillTiers = counter([1,2,3,4,5,6]);
const wordSkillTopics = counter(topics);
const traps = counter(["間接回答", "疑問詞陷阱", "同音／近音干擾", "重複用字干擾", "附加問句", "否定問句", "陳述句回應", "提議與請求"]);

function loadBank(name) {
  const json = JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
  if (!Array.isArray(json)) throw new Error(`${name} must contain an array`);
  return json;
}

function counter(keys) {
  return new Map(keys.map((key) => [key, 0]));
}

function count(breakdown, key, label) {
  if (!breakdown.has(key)) errors.push(`${label}: unsupported value ${JSON.stringify(key)}`);
  else breakdown.set(key, breakdown.get(key) + 1);
}

function nonempty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function canonical(value) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function unique(values, value, label) {
  if (!nonempty(value)) return;
  const key = canonical(value);
  if (values.has(key)) errors.push(`${label}: duplicate ${JSON.stringify(value)}`);
  values.add(key);
}

function auditText(label, value) {
  if (!nonempty(value)) {
    errors.push(`${label}: expected a nonempty string`);
    return;
  }
  const findings = [...new Set([...value].filter((character) => simplifiedOnly.has(character)))];
  if (findings.length) errors.push(`${label}: Simplified-only characters ${findings.join(" ")}`);
}

function auditOptions(row, length, label) {
  if (!Array.isArray(row.distractors) || row.distractors.length !== length) {
    errors.push(`${label}: expected exactly ${length} distractors`);
    return;
  }
  const options = new Set();
  unique(options, row.answer, label);
  for (const [option, value] of row.distractors.entries()) {
    auditText(`${label} distractor ${option + 1}`, value);
    unique(options, value, `${label} option`);
  }
}

function auditAnswerLength(label, rows, maxRatio = 0.4) {
  const longest = rows.filter((row) => row.answer.length > Math.max(...row.distractors.map((option) => option.length))).length;
  const ratio = rows.length ? longest / rows.length : 0;
  console.log(`${label} answer-longest: ${longest}/${rows.length} (${Math.round(ratio * 100)}%)`);
  if (ratio > maxRatio) errors.push(`${label}: correct answer is strictly longest in ${Math.round(ratio * 100)}% of questions, expected at most ${Math.round(maxRatio * 100)}%`);
  // A healthy overall ratio can hide a level-specific cue (Part 2 A2 was
  // 48% while the full bank looked random), so guard every CEFR slice.
  for (const level of cefrLevels) {
    const slice = rows.filter((row) => row.cefr === level);
    if (!slice.length) continue;
    const sliceLongest = slice.filter((row) => row.answer.length > Math.max(...row.distractors.map((option) => option.length))).length;
    const sliceRatio = sliceLongest / slice.length;
    console.log(`  ${label} ${level}: ${sliceLongest}/${slice.length} (${Math.round(sliceRatio * 100)}%)`);
    if (sliceRatio > maxRatio) errors.push(`${label} ${level}: correct answer is strictly longest in ${Math.round(sliceRatio * 100)}% of questions, expected at most ${Math.round(maxRatio * 100)}%`);
  }
}

if (vocab.length < 3747) errors.push(`Expected at least 3,747 vocabulary rows, found ${vocab.length}`);
if (grammar.length < 589) errors.push(`Expected at least 589 grammar questions, found ${grammar.length}`);
if (part2.length < 312) errors.push(`Expected at least 312 Part 2 questions, found ${part2.length}`);
if (paraphrase.length < 400) errors.push(`Expected at least 400 paraphrase questions, found ${paraphrase.length}`);
if (passages.filter((row) => row.kind === "listening").length < 366) errors.push("Expected at least 366 Part 3/4 listening questions");
if (passages.filter((row) => row.kind === "reading").length < 296) errors.push("Expected at least 296 Part 7 reading questions");
if (wordSkills.length < 480) errors.push(`Expected at least 480 word/grammar skill questions, found ${wordSkills.length}`);
if (grammar.length + wordSkills.length < 1069) errors.push(`Expected grammar + word/grammar skills to total at least 900, found ${grammar.length + wordSkills.length}`);

for (const [index, row] of vocab.entries()) {
  const label = `Vocabulary row ${index + 1}`;
  if (!Array.isArray(row) || row.length !== 8) {
    errors.push(`${label}: expected [word, ipa, pos, zh, cefr, topic, src, tier]`);
    continue;
  }
  const fields = ["word", "ipa", "pos", "zh", "cefr", "topic", "src"]; // tier is numeric, checked below
  row.slice(0, 7).forEach((value, field) => auditText(`${label} ${fields[field]}`, value));
  const [word, , pos, , cefr, topic] = row;
  unique(words, word, label);
  if (/[?@�]/.test(row[1])) errors.push(`${label}: malformed IPA ${JSON.stringify(row[1])}`);
  if (/[�+]/.test(row[3])) errors.push(`${label}: malformed gloss ${JSON.stringify(row[3])}`);
  if (!positions.includes(pos)) errors.push(`${label}: unsupported POS ${JSON.stringify(pos)}`);
  count(vocabCefr, cefr, `${label} CEFR`);
  count(vocabTopics, topic, `${label} topic`);
  const vocabTierBands = { A2: [1], B1: [2, 3], B2: [3, 4], C1: [5, 6], C2: [6] };
  if (!vocabTierBands[cefr]?.includes(row[7]))
    errors.push(`${label}: CEFR ${cefr} cannot carry explicit tier ${row[7]}`);
  if (cefr === "C1" && String(row[6]).split("+").includes("990") && row[7] !== 6)
    errors.push(`${label}: curated C1/990 word must carry tier 6`);
}

for (const [index, row] of grammar.entries()) {
  const label = `Grammar row ${index + 1}`;
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    errors.push(`${label}: expected an object`);
    continue;
  }
  for (const key of ["id", "term", "prompt", "answer", "note", "cefr", "cat", "topic"]) {
    auditText(`${label} ${key}`, row[key]);
  }
  if (!nonempty(row.id) || !/^g\d{3,}$/.test(row.id)) errors.push(`${label}: invalid ID`);
  unique(ids, row.id, label);
  unique(prompts, row.prompt, label);
  if (typeof row.prompt !== "string" || (row.prompt.match(/_+/g) ?? []).join(",") !== "_____") {
    errors.push(`${label}: prompt must contain exactly one five-underscore blank`);
  }
  auditOptions(row, 3, label);
  count(grammarCefr, row.cefr, `${label} CEFR`);
  count(grammarTopics, row.topic, `${label} topic`);
  count(grammarCats, row.cat, `${label} category`);
  count(grammarParts, row.part, `${label} part`);
}

const expressions = new Set();
for (const [kind, bank, idPattern, fields, levels, themes] of [
  ["Part 2", part2, /^p2_\d{3,}$/, ["question", "questionZh", "trap"], part2Cefr, part2Topics],
  ["Paraphrase", paraphrase, /^pp_\d{3,}$/, ["term", "prompt"], paraphraseCefr, paraphraseTopics],
]) {
  const listening = kind === "Part 2";
  for (const [index, row] of bank.entries()) {
    const label = `${kind} row ${index + 1}`;
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      errors.push(`${label}: expected an object`);
      continue;
    }
    for (const key of ["id", "answer", "note", "cefr", "topic", ...fields]) auditText(`${label} ${key}`, row[key]);
    if (!nonempty(row.id) || !idPattern.test(row.id)) errors.push(`${label}: invalid ID`);
    unique(ids, row.id, label);
    unique(prompts, listening ? row.question : row.prompt, label);
    auditOptions(row, listening ? 2 : 3, label);
    count(levels, row.cefr, `${label} CEFR`);
    count(themes, row.topic, `${label} topic`);
    if (listening) count(traps, row.trap, `${label} trap`);
    else {
      unique(expressions, row.term, label);
      if (nonempty(row.term) && nonempty(row.prompt) && row.prompt.split(row.term).length !== 2) {
        errors.push(`${label}: prompt must contain the target expression exactly once`);
      }
      if (nonempty(row.term) && nonempty(row.answer) && canonical(row.term) === canonical(row.answer)) {
        errors.push(`${label}: answer repeats the target expression`);
      }
    }
  }
  for (const [level, quantity] of levels) {
    if (level !== "C2" && quantity === 0) errors.push(`${kind}: no questions at ${level}`);
  }
}
for (const [trap, quantity] of traps) {
  if (quantity === 0) errors.push(`Part 2: no questions for ${trap}`);
}

const allowedTiers = { A2: [1, 2], B1: [2, 3], B2: [4], C1: [5, 6], C2: [6] };
for (const [index, row] of passages.entries()) {
  const label = `Passage row ${index + 1}`;
  if (!row || typeof row !== "object" || Array.isArray(row)) { errors.push(`${label}: expected an object`); continue; }
  for (const key of ["id", "kind", "cefr", "topic", "skill", "question", "answer", "note"]) auditText(`${label} ${key}`, row[key]);
  if ((row.questionIndex ?? 1) === 1) for (const key of ["passage", "passageZh"]) auditText(`${label} ${key}`, row[key]);
  if (!/^p(34|7)_\d{3,}$/.test(row.id ?? "")) errors.push(`${label}: invalid ID`);
  if ((row.kind === "listening") !== String(row.id).startsWith("p34_")) errors.push(`${label}: kind/ID mismatch`);
  unique(ids, row.id, label);
  // Passage sets share one text across questions; uniqueness applies to
  // the set, while each question stem must still be distinct.
  if ((row.questionIndex ?? 1) === 1) unique(prompts, row.passage, label);
  // Generic stems ("What is the announcement mainly about?") legitimately
  // repeat across passages; only a repeat inside one set is a defect.
  unique(prompts, `${row.groupId ?? row.id}\n${row.question}`, `${label} question`);
  auditOptions(row, 3, label);
  if (!allowedTiers[row.cefr]?.includes(row.tier)) errors.push(`${label}: CEFR ${row.cefr} cannot map to tier ${row.tier}`);
  const words = String(row.passage ?? "").trim().split(/\s+/).filter(Boolean).length;
  if ((row.questionIndex ?? 1) === 1 && (words < 18 || words > 95)) errors.push(`${label}: passage has ${words} words, expected short 18-95`);
  if (!String(row.question ?? "").endsWith("?")) errors.push(`${label}: question must end with ?`);
  if (row.passage2 !== undefined) {
    auditText(label + " passage2", row.passage2);
    unique(prompts, row.passage2, label);
    const second = String(row.passage2).trim().split(/\s+/).length;
    if (row.kind !== "reading" || row.questionIndex !== 1 || second < 18 || second > 95 ||
        words + second < 140 || words + second > 220) errors.push(label + ": invalid double passage");
  }
  if (passageCefr[row.kind]) {
    count(passageCefr[row.kind], row.cefr, `${label} CEFR`);
    count(passageTiers[row.kind], row.tier, `${label} tier`);
  } else errors.push(`${label}: unsupported kind ${JSON.stringify(row.kind)}`);
  count(passageTopics, row.topic, `${label} topic`);
  count(passageSkills, row.skill, `${label} skill`);
}
for (const kind of ["listening", "reading"]) {
  for (const [level, quantity] of passageCefr[kind]) if (level !== "C2" && quantity < 7) errors.push(`${kind}: only ${quantity} questions at ${level}, expected at least 7`);
  for (const [tier, quantity] of passageTiers[kind]) if (quantity < 7) errors.push(`${kind}: only ${quantity} questions at tier ${tier}, expected at least 7`);
  // CEFR inflation guard: TOEIC tops out in the C1 band, and a bank where
  // over a third of short passages claim C1 misroutes level-window play.
  const total = [...passageCefr[kind].values()].reduce((sum, quantity) => sum + quantity, 0);
  const c1Share = passageCefr[kind].get("C1") / total;
  if (c1Share > 0.32) errors.push(`${kind}: C1 share ${Math.round(c1Share * 100)}% exceeds 32%, CEFR labels are inflated`);
}
// Passage-set guard: companions must share text/level/topic with their
// base question, carry contiguous indices, and exist in real depth for
// both kinds (one-question passages were the long-standing format gap).
{
  const groups = new Map();
  for (const row of passages) {
    const groupId = row.groupId ?? row.id;
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(row);
  }
  let multiSets = { listening: 0, reading: 0 };
  for (const [groupId, rows] of groups) {
    const sorted = [...rows].sort((a, b) => (a.questionIndex ?? 1) - (b.questionIndex ?? 1));
    if (rows.length > 1) multiSets[rows[0].kind] += 1;
    for (const [index, row] of sorted.entries()) {
      if ((row.questionIndex ?? 1) !== index + 1) errors.push(`Passage set ${groupId}: questionIndex must be contiguous from 1`);
      if ((row.questionCount ?? 1) !== rows.length) errors.push(`Passage set ${groupId}: questionCount must equal set size`);
      for (const key of ["kind", "cefr", "tier", "topic"])
        if (row[key] !== sorted[0][key]) errors.push(`Passage set ${groupId}: ${key} differs within the set`);
    }
    if (rows.length > 1 && (!sorted[0].passage || !sorted[0].passageZh)) errors.push(`Passage set ${groupId}: first question must carry the passage text companions inherit`);
    // Runtime invariants: companionCorrect reports only the previous
    // question as Q1 and companionBase looks the base up by groupId, so
    // sets are capped at 2 and groupId must be the first question's id.
    // A 3-question set or renamed groupId must update that code first.
    if (rows.length > 2) errors.push(`Passage set ${groupId}: ${rows.length} questions, runtime companion handling supports at most 2`);
    if (rows.length > 1 && groupId !== sorted[0].id) errors.push(`Passage set ${groupId}: groupId must equal first question id ${sorted[0].id}`);
    if (new Set(rows.map((row) => row.skill)).size !== rows.length)
      errors.push(`Passage set ${groupId}: companion questions must test different skills`);
    // Companion leakage: feedback for Q1 is shown before Q2 in a locked
    // passage queue, so another question's stem/distractors must not carry
    // this question's answer verbatim (or vice versa). That turns the
    // second item into elimination of a known-correct phrase instead of
    // comprehension, and can also make a distractor look endorsed.
    for (const row of rows) for (const other of rows) {
      if (row === other) continue;
      const answer = canonical(row.answer);
      if (answer.length < 10) continue;
      const exposed = [other.question, ...(other.distractors ?? [])].map(canonical);
      if (exposed.some((text) => text === answer || text.includes(answer)))
        errors.push(`Passage set ${groupId}: ${other.id} exposes the answer to ${row.id} (${JSON.stringify(row.answer)})`);
    }
  }
  const multiSetMinimums = { listening: 55, reading: 80 };
  for (const kind of ["listening", "reading"])
    if (multiSets[kind] < multiSetMinimums[kind]) errors.push(`${kind}: only ${multiSets[kind]} multi-question passage sets, expected at least ${multiSetMinimums[kind]}`);
  console.log(`Passage sets: listening ${multiSets.listening}, reading ${multiSets.reading} multi-question sets`);
}
// Near-duplicates across sets (same gate-change scenario once shipped as
// both a listening and a reading item) and templated explanation tails
// (five stock endings once covered 81% of passage notes) both teach
// pattern-matching instead of comprehension.
{
  const tokenSet = (text) => new Set(String(text).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean));
  const jaccard = (a, b) => { let hit = 0; for (const token of a) if (b.has(token)) hit += 1; return hit / (a.size + b.size - hit); };
  const bases = passages.filter((row) => (row.questionIndex ?? 1) === 1)
    .map((row) => ({ id: row.id, tokens: tokenSet(row.passage) }));
  for (let i = 0; i < bases.length; i += 1) for (let j = i + 1; j < bases.length; j += 1)
    if (jaccard(bases[i].tokens, bases[j].tokens) > 0.35)
      errors.push(`Passages ${bases[i].id}/${bases[j].id}: near-duplicate passage text`);
  const qa = passages.map((row) => ({ id: row.id, group: row.groupId ?? row.id, tokens: tokenSet(`${row.question} ${row.answer}`) }));
  for (let i = 0; i < qa.length; i += 1) for (let j = i + 1; j < qa.length; j += 1)
    if (qa[i].group !== qa[j].group && jaccard(qa[i].tokens, qa[j].tokens) > 0.6)
      errors.push(`Passages ${qa[i].id}/${qa[j].id}: near-duplicate question and answer`);
  // Stock strategy tails once covered 561/662 notes (30 endings, each
  // under the old 8% cap). The feedback panel already adds a per-skill
  // next-check line, so the note itself must stay evidence-specific.
  const stockTails = new Set([
    "留意 although、yet、despite 等轉折，結論通常落在轉折之後",
    "同義改寫可以接受，但數字、日期與對象必須與原文完全一致",
    "把因果鏈排順序，倒置因果或把相關當因果的選項不成立",
    "注意否定與限制詞，選項只要多加一個原文沒有的條件就不成立",
    "把選項逐一代回原句，人物、地點或先後順序對不上就排除",
    "核對原文的時間、數字與對象，只重複字眼但關係不對的選項要排除",
    "正確推論不會新增原文沒有的人物、原因或承諾",
    "語氣詞如 probably、likely 顯示不確定，選項不能說得比原文更絕對",
    "推論必須能由兩處以上線索共同支持，單一字眼聯想不夠",
    "先確認誰答應做什麼，再排除由另一方負責的行動",
    "先定位含答案資訊的句子，再檢查選項是否偷換主詞、時間或條件",
    "細節題以原文陳述為準，合理但未提及的延伸不能選",
    "先分清已明說的事實與可推得的結論，過度延伸的選項排除",
    "先找請求、通知或邀請的動詞句，目的通常就藏在那裡",
    "開頭交代背景不等於目的，結尾的要求往往才是重點",
    "下一步看結尾的請求、承諾與期限，並確認執行者是誰",
    "條件句先看條件是否成立，未觸發的後續行動不能選",
    "目的看說話者希望對方理解或採取的行動，不只看背景資訊",
    "目的選項應涵蓋整段意圖，只對應單一細節的通常太窄",
    "時間順序要對：已完成的事不能再當成下一步",
    "結尾的提議若被接受，下一步通常就是執行該提議",
    "主旨須涵蓋整篇，局部細節即使正確也不是主旨",
    "若是公告或信件，先看收件人需要知道或配合的事項",
    "標題式選項要能預測全文內容，只吸引注意但偏離內容的要排除",
    "不要把希望或猜測當承諾，只有明確答應的行動才算下一步",
    "正確主旨不應比原文更廣，也不能漏掉主要目的",
    "區分「提到什麼」與「為什麼說」，只重述話題的選項不夠",
    "若選項只提到例子或數字，通常只是細節而非主旨",
    "把每句功能串起來：通知、原因與後續合起來才是整篇重點",
    "先看開頭與結尾是否指向同一主題，再排除只對應一段的選項",
  ]);
  for (const row of passages) {
    const tail = String(row.note).split("。").filter(Boolean).at(-1);
    if (stockTails.has(tail))
      errors.push(`Passage ${row.id}: stock strategy tail in explanation; keep the note evidence-specific`);
  }
}

const wordSkillAllowedTiers = { A2: [1], B1: [2, 3], B2: [3, 4], C1: [5, 6], C2: [6] };
for (const [index, row] of wordSkills.entries()) {
  const label = `Word skill row ${index + 1}`;
  if (!row || typeof row !== "object" || Array.isArray(row)) { errors.push(`${label}: expected an object`); continue; }
  for (const key of ["id", "skill", "term", "prompt", "answer", "note", "cefr", "topic"]) auditText(`${label} ${key}`, row[key]);
  // Legacy IDs are three digits (ws_101..ws_995, also saved-progress keys,
  // so they must keep validating); the bank outgrew that space and new
  // items continue at ws_1000+, hence three-or-more digits, never fewer.
  if (!/^ws_\d{3,}$/.test(row.id ?? "")) errors.push(`${label}: invalid ID`);
  unique(ids, row.id, label);
  unique(prompts, row.prompt, label);
  auditOptions(row, 3, label);
  count(wordSkillKinds, row.skill, `${label} skill`);
  count(wordSkillCefr, row.cefr, `${label} CEFR`);
  count(wordSkillTiers, row.tier, `${label} tier`);
  count(wordSkillTopics, row.topic, `${label} topic`);
  if (!wordSkillAllowedTiers[row.cefr]?.includes(row.tier)) errors.push(`${label}: CEFR ${row.cefr} cannot map to tier ${row.tier}`);
  const blanks = (String(row.prompt ?? "").match(/_+/g) ?? []).join(",");
  if (row.skill === "同義反義") {
    if (blanks) errors.push(`${label}: synonym/antonym prompt must not contain a blank`);
    if (!String(row.prompt).includes(`“${row.term}”`)) errors.push(`${label}: prompt must quote its target term`);
    // Context-free synonym templates ("Which word is closest in meaning
    // to X?") leave polysemous terms ambiguous (job = position/task) and
    // teach dictionary matching, not TOEIC context reading.
    if (/^(In business English, )?[Ww]hich word is (closest|opposite) in meaning/.test(String(row.prompt)))
      errors.push(`${label}: synonym/antonym prompt needs a context sentence, not a bare template`);
  } else if (blanks !== "_____") errors.push(`${label}: prompt must contain exactly one five-underscore blank`);
  if (String(row.note ?? "").length < 8) errors.push(`${label}: explanation is too short`);
  if (/需依[^，。]*判斷/.test(String(row.note ?? ""))) errors.push(`${label}: templated explanation tail`);
  if (Array.isArray(row.distractors) && row.distractors.some((option) => canonical(option) === canonical(row.term) && canonical(option) !== canonical(row.answer))) {
    errors.push(`${label}: distractor repeats the target term`);
  }
}
for (const [skill, quantity] of wordSkillKinds) if (quantity < 96) errors.push(`Word skills: only ${quantity} ${skill} questions, expected at least 96`);
for (const [level, quantity] of wordSkillCefr) if (level !== "C2" && quantity < 40) errors.push(`Word skills: only ${quantity} questions at ${level}, expected at least 40`);
for (const [tier, quantity] of wordSkillTiers) if (quantity < 35) errors.push(`Word skills: only ${quantity} questions at tier ${tier}, expected at least 35`);
// True C2 headwords are rare in a TOEIC bank; do not inflate C1 labels to
// fill a quota. C1 vocabulary is split across difficulty tiers 5/6 in code.
for (const [level, quantity] of vocabCefr) {
  const minimum = level === "C2" ? 0 : 300;
  if (quantity < minimum) errors.push(`Vocabulary: only ${quantity} words at ${level}, expected at least ${minimum}`);
}
// TOEIC tops out in the C1 band: no vocabulary row may carry a C2 label,
// and C1 share is capped at 24% (tightened 2026-12-23 after the honest-band
// pass brought it from 31.6% to 21.9%; a 32% cap no longer guarded anything).
if (vocabCefr.get("C2") > 0) errors.push(`Vocabulary: ${vocabCefr.get("C2")} words labelled C2; TOEIC ceiling is C1, use tier for 990 depth`);
if (vocabCefr.get("C1") / vocab.length > 0.24)
  errors.push(`Vocabulary: C1 share ${Math.round(vocabCefr.get("C1") / vocab.length * 100)}% exceeds 24%, CEFR labels are inflated`);
// Cross-bank level consistency: when a target word also lives in the
// vocabulary bank, synonym/context/word-form drills must label it within
// one CEFR band of the vocabulary entry. Grammar-concept drills (inversion,
// comparatives) may legitimately sit above the headword level, so
// 文法弱點 is exempt; phrases are not headwords either.
{
  const vocabLevel = new Map(vocab.map(([word, , , , cefr]) => [canonical(word), cefrLevels.indexOf(cefr)]));
  for (const row of wordSkills) {
    if (row.skill === "文法弱點" || /\s/.test(row.term ?? "")) continue;
    const headword = vocabLevel.get(canonical(row.term ?? ""));
    if (headword !== undefined && Math.abs(cefrLevels.indexOf(row.cefr) - headword) > 1)
      errors.push(`Word skill ${row.id}: term ${JSON.stringify(row.term)} labelled ${row.cefr} but vocabulary bank says ${cefrLevels[headword]}`);
  }
  for (const row of paraphrase) {
    if (/\s/.test(row.term ?? "")) continue;
    const headword = vocabLevel.get(canonical(row.term ?? ""));
    if (headword !== undefined && Math.abs(cefrLevels.indexOf(row.cefr) - headword) > 1)
      errors.push(`Paraphrase ${row.id}: term ${JSON.stringify(row.term)} labelled ${row.cefr} but vocabulary bank says ${cefrLevels[headword]}`);
  }
  // Near-duplicate drills: same term, answer and distractor set teaches
  // nothing the second time; vary the context or the options instead.
  const drillKeys = new Map();
  for (const row of wordSkills) {
    const key = [canonical(row.term ?? ""), canonical(row.answer ?? ""),
      ...(row.distractors ?? []).map(canonical).sort()].join("|");
    if (drillKeys.has(key)) errors.push(`Word skill ${row.id}: near-duplicate of ${drillKeys.get(key)} (same term, answer and distractors)`);
    else drillKeys.set(key, row.id);
  }
  // Same term + same skill must not drift more than one CEFR band apart.
  // Grammar-concept drills are exempt: "is" in a neither/nor sentence is
  // honestly harder than "is" after a singular subject.
  const termSkillLevels = new Map();
  for (const row of wordSkills) {
    if (row.skill === "文法弱點") continue;
    const key = `${canonical(row.term ?? "")}|${row.skill}`;
    const level = cefrLevels.indexOf(row.cefr);
    const seen = termSkillLevels.get(key);
    if (seen && Math.abs(seen.level - level) > 1)
      errors.push(`Word skill ${row.id}: ${row.term} (${row.skill}) labelled ${row.cefr} but ${seen.id} says ${cefrLevels[seen.level]}`);
    else if (!seen) termSkillLevels.set(key, { level, id: row.id });
  }
}
// Guard against templated fake-English distractors returning to WordSkills.
const fakeDistractor = /\b(only|paper)$|\byesterday$|^(although is|despite of)$/i;
for (const row of wordSkills) {
  for (const option of row.distractors ?? []) {
    if (fakeDistractor.test(option) || (/\bof$/i.test(option) && !/^(because|instead|in spite|for the sake|in charge|in advance|on behalf|in lieu|in view|in light|in place) of$/i.test(option))) {
      errors.push(`Word skill ${row.id}: fake-English distractor ${JSON.stringify(option)}`);
    }
  }
}
// Near-duplicate WordSkills prompts (same skill, trivial noun/time swap such
// as "starts at 10 a.m." vs "starts at 9 a.m. sharp") and copy-pasted or
// tautological explanations ("X 表示 Y") teach pattern-matching, not usage.
// Every explanation must be unique, context-specific and long enough to
// name the clue or the distractor contrast.
{
  const stop = new Set(["the", "a", "an", "to", "of", "for", "in", "on", "is", "are", "will", "which", "word", "option", "closest", "meaning", "opposite", "used", "here"]);
  const tokens = (text) => new Set(String(text).toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w && !stop.has(w)));
  const seenNotes = new Map();
  for (const row of wordSkills) {
    if (seenNotes.has(row.note)) errors.push(`Word skill ${row.id}: explanation duplicates ${seenNotes.get(row.note)}`);
    else seenNotes.set(row.note, row.id);
    if (String(row.note ?? "").length < 18) errors.push(`Word skill ${row.id}: explanation too short to teach the context clue`);
  }
  const bySkill = new Map();
  for (const row of wordSkills) {
    const list = bySkill.get(row.skill) ?? [];
    list.push({ id: row.id, tokens: tokens(row.prompt) });
    bySkill.set(row.skill, list);
  }
  for (const [skill, list] of bySkill) {
    for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i].tokens; const b = list[j].tokens;
      let hit = 0; for (const token of a) if (b.has(token)) hit += 1;
      if (hit / (a.size + b.size - hit) > 0.72)
        errors.push(`Word skills ${list[i].id}/${list[j].id}: near-duplicate ${skill} prompts`);
    }
  }
}
for (const [level, quantity] of grammarCefr) if (level !== "C2" && quantity < 30) errors.push(`Grammar: only ${quantity} questions at ${level}, expected at least 30`);

// 990-pool guards: honest CEFR labels stay separate from difficulty tier.
// Curated C1 discriminators carry the 990 source tag and enter tier 6 in
// code; every question mode also needs a deep true-C2 slice so high-MMR
// play does not recycle a handful of items.
const curated990 = vocab.filter((row) => row[4] === "C1" && String(row[6]).split("+").includes("990")).length;
if (curated990 < 120) errors.push(`Vocabulary: only ${curated990} curated C1/990 words, expected at least 120`);
// 990 training difficulty (tier 6) is decoupled from CEFR: TOEIC tops out
// in the C1 band, so high-frequency C1 questions may carry an explicit
// tier 6 instead of an inflated C2 label. Guard tier-6 pool depth, never
// a C2 quota, so editors are not pushed to relabel or add obscure items.
const tier6Count = (rows) => rows.filter((row) => row.tier === 6).length;
const tier6Minimums = [
  ["Grammar", tier6Count(grammar), 100], ["Part 2", tier6Count(part2), 45],
  ["Paraphrase", tier6Count(paraphrase), 65],
  ["Part 3/4", passageTiers.listening.get(6), 60],
  ["Part 7", passageTiers.reading.get(6), 55],
  ["Word skills", wordSkillTiers.get(6), 38],
];
for (const [label, quantity, minimum] of tier6Minimums) {
  if (quantity < minimum) errors.push(`${label}: only ${quantity} tier-6 (990) questions, expected at least ${minimum}`);
}
// Quota floors once sat at current counts, so honest demotions failed the
// audit and editors inflated labels to pass. Floors now guard depth only;
// this cap guards the other direction: no bank may label over a third of
// its items C1 (grammar once reached 34.8% on B2 form/collocation items).
// An option that repeats the word beside the blank ("entitled for" before
// "for") or stacks two prepositions can be crossed out without knowing English.
{
  const preposition = new Set("to for of in on at by with from about into over off against through between among upon".split(" "));
  const starter = JSON.parse(readFileSync(new URL("../src/data/toeicStarter.json", import.meta.url), "utf8"));
  const bridge = JSON.parse(readFileSync(new URL("../src/data/toeicBridge.json", import.meta.url), "utf8"));
  const more = JSON.parse(readFileSync(new URL("../src/data/toeicMore.json", import.meta.url), "utf8"));
  for (const row of [...grammar, ...starter.grammar, ...bridge.grammar, ...wordSkills, ...starter.wordSkill, ...bridge.wordSkill, ...more.grammar, ...more.wordSkill]) {
    const beside = String(row.prompt).match(/([\w'-]*) ?_____ ?([\w'-]*)/);
    if (!beside) continue;
    const [before, after] = beside.slice(1).map(word => word.toLowerCase());
    const words = option => String(option).toLowerCase().match(/[\w'-]+/g) ?? [""];
    const stacks = option => words(option).length > 1 && preposition.has(words(option).at(-1)) && preposition.has(after);
    for (const option of [row.answer, ...row.distractors])
      if (words(option)[0] === before || words(option).at(-1) === after || (stacks(option) && !stacks(row.answer)))
        errors.push(`${row.id}: option "${option}" clashes with the word beside the blank and gives the answer away`);
  }
}
for (const [label, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Word skills", wordSkills]]) {
  const share = rows.filter((row) => row.cefr === "C1" || row.cefr === "C2").length / rows.length;
  if (share > 0.32) errors.push(`${label}: C1 share ${Math.round(share * 100)}% exceeds 32%, CEFR labels are inflated`);
}
// Explicit tiers must stay within one band of the honest CEFR label:
// C1 may train at tier 6, but an A2/B1 label must not jump to 990 depth.
const explicitTierBands = { A2: [1, 2], B1: [2, 3], B2: [3, 4], C1: [5, 6], C2: [6] };
for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase]]) {
  for (const row of rows) {
    if (!explicitTierBands[row.cefr]?.includes(row.tier)) {
      errors.push(`${bankName} ${row.id}: CEFR ${row.cefr} cannot carry explicit tier ${row.tier}`);
    }
  }
}
// Tier 5 is the C1/990-training band (rankSystem labels it 鑽石大師 C1):
// a B2 label at tier 5 inflates the 990 pool and misroutes the level
// window. Genuine traps are relabelled C1/tier 5; ordinary B2 items
// train at tier 4. Zero tolerance across every bank.
for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Passages", passages], ["Word skills", wordSkills]]) {
  for (const row of rows) {
    if (row.cefr === "B2" && row.tier === 5)
      errors.push(`${bankName} ${row.id}: B2 must not carry tier 5 (relabel C1 if truly high-band, else tier 4)`);
  }
}
// Foundation listening/reading notes were one-line summaries (median
// under 20 chars): basic learners need the evidence sentence, not just
// the conclusion. Short notes must quote it; fragments do not count.
for (const row of passages.filter((row) => row.tier <= 3)) {
  const evidence = row.note.match(/證據句：「([^」]+)」/)?.[1];
  if (row.note.length < 30 && !evidence)
    errors.push(`Passage ${row.id}: foundation explanation too short without an evidence quote`);
  if (evidence && evidence.trim().split(/\s+/).length < 4)
    errors.push(`Passage ${row.id}: evidence quote is a fragment ${JSON.stringify(evidence)}`);
}
// Pool depth must not be bought by inflating easy high-frequency items:
// these audited B1/B2 questions (basic connectors, common phrasal verbs,
// everyday workplace nouns) were once labelled C1/tier 6 to meet the 990
// minimums. They stay in their honest band; genuine C1 discriminators
// (inversion, indirect answers, formal paraphrase, word-form traps) fill
// tier 6 instead.
const demotedFrom990 = new Set([
  "g277", "g278", "g279", "g280", "g281", "g282", "g284", "g285", "g424", "g439", "g440", "g443", "g452",
  "p2_186", "p2_187", "p2_188", "p2_203", "p2_204", "p2_250", "p2_251", "p2_252", "p2_265", "p2_266",
  "p2_267", "p2_282", "p2_283", "p2_284", "p2_298",
  "pp_209", "pp_210", "pp_211", "pp_212", "pp_213", "pp_214", "pp_215", "pp_216", "pp_217", "pp_218",
  "pp_219", "pp_220", "pp_221", "pp_222", "pp_223",
  "ws_318", "ws_319", "ws_418", "ws_419", "ws_420", "ws_639", "ws_717", "ws_718", "ws_719", "ws_720",
  "ws_828", "ws_830", "ws_831", "ws_924", "ws_927",
  // 2026-12-23 honest-band audit: everyday phrases / domain nouns are not C1.
  "g352", "g462", "g480", "ws_549", "ws_709", "ws_712", "p2_052", "p2_131", "p2_171",
  "pp_168", "pp_186", "pp_273", "pp_275", "pp_276", "pp_279", "pp_280", "pp_286", "pp_308", "pp_310",
  // Domain-definition phrases are B2/tier 5, not genuine C1 discriminators;
  // confusable-pair items (oversee/overlook, imply/infer, ...) fill tier 6.
  "pp_284", "pp_285", "pp_295", "pp_297", "pp_299", "pp_301", "pp_302", "pp_304", "pp_306",
  "pp_307", "pp_311", "pp_312", "pp_313", "pp_314", "pp_315", "pp_317", "pp_318", "pp_321",
  "pp_323", "pp_324",
  // Basic agreement/connectors demoted from tier 6 in the same audit round.
  "g473", "g479", "g483", "g488", "g493", "g494", "g499", "g500",
  "p2_219", "p2_220", "p2_294",
  // 2026-12-23 P1 boundary/C1-inflation audit: however-template insertion,
  // B2 collocations with Part-6 padding, confusable-pair and simple
  // indirect-answer items stay in their honest band.
  "g517", "g518", "g519", "g520", "g521", "g522", "g523", "g524",
  "g541", "g542", "g543", "g544", "g545", "g546", "g547", "g548",
  "g415", "g416", "g422", "g423", "g453", "g457", "g458", "g459",
  "g461", "g463", "g464", "g465", "g468", "g470", "g475", "g476",
  "g482", "g485", "g486", "g489", "g490", "g491", "g492", "g495",
  "g496", "g497", "g498", "g239", "g418", "g419", "g447", "g450",
  "g451", "ws_550", "ws_551", "ws_559", "ws_591", "ws_593", "ws_595", "ws_596",
  "ws_622", "ws_626", "ws_629", "ws_632", "ws_634", "ws_635", "ws_670", "ws_671",
  "ws_674", "ws_675", "ws_677", "ws_679", "ws_974", "ws_710", "pp_325", "pp_326",
  "pp_327", "pp_328", "pp_329", "pp_330", "pp_331", "pp_332", "pp_333", "pp_334",
  "pp_335", "pp_336", "pp_337", "pp_338", "pp_341", "pp_344", "pp_345", "pp_346",
  "pp_347", "pp_348", "pp_349", "pp_351", "pp_352", "pp_146", "pp_147", "pp_148",
  "pp_149", "pp_153", "pp_155", "pp_156", "pp_159", "pp_163", "pp_164", "p2_005",
  "p2_008", "p2_011", "p2_015", "p2_018", "p2_036", "p2_038", "p2_060", "p2_067",
  "p2_071", "p2_073", "p2_076", "p2_078", "p2_091", "p2_094", "p2_099", "p2_107",
  "p2_110", "p2_113", "p2_118", "p2_139", "p2_146", "p2_150", "p2_155",
  // 2026-12-23 true-C1 refill round: basic comparatives/agreement, everyday
  // collocations, one-step synonyms and definition-in-prompt domain nouns
  // demoted to B2/tier 4; confusable-pair and sense-discrimination items
  // (sensible/sensitive, sanction, tabled, principal/principle, ...) refill
  // Part 6, paraphrase and word skills instead.
  "g121", "g359", "g402", "g404", "g471", "g481", "g571", "g574", "g576",
  "pp_173", "pp_182", "pp_185", "pp_188", "pp_194", "pp_277", "pp_281", "pp_294",
  "ws_216", "ws_589", "ws_638", "ws_640", "ws_857", "ws_859", "ws_864",
  "ws_887", "ws_889", "ws_891", "ws_918", "ws_926", "ws_975",
  // 2026-12-23 quality patrol: stationery/stationary is a B2 confusable
  // pair (vocabulary bank B2/tier 4), not a C1/tier-5 discriminator.
  "ws_982", "g356",
  // 2026-12-23 quality patrol: oversee duplicate drill and cold proscribe
  // item rewritten as B2 prohibit; neither re-enters the 990 pool.
  "ws_553", "ws_1008",
  // 2026-12-23 true-C1 refill (task A): boundary B2 items (locative
  // inversion g128, proceeds agreement g129, one-step synonyms, everyday
  // collocations, straightforward Part 2 inference) demoted to B2/tier 4
  // after genuine C1 discriminators (mixed conditional, second-sense
  // paraphrase, confusable pairs, conditional Part 2) refilled tier 6.
  "g054", "g127", "g128", "g129", "g161", "g235", "g319", "g357", "g582", "g594",
  "pp_165", "pp_172", "pp_177", "pp_291",
  "p2_184", "p2_236", "p2_304", "p2_311",
  "ws_114", "ws_116", "ws_118", "ws_119", "ws_120", "ws_317",
  // 2026-12-23 paraphrase true-C1 refill (pp_373-pp_388: sanction/oversight/
  // damages/provision second-sense and formal-phrase discriminators):
  // one-step B2 synonyms demoted to B2/tier 4 in the same round.
  "pp_196", "pp_225", "pp_226", "pp_300",
  // 2026-12-23 quality patrol: whatever-determiner grammar, one-step
  // synonyms (volatile/autonomy) and straightforward conditional Part 2
  // answers demoted to B2/tier 4; genuine C1 Part 2 items (ratify,
  // qualified opinion, accrued fees, falls through) refilled tier 6.
  "g158", "pp_290", "pp_292",
  "p2_020", "p2_292", "p2_297", "p2_300", "p2_306", "p2_313",
  // 2026-12-23 quality patrol: contingency-plan collocation, standard
  // third conditional, far-from-being, principal/principle and
  // prospective/perspective are B2 discriminators (vocabulary bank also
  // labels principal/prospective B2/tier 4), not C1/tier-6 items.
  "ws_597", "ws_951", "ws_960", "ws_981", "ws_986",
  // 2026-12-23 started-callback round: one-step synonyms, basic agreement
  // and straightforward Part 2 answers demoted after genuine C1 refill
  // (g618-g623, p2_325-p2_328, pp_407-pp_412, ws_1018-ws_1021).
  "pp_288", "pp_391", "pp_392", "pp_401", "pp_402",
  "g088", "g228", "g231", "g568", "g599", "g605", "g610",
  "ws_414", "ws_823", "ws_949", "ws_967",
  "p2_157", "p2_233", "p2_278", "p2_280", "p2_307",
  // 2026-12-23 quality patrol: one-step paraphrase synonyms demoted to
  // B2/tier 4 after genuine C1 discriminators (pp_413-pp_416:
  // prospectively, net of, out of hand, a formality) refilled tier 6.
  "pp_008", "pp_150", "pp_162", "pp_169",
  // 2026-12-23 AI-reveal round: one-step synonyms / straightforward
  // answers demoted after genuine C1 refill (g624-g627, p2_329-p2_334,
  // pp_417-pp_422, ws_1022-ws_1025).
  "g227", "g238", "g580", "g619",
  "p2_201", "p2_296", "p2_312", "p2_314", "p2_328",
  "pp_161", "pp_181", "pp_224", "pp_229", "pp_287", "pp_396",
  "ws_514", "ws_219", "ws_218", "ws_320",
  // 2026-12-23 SW/reveal round: party/account-for one-step senses, B2
  // comply/obsolete/economical and plain B2 passage detail demoted after
  // genuine C1 refill (pp_423-pp_425, ws_1026-ws_1027).
  "pp_389", "pp_390", "ws_989", "ws_993", "ws_995",
  "p34_153", "p34_160", "p34_161", "p7_055",
  // 2026-12-23 non-passage quality patrol: basic agreement/comparative,
  // one-step synonyms, everyday collocations and domain nouns demoted to
  // B2/tier 4 after genuine C1 refill (g638-g646, p2_337-p2_342,
  // pp_430-pp_435, ws_1034-ws_1045).
  "g581", "g583", "g586", "g591", "g596", "g614", "g630", "g632", "g636", "g637",
  "p2_166", "p2_301", "p2_310", "p2_315", "p2_333", "p2_334",
  "pp_419", "pp_420", "pp_421", "pp_423", "pp_425", "pp_427",
  "ws_214", "ws_220", "ws_315", "ws_316", "ws_994", "ws_1023",
  "ws_1030", "ws_1031", "ws_1032", "ws_1033",
  // 2026-12-23 non-passage patrol II: items whose headword had already
  // been demoted to B2 in the vocab bank (waive/mitigate/albeit/
  // respective/stringent/provisional/volatile/benchmark/reluctance/
  // remedy/forthcoming/interim class) plus plain wh-/conditional
  // Part 2 items and whatever-determiner grammar stay B2/tier 4;
  // genuine C1 discriminators (would sooner/so-great inversion,
  // short of/make good on paraphrase, fall short of/take exception
  // to word skills) were added first so pool depth holds honestly.
  "g426", "g646", "pp_145", "pp_174", "pp_393", "pp_394", "pp_403",
  "ws_518", "ws_637", "ws_886", "ws_890", "ws_1016", "ws_1020", "ws_1021",
  "p2_080", "p2_116",
  // 2026-12-23 surface-cue patrol: basic agreement/conditional word-form
  // and everyday paraphrase items demoted after genuine C1 discriminators
  // (the-comparative, inversion, second-sense paraphrase) were added first.
  "g641", "g643", "g644", "g645", "g650",
  "p2_299", "p2_345", "p2_346",
  "pp_356", "pp_381", "pp_382", "pp_398", "pp_439", "pp_441",
  "ws_515", "ws_1015", "ws_1022", "ws_1029", "ws_1046",
  // 2026-12-23 pool-deepening round: genuine C1 confusable/second-sense
  // items (ws_1061-1072, pp_448-459) added first, then one-step-synonym
  // and everyday-phrase items demoted to their honest B2 band.
  "ws_988", "ws_965", "ws_1025", "ws_1056", "ws_1057", "ws_1058",
  "pp_167", "pp_176", "pp_200", "pp_202", "pp_442", "pp_444", "pp_446",
]);
for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Word skills", wordSkills], ["Passage", passages]]) {
  for (const row of rows) {
    if (demotedFrom990.has(row.id) && (row.cefr === "C1" || row.cefr === "C2" || row.tier >= 5)) {
      errors.push(`${bankName} ${row.id}: audited B1/B2 item must not re-enter the 990 pool as ${row.cefr}/tier ${row.tier}`);
    }
    // Incomplete distractors ("take advantage" without "of") can be
    // eliminated by form alone and teach nothing about the target item.
    for (const option of row.distractors ?? []) {
      if (/^(take advantage|protect from|smoothen|expenditures report|spending money|costly items)$/i.test(option)) {
        errors.push(`${bankName} ${row.id}: incomplete/awkward distractor ${JSON.stringify(option)}`);
      }
    }
  }
}
// 2026-12-23 Part 2 surface-cue guard. Correct answers once carried
// commas in 20% of items with no comma in either distractor,
// apostrophes in 22%, semicolons only in answers, and options
// starting Only/Not/Sure/Then/That were always correct while 57% of
// distractors started with "The" and ended in last week/year tails.
// Distractors were rewritten to share the surface forms; keep the
// cue rates near the 33% base rate so form alone cannot eliminate.
{
  const onlyRate = (has) => part2.filter((row) => has(row.answer) && !row.distractors.some(has)).length / part2.length;
  const commaOnly = onlyRate((text) => text.includes(","));
  const aposOnly = onlyRate((text) => /['\u2019]/.test(text));
  const semiOnly = part2.filter((row) => row.answer.includes(";") && !row.distractors.some((d) => d.includes(";"))).length;
  if (commaOnly > 0.02) errors.push(`Part 2: answer-only comma in ${Math.round(commaOnly * 100)}% of items, expected at most 2%`);
  if (aposOnly > 0.04) errors.push(`Part 2: answer-only apostrophe in ${Math.round(aposOnly * 100)}% of items, expected at most 4%`);
  if (semiOnly > 1) errors.push(`Part 2: answer-only semicolon in ${semiOnly} items, expected at most 1`);
  const starts = new Map();
  const bump = (text, isAnswer) => {
    const word = text.split(/\s+/)[0].replace(/[.,]/g, "").toLowerCase();
    const entry = starts.get(word) ?? [0, 0];
    entry[isAnswer ? 0 : 1] += 1;
    starts.set(word, entry);
  };
  for (const row of part2) { bump(row.answer, true); row.distractors.forEach((d) => bump(d, false)); }
  for (const [word, [answers, distractors]] of starts) {
    const total = answers + distractors;
    if (total >= 15 && answers / total > 0.72)
      errors.push(`Part 2: options starting ${JSON.stringify(word)} are correct ${answers}/${total} times; add wrong options with that opening`);
  }
  const theShare = (starts.get("the")?.[1] ?? 0) / (part2.length * 2);
  if (theShare > 0.5) errors.push(`Part 2: ${Math.round(theShare * 100)}% of distractors start with "The", expected at most 50%`);
}
// 2026-12-23 SW navigation guard: fetch(request, {signal/cache}) throws in
// Chrome when request.mode is "navigate", which silently killed shell
// fetch, portal reload-retry and known-file navigation. Navigation must go
// through fetchNavigation() (unmodified request + race timeout); the single
// remaining fetch(request, {...}) is the non-navigate asset branch.
{
  const workerNav = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const codeLines = workerNav.split("\n").filter((line) => !line.trim().startsWith("//"));
  const initFetches = codeLines.filter((line) => line.includes("fetch(request, {")).length;
  if (initFetches !== 1) errors.push(`SW: fetch(request, {...}) appears ${initFetches} times in code, expected exactly 1 (non-navigate asset branch); navigate requests must use fetchNavigation()`);
  if (!workerNav.includes("fetchNavigation")) errors.push("SW: fetchNavigation() helper missing; navigate-mode fetch with init throws in Chrome");
  // 2026-12-23 round A: a 206 navigation answer is a partial shell that
  // can still pass isOwnShell (root + known ref before the truncation
  // point); navigation must never store or return it, only let the
  // reload retry recover the full body. Likewise the quota prune must
  // stand down while a newer worker installs, or it deletes that
  // worker's partial precache and the update activates incomplete.
  if (!workerNav.includes("response.status !== 206 && isOwnShell(html)"))
    errors.push("SW: navigation shell store/return lost its 206 guard; a truncated shell would poison the cache");
  if (!workerNav.includes("response.status !== 204 && response.status !== 206) return response"))
    errors.push("SW: navigation final return lost its 204/206 guard; a partial body would render as the page");
  const pruneStart = workerNav.indexOf("async function pruneOldestCaches()");
  const pruneBody = pruneStart >= 0 ? workerNav.slice(pruneStart, workerNav.indexOf("\n}", pruneStart)) : "";
  if (!pruneBody.includes("otherUpdateWorker()") ||
      pruneBody.indexOf("otherUpdateWorker()") > pruneBody.indexOf("caches.delete"))
    errors.push("SW: pruneOldestCaches must check otherUpdateWorker() before deleting caches; quota prune would delete an installing update's precache");
  // Registration failure retry must be timed as well as online-driven:
  // a server-side sw.js failure while already online fires no 'online'
  // event, stranding a resident PWA with no update checks.
  const mainSource = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  if (!mainSource.includes("registerRetryTimer") ||
      mainSource.includes("addEventListener('online', registerWorker"))
    errors.push("SW: main.tsx registration retry must arm a timer, not only wait for 'online'");
}
// Word-skill explanations must teach a rule or collocation, not restate the
// gloss ("budget 是預算。"). Fourteen characters is the floor that forced
// the tautological notes to become usable explanations.
for (const row of wordSkills) {
  if (String(row.note ?? "").length < 14) errors.push(`Word skill ${row.id}: explanation too short to teach the rule`);
}
// Cold legal/finance/academic items replaced in the C2 cleanup must not
// drift back into the 990 pool under the same or a new ID.
const coldTerms = /\b(abate|amortize|obviate|circumscribes?|severable|repatriate|ephemeral|obfuscate|fiduciary|enforceability|solvency|underwriting)\b/i;
for (const [bankName, rows] of [["Grammar", grammar], ["Paraphrase", paraphrase], ["Word skills", wordSkills]]) {
  for (const row of rows) {
    if (coldTerms.test(String(row.term ?? ""))) errors.push(`${bankName} ${row.id}: cold term ${JSON.stringify(row.term)} must not occupy the 990 pool`);
  }
}
const glossOwners = new Map();
const coldC2 = new Set(["headquarter", "outdate", "housekeep", "inter", "tuple", "sophisticate", "ordinate", "deregulate",
  // Specialist headwords kept for recognition only: relabelled C1/tier 5 in
  // the 2026-12-23 round, they must not re-enter the tier-6 990 pool.
  "proprietorship", "arbitrage", "promulgate", "actuarial", "encumbrance", "ameliorate", "externality", "stochastic"]);
// 2026-12-23 tier-6 vocabulary regrade: B2 everyday words (exceed/restrict/
// scope class) and domain/transparent derivatives (onboarding, stability,
// reorganize class) were demoted out of the curated 990 pool; genuine C1
// discriminators already at tier 5 (entail, liable, respective, waive,
// supersede class) were promoted instead of adding new headwords. Demoted
// words must not drift back under a relabel: B2 set stays B2/tier <= 4 with
// no 990 tag, tier-5 set stays out of tier 6 with no 990 tag.
const vocabDemotedB2 = new Set(("exceed restrict scope enhance innovation personnel perspective ratio reform resolve " +
  "segment sequence trace trigger workforce workload comprehensive dispute obligation phenomenon prospect " +
  "regulate shareholder substantial sustain venture vessel anonymous framework insight notion specify " +
  "integrate isolate justify sue continuity conceptual subjective reliance prone bilateral " +
  "deteriorate explicit tentative obsolete excerpt incorporate " +
  // 2026-12-23 vocab honest-band regrade: everyday B2 words and domain
  // nouns (stationary/turnover/oversee class at tier 6, allocate/
  // mandatory/strategic class at tier 5) demoted to B2/tier 4; genuine
  // C1 discriminators (statutory/nominal/redundancy class) promoted to
  // tier 6 instead so the curated 990 pool keeps its depth honestly.
  "stationary turnover retention oversee congestion incentive intellectual perception possession " +
  "precaution relocate roster vicinity concise perceive reside expenditure benchmark hypothesis " +
  "sphere realm radical embark extract provisional predominant subsidiary breach prospective " +
  "compensation earnings installment legislation settlement restoration criterion occupancy intake " +
  "allot backlog deficit allocate facilitate fluctuate mandatory streamline substantially " +
  "transparent liquidity strategic merger superior attorney preliminary bulk exceptional " +
  "flexibility collaboration insufficient accumulate interactive operational organizational " +
  "termination certification correspondence submission authentic inspiration complication " +
  "engagement nomination disposal effectiveness influential dynamic contrary transmission " +
  "appreciation compliance prescribe soar excellence dedication summit collective declaration " +
  "execute commentator confrontation regulator conversion inadequate rational superb " +
  "transformation initiate monopoly enforce successive comparable classification intensive horizon " +
  "frustration harsh sensitivity supervision systematic endless dissolve predecessor notable " +
  "equality competence elite adoption legitimate commodity magnetic crude revive amend protocol " +
  "validity manipulate intermediate competent precision regulatory endure inability prosperity " +
  "flourish momentum pioneer consistency magnitude beneficiary citizenship breakthrough intensify " +
  "optimism robust explosive portray realization mandate testify empower cooperative coordination " +
  "allocation interface successor correlation dismissal intensity reportedly enforcement " +
  "accountability fairness accountable simulation endorsement deploy transparency vulnerable " +
  "suspicion triumph provoke diplomatic liberty disclose plunge senator protective fate " +
  "practitioner readily thereby undoubtedly notably remedy distinctive domain namely motive assert " +
  "grasp exclusion coincide minimal intent widen regain mathematical familiarity blueprint outage " +
  "inclusive culinary publicize malfunction automotive familiarize proofread apprehensive renown " +
  "penalize reflexive personalize affirmative administrative portfolio petition comply desirable " +
  // 2026-12-23 IPA/vocab-quality round: clear B2 everyday words still at
  // C1/tier 5 (align/nonetheless/simultaneously class) and tier 6
  // (acquisition/amendment/principal/provision) demoted to B2/tier 4;
  // genuine C1 discriminators (explicit/viable/undermine/consensus)
  // promoted to tier 6 so the curated 990 pool keeps its depth.
  "align nonetheless simultaneously backward triple accelerate exaggerate tolerate passive prejudice " +
  "distress prevention defensive disastrous discrimination enthusiast revolutionary isolation prominent " +
  "resignation withdrawal administer attain elevate originate dictate mainstream " +
  "acquisition amendment principal provision " +
  // 2026-12-23 SW/reveal round: liability/ledger/consultancy left the
  // curated 990 pool; adjacent/authorization/expiration/automate/
  // downsize/contradiction are B2 everyday/transparent derivatives.
  "liability ledger consultancy adjacent authorization expiration automate downsize contradiction " +
  // 2026-12-23 non-passage patrol: B2 everyday words at C1/tier 6 demoted
  // to B2/tier 4; genuine C1 discriminators (ratify/collateral/covenant/
  // indemnity/rescind/moratorium/addendum/disbursement/reciprocal/
  // substantiate/scrutinize/corroborate) promoted to tier 6 instead.
  "withhold interim forthcoming respective albeit volatile exempt discrepancy expedite waive mitigate stringent " +
  // 2026-12-23 non-passage patrol II: politics/math specialist nouns
  // (electorate/tribunal/tuple/histogram class) and everyday business
  // nouns (markup/markdown/headcount) demoted from C1/tier 5 to
  // B2/tier 4; C1 pool stays above its floor without them.
  "electorate parliamentary militia colonial tribunal tuple ordinate histogram covariance " +
  "demurrage markup markdown headcount inter sophisticate repertoire constituency " +
  // 2026-12-23 surface-cue patrol: B2 everyday words at C1/tier 6 demoted;
  // genuine C1 discriminators (accrue/impair/apportion/notwithstanding
  // class) added to the curated 990 pool first.
  "endorse consensus viable counterpart integral complement devise counsel appraise precedent formulate concede subtle").split(" "));
const vocabDemotedTier5 = new Set(("reorganize stability feasibility confidentiality onboarding outsourcing " +
  // 2026-12-23 quality patrol: escrow/lien are specialist legal-finance
  // definition nouns, kept for recognition at C1/tier 5 only.
  "authentication encryption licensing downtime absenteeism interoperability escrow lien").split(" "));
for (const [word, ipa, pos, zh, cefr, , src, vocabTier] of vocab) {
  if (coldC2.has(word) && (cefr === "C2" || vocabTier >= 6)) errors.push(`Vocabulary ${word}: cold/specialist headword must not occupy the C2/990 pool`);
  if (vocabDemotedB2.has(word) && (cefr === "C1" || cefr === "C2" || vocabTier >= 5 || String(src).split("+").includes("990")))
    errors.push(`Vocabulary ${word}: audited B2 everyday word must not re-enter the 990 pool as ${cefr}/tier ${vocabTier}`);
  if (vocabDemotedTier5.has(word) && (vocabTier >= 6 || String(src).split("+").includes("990")))
    errors.push(`Vocabulary ${word}: audited domain/transparent derivative must not re-enter the tier-6 990 pool`);
  const senses = zh.split(/[、，；/]/).map((sense) => sense.trim()).filter(Boolean);
  // The first gloss sense is the one learners anchor on; it must match the
  // headword's part of speech (resume v. once led with the noun 履歷, and
  // several adj. rows led with noun senses from dictionary dumps).
  if (pos === "adj." && !senses[0]?.endsWith("的")) errors.push(`Vocabulary ${word}: adj. gloss must lead with a 的 sense, got ${JSON.stringify(zh)}`);
  if ((pos === "n." || pos === "v.") && senses[0]?.endsWith("的")) errors.push(`Vocabulary ${word}: ${pos} gloss must not lead with an adjective sense, got ${JSON.stringify(zh)}`);
  // Tail senses too: dictionary dumps appended wrong-POS senses
  // (detective 偵探的, complex 綜合大樓, fancy 想要) that teach the wrong
  // part of speech and collide with other headwords' glosses.
  if (pos === "adj." && senses.slice(1).some((sense) => !sense.endsWith("的")))
    errors.push(`Vocabulary ${word}: adj. gloss tail sense must end with 的, got ${JSON.stringify(zh)}`);
  if ((pos === "n." || pos === "v.") && senses.slice(1).some((sense) => sense.endsWith("的")))
    errors.push(`Vocabulary ${word}: ${pos} gloss tail sense must not be an adjective sense, got ${JSON.stringify(zh)}`);
  if (new Set(senses).size !== senses.length) errors.push(`Vocabulary ${word}: duplicate gloss sense in ${JSON.stringify(zh)}`);
  if (glossOwners.has(zh)) errors.push(`Vocabulary: duplicate gloss ${JSON.stringify(zh)} for ${glossOwners.get(zh)} and ${word}`);
  else glossOwners.set(zh, word);
  if (!/^\/[^/]+\/$/.test(ipa) || /[\^@�]/.test(ipa)) errors.push(`Vocabulary ${word}: malformed IPA ${JSON.stringify(ipa)}`);
  // Glosses are answer options: keep them scannable on a phone and put the
  // TOEIC-primary sense first instead of dictionary-dump sense lists.
  if (senses.length > 3 || zh.length > 16) errors.push(`Vocabulary ${word}: gloss too long ${JSON.stringify(zh)}`);
}
// C1 passages need enough context to test inference across sentences, not
// just a one-line clue. Guard unique base passages (companions inherit the
// text) by median and average so a few long outliers cannot mask a short
// pool. Floors sit just below the 2026-12-23 expanded pool: listening
// median 43 / average 45.5, reading median 52 / average 52.4.
for (const [kind, medianFloor, averageFloor] of [["listening", 42, 44], ["reading", 50, 50]]) {
  const rows = passages.filter((row) => row.kind === kind && row.cefr === "C1" && (row.questionIndex ?? 1) === 1);
  const lengths = rows.map((row) => row.passage.trim().split(/\s+/).length).sort((a, b) => a - b);
  const medianWords = lengths.length % 2
    ? lengths[(lengths.length - 1) / 2]
    : (lengths[lengths.length / 2 - 1] + lengths[lengths.length / 2]) / 2;
  const averageWords = lengths.reduce((sum, words) => sum + words, 0) / lengths.length;
  if (medianWords < medianFloor)
    errors.push(`${kind}: C1 unique passages median ${medianWords} words, expected at least ${medianFloor}`);
  if (averageWords < averageFloor)
    errors.push(`${kind}: C1 unique passages average ${averageWords.toFixed(1)} words, expected at least ${averageFloor}`);
  const tier6Rows = passages.filter((row) => row.kind === kind && row.tier === 6 && (row.questionIndex ?? 1) === 1);
  const tier6Average = tier6Rows.reduce((sum, row) => sum + row.passage.trim().split(/\s+/).length, 0) / tier6Rows.length;
  if (tier6Average < 44) errors.push(`${kind}: tier-6 passages average ${tier6Average.toFixed(1)} words, expected at least 44`);
}

// Templated distractor padding ("... under the current arrangement" x42,
// "... during the last review meeting" x12, "... in every circumstance"
// x10) was added to defeat the answer-longest check; a phrase that only
// ever appears on wrong options is itself an answer cue. Lengthen
// distractors naturally instead. Same for templated explanation tails.
const templatedPadding = /under the current arrangement|during the last review meeting|in every circumstance|需依[^，。]*判斷/;
for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Passages", passages], ["Word skills", wordSkills]]) {
  for (const row of rows) {
    for (const text of [row.answer, row.note, ...(row.distractors ?? [])]) {
      if (templatedPadding.test(String(text ?? ""))) errors.push(`${bankName} ${row.id}: templated padding in ${JSON.stringify(text)}`);
    }
  }
}
// 2026-12-23 quality patrol guards. Fake-English distractors (scrambled
// inversion fragments, "rather that", "as high than", "does rises") can be
// eliminated by form alone without knowing the target point; every option
// must be a real form that is wrong for a teachable reason in context.
{
  const fakeOption = /^(rather that|despite of|although is|from ago|inconclusion|seen we|we seen|reduced it did|it did reduced|rarely we|having be|been having|to having been|scarcely the system had|had scarcely system|scarcely has system|after only the audit|the audit only after|only the audit after|so was such|such it was|was such it|defaulting the supplier were|the supplier were to default|do residents may leave|the more best value|has deducting|since that|until that|higher as|as high than|double than|twofold than|more expensive as|so expensive than|more as|as much than|no less many than|not fewer as|as few than|twice as many than|two times much than|twice much as|all of that|to that|which majority|majority of that|in that case of|which case|despite that|unless that|prior than|before to|preceding to|will to|would to|in case of that|in event to|no sooner than|in spite|with all|by all|according with|in accord to|accordance to|in accordance to|tantamount for|equivalent with|amounting for|unless for|whatever much|how much ever|is to reviewing|is reviewed to|no least efficiently|less efficiently no|delegate away|cancel forever|wait away from|consult privately|respondingly|outstand|outstood|despite whether|even though whether|because of whether|had we realize|are we receive|did she led|had she lead|had the analyst suspect|should we deleted|did finance released|being verify|of which all have|had we know|being release|be released to|have transfer|due depart|is due departing|due to departing|to failing|that it|which it|stopping it|to keeping|in behalf to|on behalf to|has submit|is pay|would hired|revised to|to completing|has work|uses to|need submit|invaluablely|invaluably|eligibly|renewably|tallness|discrepantly|preciseness|reluctancy|accurateness|qualifyingly)$/i;
  const fakePattern = /\b(does|did) \w+(s|ed)\b|\bhas \w+ing\b/i;
  for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Passages", passages], ["Word skills", wordSkills]]) {
    for (const row of rows) {
      for (const option of row.distractors ?? []) {
        if (fakeOption.test(option.trim()) || fakePattern.test(option))
          errors.push(`${bankName} ${row.id}: fake-English distractor ${JSON.stringify(option)}; use a real form that fails in context`);
      }
    }
  }
  // Answer-longest cue inside every explicit tier, not only CEFR slices
  // and tier 6: Part 2 tier 3 once sat at 52% while its CEFR slice passed.
  for (const [label, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase],
    ["Passages", passages], ["Word skills", wordSkills]]) {
    for (let tier = 1; tier <= 6; tier += 1) {
      const slice = rows.filter((row) => row.tier === tier);
      if (slice.length < 20) continue;
      const longest = slice.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
      if (longest / slice.length > 0.4)
        errors.push(`${label} tier ${tier}: answer longest in ${Math.round(longest / slice.length * 100)}%, expected at most 40%`);
    }
  }
  // Near-duplicate stems across cloze banks (stationery once shipped as
  // the same order-more-envelopes stem in grammar, word skills and
  // paraphrase): vary the scenario when the target point repeats.
  const stop = new Set(["the", "a", "an", "to", "of", "for", "in", "on", "is", "are", "will", "which", "word", "option", "closest", "meaning", "opposite"]);
  const tokens = (text) => new Set(String(text).toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter((w) => w && !stop.has(w)));
  const cloze = [
    ...grammar.map((row) => ["Grammar", row.id, tokens(row.prompt)]),
    ...wordSkills.map((row) => ["Word skills", row.id, tokens(row.prompt)]),
    ...paraphrase.map((row) => ["Paraphrase", row.id, tokens(row.prompt)]),
  ];
  for (let i = 0; i < cloze.length; i += 1) for (let j = i + 1; j < cloze.length; j += 1) {
    if (cloze[i][0] === cloze[j][0]) continue;
    const a = cloze[i][2]; const b = cloze[j][2];
    let hit = 0; for (const token of a) if (b.has(token)) hit += 1;
    if (hit / (a.size + b.size - hit) > 0.6)
      errors.push(`${cloze[i][0]} ${cloze[i][1]} / ${cloze[j][0]} ${cloze[j][1]}: near-duplicate stems across banks`);
  }
  // IPA vowel errors: \u0252: and \u0252i are not IPA vowels (the long
  // vowel is \u0254\u02d0, the diphthong \u0254\u026a), \u03b5 is not the
  // DRESS vowel, and a comma with no following space was secondary stress
  // typed as punctuation (variant lists use ", ").
  for (const [word, ipa] of vocab) {
    if (/\u0252[:i]|\u03b5|,(?![ ])/.test(ipa))
      errors.push(`Vocabulary ${word}: malformed IPA ${JSON.stringify(ipa)}`);
    // One notation only: the bank mixed old broad IPA (ei/ai/au/\u0259u,
    // ASCII colon, \u0261, linking (r)) with modern (e\u026a/a\u026a/
    // a\u028a/\u0259\u028a, \u02d0, g) row by row, so the same sound
    // was spelled two ways depending on which list a word came from.
    if (/ei|ai|au|\u0259u|\u0254i|:|\u0261|\(r\)/.test(ipa))
      errors.push(`Vocabulary ${word}: old-notation IPA ${JSON.stringify(ipa)}; use e\u026a/a\u026a/a\u028a/\u0259\u028a/\u0254\u026a, \u02d0 and g`);
    // KIT vowel is \u026a; plain i only word-finally (happy), before a
    // vowel (media) or long i\u02d0. i+consonant once covered 1,365 rows.
    if (/i(?=[pbtdkgfvsz\u0283\u0292\u03b8\u00f0hmnlrwj])/.test(ipa))
      errors.push(`Vocabulary ${word}: IPA i before consonant ${JSON.stringify(ipa)}; use \u026a`);
    // Corrupted diphthongs and stress marks from dictionary dumps:
    // \u0259j/aj for \u0259\u028a/a\u028a (old-fashioned, undoubtedly), jj
    // (particularly), doubled primary stress (vacuum, upstairs class),
    // AmE/older hw- for BrE w- (whether, whale class), word-final plain
    // u for u\u02d0 (argue, issue), and \u0283u\u0259 for stressed
    // \u0283\u028a\u0259 (ensure, surely class; BrE main transcription).
    if (/\u0259j|aj|jj|hw|\u02c8\u0283u\u0259|(?<!\u02d0)u(?=[,/])/.test(ipa) ||
        ipa.slice(1, -1).split(", ").some((variant) => (variant.match(/\u02c8/g) ?? []).length > 1))
      errors.push(`Vocabulary ${word}: corrupted IPA ${JSON.stringify(ipa)}; check diphthong, stress and BrE w-/u\u02d0/\u0283\u028a\u0259`);
  }
  // Templated Part 2 colour distractors ("The pen is blue.") and trailing
  // "only" padding on passage distractors are elimination cues once they
  // repeat; scope-meaningful "Spanish only" items stay, padding does not.
  const colourDistractors = part2.flatMap((row) => row.distractors).filter((option) => /\b(blue|red)\b/i.test(option)).length;
  if (colourDistractors > 5)
    errors.push(`Part 2: ${colourDistractors} blue/red template distractors, expected at most 5`);
  const trailingOnly = passages.flatMap((row) => row.distractors).filter((option) => /\bonly$/i.test(option)).length;
  if (trailingOnly > 14)
    errors.push(`Passages: ${trailingOnly} distractors end in "only", expected at most 14 (absolute-word cue)`);
}
// 2026-12-23 quality patrol guards II. Length cues hide inside slices
// the combined checks cannot see (reading tier 5 sat at 45% answer-
// longest, grammar tier 1 at 33% answer-shortest), companion options
// leak Q1 by content-word overlap short of a verbatim phrase, and
// evidence quotes were truncated with an ellipsis or given a full stop
// the passage does not have. Guard all three directly.
{
  const slices = [
    ["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase],
    ["Part 3/4", passages.filter((row) => row.kind === "listening")],
    ["Part 7", passages.filter((row) => row.kind === "reading")],
    ["Word skills", wordSkills],
  ];
  for (const [label, rows] of slices) {
    for (let tier = 1; tier <= 6; tier += 1) {
      const slice = rows.filter((row) => row.tier === tier);
      if (slice.length < 20) continue;
      const longest = slice.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
      const shortest = slice.filter((row) => row.answer.length < Math.min(...row.distractors.map((o) => o.length))).length;
      if (longest / slice.length > 0.4)
        errors.push(`${label} tier ${tier}: answer longest in ${Math.round(longest / slice.length * 100)}%, expected at most 40%`);
      if (shortest / slice.length > 0.4)
        errors.push(`${label} tier ${tier}: answer shortest in ${Math.round(shortest / slice.length * 100)}%, expected at most 40%`);
    }
  }
  const stop = new Set("the a an to of for in on is are was were will would be been at by with from that this it as or and".split(" "));
  const contentWords = (text) => new Set(String(text).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !stop.has(w)));
  const groups = new Map();
  for (const row of passages) {
    const groupId = row.groupId ?? row.id;
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(row);
  }
  for (const [groupId, rows] of groups) {
    if (rows.length < 2) continue;
    for (const row of rows) for (const other of rows) {
      if (row === other) continue;
      const answerWords = contentWords(row.answer);
      if (answerWords.size < 3) continue;
      const exposed = contentWords(`${other.question} ${other.answer} ${(other.distractors ?? []).join(" ")}`);
      const hit = [...answerWords].filter((word) => exposed.has(word)).length;
      if (hit / answerWords.size >= 0.75)
        errors.push(`Passage set ${groupId}: ${other.id} exposes ${hit}/${answerWords.size} content words of the answer to ${row.id} (${JSON.stringify(row.answer)})`);
    }
  }
  const basePassage = new Map(passages.filter((row) => (row.questionIndex ?? 1) === 1)
    .map((row) => [row.groupId ?? row.id, row.passage ?? ""]));
  for (const row of passages) {
    const evidence = row.note.match(/證據句：「([^」]+)」/)?.[1];
    if (!evidence) continue;
    const passage = row.passage ?? basePassage.get(row.groupId) ?? "";
    if (!passage.includes(evidence))
      errors.push(`Passage ${row.id}: evidence quote is not verbatim in the passage ${JSON.stringify(evidence)}`);
  }
}
// 2026-12-23 passage-set patrol guards IV. Q1's stem/options are seen
// before Q2 and its deferred note is repaid with the set, so neither may
// carry Q2's answer proposition: Q1 notes once summarised the whole
// passage (stating the Q2 fact in Chinese) and full-sentence evidence
// quotes contained the Q2 clause verbatim. Guard the English side by
// stemmed content-word coverage (topic words alone stay under the bar),
// every English fragment quoted in a note verbatim (not only the
// 證據句：「」 form), and answer-length cues inside Q1/Q2 slices
// (reading Q2 once sat at 43% answer-shortest while tier slices passed).
{
  const stop = new Set("the a an to of for in on is are was were will would be been at by with from that this it as or and".split(" "));
  const stemmed = (text) => new Set(String(text).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
    .filter((word) => word && !stop.has(word))
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word)));
  const groups = new Map();
  for (const row of passages) {
    const groupId = row.groupId ?? row.id;
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(row);
  }
  for (const [groupId, rows] of groups) {
    if (rows.length < 2) continue;
    const [first, second] = [...rows].sort((a, b) => a.questionIndex - b.questionIndex);
    const answerWords = stemmed(second.answer);
    if (answerWords.size < 3) continue;
    const surfaces = [
      ["stem/options", `${first.question} ${first.answer} ${(first.distractors ?? []).join(" ")}`, 0.75],
      ["note", first.note, 0.6],
    ];
    for (const [label, text, bar] of surfaces) {
      const exposed = stemmed(text);
      const hit = [...answerWords].filter((word) => exposed.has(word)).length;
      if (hit / answerWords.size >= bar)
        errors.push(`Passage set ${groupId}: Q1 ${label} exposes ${hit}/${answerWords.size} content words of the Q2 answer (${JSON.stringify(second.answer)}); keep Q1 feedback to Q1's own evidence`);
    }
  }
  const basePassage = new Map(passages.filter((row) => (row.questionIndex ?? 1) === 1)
    .map((row) => [row.groupId ?? row.id, row.passage ?? ""]));
  for (const row of passages) {
    const passage = row.passage ?? basePassage.get(row.groupId) ?? "";
    const fragments = [
      ...[...row.note.matchAll(/「([^」]*[A-Za-z][^」]*)」/g)].map((match) => match[1]),
      ...[...row.note.matchAll(/證據是 ([A-Za-z][^，。；]+)/g)].map((match) => match[1]),
    ];
    for (const fragment of fragments)
      for (const part of fragment.split("...").map((piece) => piece.trim()).filter(Boolean))
        if (!passage.includes(part))
          errors.push(`Passage ${row.id}: quoted evidence is not verbatim in the passage ${JSON.stringify(part)}`);
  }
  for (const kind of ["listening", "reading"]) for (const questionIndex of [1, 2]) {
    const slice = passages.filter((row) => row.kind === kind && row.groupId && row.questionIndex === questionIndex);
    if (slice.length < 20) continue;
    const longest = slice.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
    const shortest = slice.filter((row) => row.answer.length < Math.min(...row.distractors.map((o) => o.length))).length;
    if (longest / slice.length > 0.4)
      errors.push(`${kind} Q${questionIndex}: answer longest in ${Math.round(longest / slice.length * 100)}%, expected at most 40%`);
    if (shortest / slice.length > 0.4)
      errors.push(`${kind} Q${questionIndex}: answer shortest in ${Math.round(shortest / slice.length * 100)}%, expected at most 40%`);
  }
}
// 2026-12-23 quality patrol guards III. Identical answer+distractor sets
// across cloze banks (training/available/significantly/approval once
// shipped verbatim in grammar and word skills) leak the answer to anyone
// who met the twin item; function-word agreement items legitimately
// recycle their tiny option pools, content items must vary theirs.
// Confusable groups in vocabChoices whose members are absent from the
// vocabulary bank are dead code that never fires (appraise/apprise and
// altogether/together once were), so every group member must be a headword.
{
  const functionAnswers = new Set(["are", "have", "has", "is", "whose", "which", "that", "be", "than", "were", "when", "for", "who"]);
  const optionSets = new Map();
  for (const row of [...grammar, ...wordSkills, ...paraphrase]) {
    if (functionAnswers.has(canonical(row.answer))) continue;
    const key = [canonical(row.answer), ...(row.distractors ?? []).map(canonical).sort()].join("|");
    if (optionSets.has(key))
      errors.push(`Cloze ${row.id}: identical answer+distractor set to ${optionSets.get(key)}; vary the options so the twin item does not leak the answer`);
    else optionSets.set(key, row.id);
  }
  const choicesSource = readFileSync(new URL("../src/data/vocabChoices.ts", import.meta.url), "utf8");
  const groupSection = choicesSource.split("const confusables")[0];
  for (const [, term] of groupSection.matchAll(/\["([a-z]+)", "/g))
    if (!words.has(term)) errors.push(`vocabChoices confusable ${JSON.stringify(term)} is not a vocabulary headword; the group never fires`);
}
// passageZh is the passage summary/translation, not a copy of the answer
// explanation (42 appended C2 rows once duplicated the note verbatim).
for (const row of passages) {
  if (row.passageZh === row.note) errors.push(`Passage ${row.id}: passageZh duplicates the explanation note`);
}
// Cross-bank CEFR consistency: when a paraphrase/word-skill item targets a
// single vocabulary headword, its label must stay within one level of the
// vocabulary label. Grammar-structure items are exempt (a B1 function word
// can sit inside a C1 inversion), so 文法弱點 is skipped.
const vocabCefrByWord = new Map(vocab.map(([word, , , , cefr]) => [word, cefr]));
const cefrRank = Object.fromEntries(cefrLevels.map((level, index) => [level, index]));
for (const [bankName, rows] of [["Paraphrase", paraphrase], ["Word skill", wordSkills.filter((row) => row.skill !== "文法弱點")]]) {
  for (const row of rows) {
    const vocabLevel = vocabCefrByWord.get(String(row.term ?? "").toLowerCase());
    if (vocabLevel && Math.abs(cefrRank[row.cefr] - cefrRank[vocabLevel]) >= 2) {
      errors.push(`${bankName} ${row.id}: term ${JSON.stringify(row.term)} labelled ${row.cefr} but vocabulary says ${vocabLevel}`);
    }
  }
}

const sourceRoot = new URL("../src/", import.meta.url);
for (const file of readdirSync(sourceRoot, { recursive: true })) {
  if (/\.(ts|tsx|css|js)$/.test(file)) auditText(`Source ${file}`, readFileSync(new URL(file, sourceRoot), "utf8"));
}
for (const file of ["index.html", "public/manifest.webmanifest"]) {
  auditText(file, readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
}

for (const [category, minimum] of Object.entries(categoryMinimums)) {
  const actual = grammarCats.get(category);
  if (actual < minimum) errors.push(`${category}: ${actual} questions, expected at least ${minimum}`);
}

// Explanations must teach, not merely restate the answer. Floors are set
// below current averages so genuinely concise evidence notes still pass,
// while one-line glosses cannot creep back in. Passages floor is low on
// purpose: a 32-char floor was met by appending one of 30 stock strategy
// tails to 561 notes; the panel already shows passageZh plus a per-skill
// next-check line, so the note only owes the evidence sentence.
for (const [label, rows, minimum] of [["Grammar", grammar, 18], ["Part 2", part2, 12],
  ["Paraphrase", paraphrase, 10], ["Passages", passages, 8], ["Word skills", wordSkills, 14]]) {
  for (const row of rows) if (String(row.note ?? "").trim().length < minimum)
    errors.push(`${label} ${row.id}: explanation shorter than ${minimum} characters`);
}
// Tier slices too: listening tier 6 hid at 46.7% answer-longest while its
// CEFR slices passed. Explicit tier, else C2 legacy mapping.
for (const [label, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase],
  ["Part 3/4", passages.filter((row) => row.kind === "listening")],
  ["Part 7", passages.filter((row) => row.kind === "reading")], ["Word skills", wordSkills]]) {
  const tier6 = rows.filter((row) => row.tier === 6);
  if (tier6.length >= 20) {
    const longest = tier6.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
    console.log(`${label} tier6 answer-longest: ${longest}/${tier6.length} (${Math.round(longest / tier6.length * 100)}%)`);
    if (longest / tier6.length > 0.4) errors.push(`${label} tier6: answer longest in ${Math.round(longest / tier6.length * 100)}%, expected at most 40%`);
  }
}
auditAnswerLength("Grammar", grammar, 0.38);
auditAnswerLength("Part 2", part2);
auditAnswerLength("Paraphrase", paraphrase, 0.38);
auditAnswerLength("Part 3/4", passages.filter((row) => row.kind === "listening"), 0.38);
auditAnswerLength("Part 7", passages.filter((row) => row.kind === "reading"), 0.38);
auditAnswerLength("Word/grammar skills", wordSkills, 0.38);
console.log(`Vocabulary: ${vocab.length.toLocaleString("en-US")} | Grammar: ${grammar.length} | Part 2: ${part2.length} | Paraphrase: ${paraphrase.length} | Part 3/4: ${passages.filter((r) => r.kind === "listening").length} | Part 7 reading: ${passages.filter((r) => r.kind === "reading").length} | Word/grammar skills: ${wordSkills.length}`);
console.log("\nCEFR");
console.table(Object.fromEntries(cefrLevels.map((key) => [key, {
  Vocabulary: vocabCefr.get(key), Grammar: grammarCefr.get(key), "Part 2": part2Cefr.get(key), Paraphrase: paraphraseCefr.get(key),
}])));
console.log("\nTopic (primary context)");
console.table(Object.fromEntries(topics.map((key) => [key, {
  Vocabulary: vocabTopics.get(key), Grammar: grammarTopics.get(key), "Part 2": part2Topics.get(key), Paraphrase: paraphraseTopics.get(key),
}])));
console.log("\nPart 2 traps");
console.table(Object.fromEntries(traps));
console.log("\nGrammar category");
console.table(Object.fromEntries(Object.entries(categoryMinimums).map(([key, minimum]) =>
  [key, { Questions: grammarCats.get(key), Minimum: minimum }],
)));
console.log(`\nPart 5: ${grammarParts.get(5)} | Part 6: ${grammarParts.get(6)}`);
console.log("\nPassage level distribution (CEFR / tier)");
console.table(Object.fromEntries(cefrLevels.map((key) => [key, {
  Listening: passageCefr.listening.get(key), Reading: passageCefr.reading.get(key),
}])));
console.table(Object.fromEntries([1,2,3,4,5,6].map((tier) => [tier, {
  Listening: passageTiers.listening.get(tier), Reading: passageTiers.reading.get(tier),
}])));
console.log("\nPassage skills"); console.table(Object.fromEntries(passageSkills));
console.log("\nWord/grammar skills"); console.table(Object.fromEntries(wordSkillKinds));
console.log("Word/grammar skill CEFR"); console.table(Object.fromEntries(wordSkillCefr));
console.log("Word/grammar skill tiers"); console.table(Object.fromEntries(wordSkillTiers));

// Chest pool guard: every advertised rarity must actually be drawable
// from non-limited collectibles (legendary was 3% advertised, 0% real).
// Owned items never repeat, so the UI must show live renormalised odds
// (chestOdds), never static 55/30/12/3 copy after a rarity is exhausted.
{
  const duel = readFileSync(new URL("../src/engine/duel.ts", import.meta.url), "utf8");
  const profile = readFileSync(new URL("../src/views/ProfileView.tsx", import.meta.url), "utf8");
  const collectibles = [...duel.matchAll(/\{ id:"([^"]+)"(,limited:true)?,kind:"([^"]+)",name:"[^"]+",rarity:"([^"]+)",condition:"([^"]+)"/g)];
  const ids = collectibles.map((m) => m[1]);
  if (new Set(ids).size !== ids.length) errors.push("collectibles: duplicate id");
  const pool = collectibles.filter((m) => !m[2] && m[5] !== "初始擁有");
  for (const rarity of ["普通", "稀有", "史詩", "傳說"])
    if (!pool.some((m) => m[4] === rarity)) errors.push(`chest pool: no drawable ${rarity} collectible`);
  // Avatar skins are the headline reward: keep a real pool in the chest
  // and at least one limited avatar for achievement/Boss drops.
  const chestAvatars = pool.filter((m) => m[3] === "avatar");
  const limitedAvatars = collectibles.filter((m) => m[2] && m[3] === "avatar");
  if (chestAvatars.length < 28) errors.push(`chest pool: only ${chestAvatars.length} drawable avatar skins, expected at least 28`);
  if (!limitedAvatars.length) errors.push("collectibles: no limited avatar skin");
  // 33 avatar skins is the advertised headline pool (1 starter + 28 chest
  // + 4 limited); a silent deletion would shrink the reward the user asked
  // to enrich, and duplicate names make two prizes feel like one.
  const allAvatars = collectibles.filter((m) => m[3] === "avatar");
  if (allAvatars.length < 33) errors.push(`collectibles: only ${allAvatars.length} avatar skins, expected at least 33`);
  const avatarNames = [...duel.matchAll(/kind:"avatar",name:"([^"]+)"/g)].map((m) => m[1]);
  if (new Set(avatarNames).size !== avatarNames.length) errors.push("collectibles: duplicate avatar skin name");
  if (!duel.includes("export function chestOdds") || !profile.includes("chestOdds(duelView)"))
    errors.push("chest odds: ProfileView must display live chestOdds, not static rates");
  if (/普通 55%|稀有 30%|史詩 12%|傳說 3%/.test(profile))
    errors.push("chest odds: static rarity percentages in ProfileView mislead once a rarity is exhausted");
  if (!duel.includes("CHEST_PITY_LIMIT = 9"))
    errors.push("chest pity: CHEST_PITY_LIMIT must stay 9 (10th chest guaranteed epic+)");
  const byRarity = Object.fromEntries(["普通", "稀有", "史詩", "傳說"].map((rarity) =>
    [rarity, pool.filter((m) => m[4] === rarity).length]));
  // The 990 blueprint hard-filters its cloze slot to Part 6 tier 5+, so
  // that pool needs real depth in both tiers and across grammar points;
  // otherwise a resident player recycles the same handful of passages.
  const part6Tier = (row) => row.tier;
  const part6High = grammar.filter((row) => row.part === 6 && part6Tier(row) >= 5);
  const part6Tier6 = part6High.filter((row) => part6Tier(row) === 6);
  if (part6High.length < 64) errors.push(`Part 6: only ${part6High.length} tier-5+ questions, expected at least 64`);
  if (part6Tier6.length < 40) errors.push(`Part 6: only ${part6Tier6.length} tier-6 questions, expected at least 40`);
  for (const category of Object.keys(categoryMinimums)) {
    const quantity = part6High.filter((row) => row.cat === category).length;
    if (quantity < 3) errors.push(`Part 6 tier5+ ${category}: only ${quantity} questions, expected at least 3`);
  }
  // Every collectible skin must have a visible/audible implementation:
  // an avatar without an SVG entry, or a card/theme/victory id without a
  // CSS selector, would be a chest prize that changes nothing when worn.
  const avatarSource = readFileSync(new URL("../src/components/AvatarSkin.tsx", import.meta.url), "utf8");
  const avatarKinds = [...avatarSource.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]);
  for (const kind of avatarKinds)
    if (!avatarSource.includes('case "' + kind + '":')) errors.push("Missing avatar illustration: " + kind);
  if (new Set(avatarKinds).size !== avatarKinds.length)
    errors.push("AvatarSkin: duplicate mascot kind, two skins would render the same accessory");
  const cssSource = ["index.css", "arena.css"].map(file =>
    readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8")
  ).join("\n");
  const soundSource = readFileSync(new URL("../src/engine/sound.ts", import.meta.url), "utf8");
  for (const [, id, , kind] of collectibles) {
    if (kind === "avatar" && !avatarSource.includes(`"${id}"`)) errors.push(`collectible ${id}: no AvatarSkin entry`);
    if (kind === "frame" && id !== "frame-blackgold" && !cssSource.includes(`data-frame="${id}"`)) errors.push(`collectible ${id}: no frame CSS`);
    if (kind === "cardSkin" && id !== "card-classic" && !cssSource.includes(`data-card-skin="${id}"`)) errors.push(`collectible ${id}: no card-skin CSS`);
    if (kind === "theme" && id !== "theme-obsidian" && !cssSource.includes(`data-theme="${id}"`)) errors.push(`collectible ${id}: no theme CSS`);
    if (kind === "victory" && id !== "victory-confetti" && !cssSource.includes(`.victory-${id}`)) errors.push(`collectible ${id}: no victory CSS`);
    if (kind === "soundPack" && id !== "sound-classic" && !soundSource.includes(id)) errors.push(`collectible ${id}: no sound-pack handling`);
  }
  const sentenceInsertion = grammar.filter((row) => row.part === 6 && row.cat === "Part 6 句子插入");
  if (sentenceInsertion.length < 48) errors.push(`Part 6 sentence insertion: only ${sentenceInsertion.length} questions, expected at least 48`);
  for (const row of sentenceInsertion) {
    if (!/^[A-Z].*[.!?]$/.test(row.answer) || row.distractors.some((option) => !/^[A-Z].*[.!?]$/.test(option)))
      errors.push(`Part 6 sentence insertion ${row.id}: every option must be a complete sentence`);
    if (row.prompt.trim().split(/\s+/).length < 18)
      errors.push(`Part 6 sentence insertion ${row.id}: context is too short to judge cohesion`);
  }
  for (const [level, minimum] of [["A2", 8], ["B1", 12], ["B2", 12], ["C1", 4]]) {
    const quantity = sentenceInsertion.filter((row) => row.cefr === level).length;
    if (quantity < minimum) errors.push(`Part 6 sentence insertion ${level}: only ${quantity} questions, expected at least ${minimum}`);
  }
  const insertionLongest = sentenceInsertion.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
  if (insertionLongest / sentenceInsertion.length > 0.4) errors.push(`Part 6 sentence insertion: answer is strictly longest in ${insertionLongest}/${sentenceInsertion.length}, a length clue`);
  // Per-level length clue: a clean overall rate can hide one CEFR band
  // where "pick the longest sentence" works, which is exactly the band a
  // learner at that level keeps seeing.
  for (const level of ["A2", "B1", "B2", "C1"]) {
    const rows = sentenceInsertion.filter((row) => row.cefr === level);
    const longest = rows.filter((row) => row.answer.length > Math.max(...row.distractors.map((o) => o.length))).length;
    if (rows.length && longest / rows.length > 0.45)
      errors.push(`Part 6 sentence insertion ${level}: answer is strictly longest in ${longest}/${rows.length}, a length clue`);
  }
  // Tier depth per band keeps the level window honest: A2 insertion must
  // exist at tier 1 and C1 must split across tier 5/6 for the 990 pool.
  for (const [tier, minimum] of [[1, 8], [4, 12], [5, 2], [6, 2]]) {
    const quantity = sentenceInsertion.filter((row) => part6Tier(row) === tier).length;
    if (quantity < minimum) errors.push(`Part 6 sentence insertion tier ${tier}: only ${quantity} questions, expected at least ${minimum}`);
  }
  // True-C1 Part 6 depth is passage-length context, not one-sentence
  // grammar relabelled C1: at least 24 high-band items must carry a
  // 50+ word three-sentence context to judge cohesion across sentences.
  const part6LongC1 = part6High.filter((row) => row.cefr === "C1" && row.prompt.trim().split(/\s+/).length >= 50);
  if (part6LongC1.length < 24) errors.push(`Part 6: only ${part6LongC1.length} long-context C1 questions, expected at least 24`);
  // True-C1 Part 6 cannot be a two-sentence grammar item relabelled by
  // vocabulary alone: every C1 context now carries at least 30 words and
  // the median is passage-like, so cohesion must be judged across text.
  const part6C1Lengths = part6High.filter((row) => row.cefr === "C1")
    .map((row) => row.prompt.trim().split(/\s+/).length).sort((a, b) => a - b);
  if (part6C1Lengths[0] < 30) errors.push(`Part 6: shortest C1 context is ${part6C1Lengths[0]} words, expected at least 30`);
  const part6C1Median = part6C1Lengths[Math.floor(part6C1Lengths.length / 2)];
  if (part6C1Median < 40) errors.push(`Part 6: C1 context median is ${part6C1Median} words, expected at least 40`);
  // Tier-6 listening is the 990 pool: a 33-word abstract exchange can be
  // conceptually hard, but the pool floor keeps listening load honest.
  const tier6Listening = passages.filter((row) => row.kind === "listening" && row.tier === 6 && (row.questionIndex ?? 1) === 1);
  const shortTier6Listening = tier6Listening.filter((row) => row.passage.trim().split(/\s+/).length < 38);
  if (shortTier6Listening.length) errors.push(`Part 3/4 tier 6: ${shortTier6Listening.length} passages under 38 words (${shortTier6Listening.map((row) => row.id).join(", ")})`);
  console.log(`Part 6 tier5+ pool: ${part6High.length} (tier 6: ${part6Tier6.length}); sentence insertion: ${sentenceInsertion.length}`);
  console.log(`Chest pool: ${pool.length} drawable collectibles`, byRarity, `avatar skins ${chestAvatars.length}`);
}
// Round guards: duel timing must mirror the player's per-question limit
// (Part 6 sentence insertion 45s normal / 35s mock), Part 6 weakness must
// have its own drill label, and avatar skins must stay memoised with
// instance-specific paint references in the collection grid.
{
  const duelSource = readFileSync(new URL("../src/engine/duel.ts", import.meta.url), "utf8");
  const adaptiveSource = readFileSync(new URL("../src/engine/adaptiveEngine.ts", import.meta.url), "utf8");
  if (!duelSource.includes('item?.zh === "Part 6 句子插入") return 45000')) errors.push("duel timing: Part 6 sentence insertion must score against the 45s normal limit");
  if (!duelSource.includes("mockMode")) errors.push("duel timing: 990 mock limits must reach duel scoring");
  if (!adaptiveSource.includes("題型：Part 6 情境填空")) errors.push("weakness: Part 6 needs its own drill label");
  const avatarSource = readFileSync(new URL("../src/components/AvatarSkin.tsx", import.meta.url), "utf8");
  if (!avatarSource.includes("memo(") || !avatarSource.includes("useId()") || /<\w+Gradient id="/.test(avatarSource)) errors.push("avatar skins must stay memoised and use per-instance gradient IDs");
  // Collection grid pages its cards and memoises diagnosis: mounting all
  // 85 collectibles (dozens of avatar SVGs) at once janks phone scroll.
  const profileSource = readFileSync(new URL("../src/views/ProfileView.tsx", import.meta.url), "utf8");
  if (!profileSource.includes("shownCollectibles") || !profileSource.includes("collectionLimit"))
    errors.push("collection: ProfileView must page the collectible grid instead of mounting every card");
  // Part 6 weakness: the grammar diagnosis aggregates Part 5 + Part 6, so
  // its one-tap drill must route through the weakness label (both parts),
  // and revenge picking must not starve Part 6 context items.
  const pwaAppSource = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  if (!pwaAppSource.includes("weaknessLabel: `文法：${cat}`"))
    errors.push("weakness: grammar diagnosis drill must train Part 5 + Part 6 via the weakness label");
  if (!adaptiveSource.includes("part6Answered === 0 ? -95"))
    errors.push("weakness: grammar-point drills must rotate Part 6 context items in, not starve them behind Part 5");
  if (!profileSource.includes("lastPrizeId"))
    errors.push("collection: a fresh chest drop must sort to the front of the paged grid");
  if (!pwaAppSource.includes("本場進行中不能切換限時"))
    errors.push("990 snapshot: timed mode must be locked during a match like the mock toggle");
  // 1v1 timing: leaving the ranked tab pauses the player clock, resuming
  // only happens on the ranked tab, and the AI clock survives unmounts.
  if (!pwaAppSource.includes('old.tab === "ranked" ? pauseRankedClock'))
    errors.push("duel timing: leaving the ranked tab must pause the player clock");
  if (!adaptiveSource.includes('progress.tab !== "ranked") return progress'))
    errors.push("duel timing: resumeRankedClock must only resume on the ranked tab");
  const rankedSource = readFileSync(new URL("../src/views/RankedView.tsx", import.meta.url), "utf8");
  if (!rankedSource.includes("aiRemainingByKey"))
    errors.push("duel timing: AI remaining time must survive tab-switch unmounts");
  if (rankedSource.includes("round?.feedback ? aiKey"))
    errors.push("duel timing: remounting a feedback view must not reveal the AI early");
  const workerSource = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  if (!workerSource.includes("shellConcurrency"))
    errors.push("PWA: shell precache must grade concurrency by connection, not burst every chunk at once");
  if (!workerSource.includes("deferredForceQueued"))
    errors.push("PWA: a forced offline-pack download must not be swallowed by a background pass");
  // 990 mock Part 2: options are masked, so one counted play must speak
  // the question and every option; per-option buttons would exhaust the
  // 2-play limit before all options are heard once.
  const questionSource = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  if (!questionSource.includes("mockPart2Text") || !questionSource.includes("播放考題與選項"))
    errors.push("990 mock: Part 2 play must include the masked options in one counted play");
  // Locked passage sets: Q1 feedback must not reveal the transcript,
  // Chinese summary, or evidence note before the companion question.
  if (!questionSource.includes("companionPending"))
    errors.push("passage sets: Q1 reveal must be deferred until the final companion is answered");
  // Boot-critical bank chunks belong in the shell precache, the AI reveal
  // must gate the next button, and unreadable/unknown save data must be
  // quarantined/preserved instead of overwritten or deleted on load.
  const viteSource = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  // Every JS/CSS chunk (banks, vendor, rolldown-runtime, lazy views) is
  // boot- or tab-critical offline; name-based classification once left the
  // runtime deferred and Data Saver installs could not boot offline.
  if (!viteSource.includes("\\.(?:js|mjs|css|json|wasm)$") || !workerSource.includes("\\.(?:js|mjs|css|json|wasm)$"))
    errors.push("PWA: every JS/CSS chunk must be shell-precached for offline boot");
  // Each bank file gets its own codeSplitting chunk: banks load behind
  // main.tsx's dynamic-import Boot boundary (not modulepreloaded, but
  // still shell-precached above), so splitting buys update-cache
  // granularity on top of the lazy first paint. A new bank
  // JSON without a group would silently merge into the entry chunk, and
  // every later edit to it would invalidate the whole app chunk on phones
  // instead of re-downloading just that bank. Same for the legacy bank.
  const bankFiles = readdirSync(new URL("../src/data/", import.meta.url))
    .filter((name) => name.endsWith(".json") || name === "legacyWordBank.ts");
  for (const name of bankFiles)
    if (!viteSource.includes(`${name.replace(".", "\\.")}$/`))
      errors.push(`chunking: src/data/${name} has no codeSplitting group in vite.config.ts; it would merge into the entry chunk`);
  const chunkNames = [...viteSource.matchAll(/\{ name: '([^']+)', test:/g)].map((match) => match[1]);
  if (new Set(chunkNames).size !== chunkNames.length)
    errors.push("chunking: duplicate codeSplitting group name in vite.config.ts merges two banks into one chunk");
  // The vendor chunk is in the shell list; if its precache failure were
  // treated as optional, install would succeed and offline boot would
  // white-screen without React.
  if (!workerSource.includes("|| isFont))") ||
      !workerSource.includes("await matchOwnCaches(request.url, request.destination)"))
    errors.push("PWA: font assets must survive versioned-cache rotation for offline launches");
  // Google Fonts CSS must load CORS-mode or the SW gets an opaque response
  // it cannot cache, and offline launches lose the fonts after HTTP cache
  // expiry. Reload/update must freeze the ranked clock via pagehide, and
  // the generic wrong-answer explanation must not claim every passage
  // answer is a paraphrase found in the text (false for inference items).
  const pwaIndexSource = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  if (!/fonts\.googleapis\.com[^>]*rel="preload" as="style" crossorigin onload=/.test(pwaIndexSource) ||
      !pwaIndexSource.includes("__matchaInstallPrompt"))
    errors.push("PWA: Google Fonts must preload CORS-mode without blocking boot, and the install prompt must be captured inline");
  if (!pwaAppSource.includes('addEventListener("pagehide"'))
    errors.push("PWA: pagehide must freeze the ranked clock so an update reload cannot eat a timed question");
  if (questionSource.includes("在短文中找得到相關字眼") || questionSource.includes("正解是原文的同義改寫"))
    errors.push("QuestionCard: generic feedback must not claim every passage answer is a paraphrase in the text");
  if (!workerSource.includes("isCriticalShell"))
    errors.push("PWA: shell chunk precache failure must fail install, not white-screen offline");
  // Install discovery cannot live only at the bottom of Profile: engaged
  // players get a dismissible in-flow banner, standalone launches never
  // see it, and dismissal snoozes instead of nagging every visit. The
  // snooze key is separate from progress so old saves are untouched.
  if (!pwaAppSource.includes("INSTALL_BANNER_DISMISSED_KEY") ||
      !pwaAppSource.includes("progress.played >= 3") ||
      !pwaAppSource.includes("install-banner") ||
      !pwaAppSource.includes("iosInstall"))
    errors.push("PWA: engaged non-standalone players need a snoozable install banner with iOS guidance");
  // V2.13: answering reveals the AI turn at once, so nothing may gate "next".
  if (rankedSource.includes("nextDisabled") || questionSource.includes("nextDisabled"))
    errors.push("duel timing: the next button must never wait for the AI");
  const storageSource = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  if (!storageSource.includes("_quarantine") || !storageSource.includes("Preserve unknown collectible IDs"))
    errors.push("storage: unreadable saves must be quarantined and unknown collectibles preserved");
  // Tier allocation is explicit content-feature data, never an ID hash:
  // a hash bridge promoted arbitrary B1/B2 items across the boundary and
  // scattered same-difficulty items across the whole rating band.
  const wordBankSource = readFileSync(new URL("../src/data/wordBank.ts", import.meta.url), "utf8");
  if (/function (itemTier|vocabTier)|hash %/.test(wordBankSource))
    errors.push("tier allocation: wordBank must use explicit data tiers, not an ID hash");
  if (!adaptiveSource.includes("contentDifficulty") || /hash % 101/.test(adaptiveSource))
    errors.push("tier allocation: item ratings must rank content difficulty, not an ID hash");
  // Passage-set leak paths: deferral is intrinsic to a non-final set
  // question, companions follow immediately in every non-blueprint queue,
  // blueprint slots draw singletons only, and cold companions never enter
  // similar-drill revenge.
  if (questionSource.includes("deferPassageReveal") || !questionSource.includes("已記下你的答案"))
    errors.push("passage sets: Q1 feedback must stay neutral/deferred intrinsically, not via a caller flag");
  if (!adaptiveSource.includes("blueprintActive") || !adaptiveSource.includes("singleton sets only"))
    errors.push("passage sets: companions must follow in every queue and blueprint slots must draw singletons");
  if (!adaptiveSource.includes("must never enter cold through similar-drill"))
    errors.push("passage sets: cold companions must not enter similar-drill revenge");
  // Install banner: natural breaks only, iOS guidance only in iOS Safari,
  // future snooze timestamps cannot hide it forever, and a consumed
  // prompt must not leave a dead button.
  if (!pwaAppSource.includes("isIosSafari") || !pwaAppSource.includes("Natural breaks only") ||
      !pwaAppSource.includes("value <= Date.now()"))
    errors.push("PWA: install banner must be natural-break, iOS-Safari-aware and clock-skew safe");
  // Companion leakage is not only the explanation: correct/wrong sound,
  // achievement toast, promotion overlay, duel score and LP/streak all
  // disclose the deferred Q1 verdict before Q2 if left unmasked.
  const rankedViewSource = readFileSync(new URL("../src/views/RankedView.tsx", import.meta.url), "utf8");
  const cssGuardSource = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  if (!pwaAppSource.includes("pendingAchievementNames") || !pwaAppSource.includes('playSound("tick")') ||
      !rankedViewSource.includes("setVerdictPending(progress)") || !adaptiveSource.includes("export function setVerdictPending"))
    errors.push("passage sets: Q1 sound/achievement/score/LP signals must stay masked until the companion is answered");
  if (!cssGuardSource.includes(".install-banner{display:grid;grid-template-columns:38px"))
    errors.push("PWA: narrow-phone install banner must use the stacked grid, not squeeze copy in one row");
  // Explicit tier: every live bank row carries its frozen tier; no bank
  // may re-derive difficulty from CEFR or an ID hash at runtime.
  for (const [label, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase], ["Passages", passages], ["Word skills", wordSkills]])
    if (rows.some((row) => !Number.isInteger(row.tier) || row.tier < 1 || row.tier > 6))
      errors.push(`${label}: every row must carry an explicit tier 1-6`);
  if (vocab.some((row) => !Number.isInteger(row[7]) || row[7] < 1 || row[7] > 6))
    errors.push("Vocabulary: every row must carry an explicit tier 1-6");
  // Every 990 blueprint slot hard-filters to tier 5+, so each slot bank
  // needs real tier-5+ depth or resident players recycle a handful.
  const tier5Count = (rows) => rows.filter((row) => row.tier >= 5).length;
  for (const [label, quantity, minimum] of [
    ["990 Part 2", tier5Count(part2), 60],
    ["990 Part 5 grammar", tier5Count(grammar.filter((row) => row.part === 5)), 110],
    ["990 Part 3/4", tier5Count(passages.filter((row) => row.kind === "listening")), 95],
    ["990 Part 7", tier5Count(passages.filter((row) => row.kind === "reading")), 85],
    ["990 word skills", tier5Count(wordSkills), 80],
    ["990 paraphrase", tier5Count(paraphrase), 85],
    ["990 vocabulary", vocab.filter((row) => row[4] === "C1" || row[4] === "C2").length, 500],
  ]) {
    if (quantity < minimum) errors.push(`${label}: only ${quantity} tier-5+ questions, expected at least ${minimum}`);
  }
}
// [PWA-mobile guard C] White-screen / phone regressions, independent of the
// question bank: shell self-validation, font warm-up, update-bar timing,
// answer tap targets, and manifest icons that actually exist.
{
  const workerC = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const mainC = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const indexC = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const cssC = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  if (!workerC.includes("function isOwnShell") || !workerC.includes("ignoreVary"))
    errors.push("PWA: precached/restored shell must self-validate (portal/mixed-version) and cache matches must ignore Vary");
  if (!mainC.includes("warmFontCache") || !mainC.includes("querySelector('.countdown')"))
    errors.push("PWA: first-visit fonts must warm into the SW cache and the update bar must defer during a timed question");
  if (!indexC.includes("#boot-fallback{display:none}"))
    errors.push("PWA: noscript must hide the boot placeholder instead of covering the message");
  if (cssC.includes(".answer-option { min-height: 49px") || !cssC.includes(".answer-option{min-height:52px}"))
    errors.push("mobile: answer buttons must stay at least 52px tall on phones");
  const manifestC = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
  const iconSrcsC = [...(manifestC.icons ?? []),
    ...(manifestC.shortcuts ?? []).flatMap((shortcut) => shortcut.icons ?? [])].map((icon) => icon.src);
  if (!iconSrcsC.length || iconSrcsC.some((src) => !existsSync(new URL(`../public/${src}`, import.meta.url))))
    errors.push("PWA: every manifest/shortcut icon must exist in public/");
}
// --- Subtask B guards (leak / weakness / 990), independent block ---
// Cross-question leak inside a passage set also covers the companion's
// own correct option: every option is on screen before Q2 is answered,
// so an answer phrase embedded in the companion's answer option leaks
// Q1 exactly like one in its stem or distractors.
{
  const groups = new Map();
  for (const row of passages) {
    const groupId = row.groupId ?? row.id;
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(row);
  }
  for (const [groupId, rows] of groups) {
    if (rows.length < 2) continue;
    for (const row of rows) for (const other of rows) {
      if (row === other) continue;
      const answer = canonical(row.answer);
      if (answer.length < 10) continue;
      const exposed = [other.question, other.answer, ...(other.distractors ?? [])].map(canonical);
      if (exposed.some((text) => text === answer || text.includes(answer)))
        errors.push(`Passage set ${groupId}: ${other.id} exposes the answer to ${row.id} in stem/options (${JSON.stringify(row.answer)})`);
    }
  }
  const appB = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const adaptiveB = readFileSync(new URL("../src/engine/adaptiveEngine.ts", import.meta.url), "utf8");
  const questionB = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  const summaryB = readFileSync(new URL("../src/components/MatchSummaryModal.tsx", import.meta.url), "utf8");
  const storageB = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  // Entry paths (mount, deep link, storage sync, import via commit) and
  // tab navigation must not land on lookup screens mid-set or while a
  // formal mock/timed/placement question is unanswered.
  if (!appB.includes("rankedLockedTab") || !appB.includes("formalMatchActive")
      || !appB.includes("定級賽進行中不能切換分頁查題庫"))
    errors.push("leak: tab/import/sync entry must stay off lookup screens mid-set and during formal questions");
  // A legacy set stranded on the final question completes the match
  // before its companion: summary and achievement flush stay suppressed
  // until the companion is answered, and next carries it over.
  if (!appB.includes("!setVerdictPending(progress) && progress.matchRun.answers.length >= MATCH_LENGTH")
      || !appB.includes("Legacy stranded set") || appB.includes("setVerdictPending(next) && !completed"))
    errors.push("leak: stranded-set completion must not pop summary or flush achievements before the companion");
  // Drill jumps and fresh matches must not abandon a pending companion.
  if (!appB.includes("先答完下一題再開始專練") || !appB.includes("先答完下一題再開始下一場"))
    errors.push("leak: drill/next-match jumps must not abandon a pending companion");
  // 990 listening: a TTS failure refunds the counted play (same round
  // only), double-taps do not double-count, and the transcript never
  // renders pre-answer in a mock even if peek state survives a sync.
  if (!questionB.includes("onListeningPlayFailed") || !appB.includes("refundListeningPlay")
      || !questionB.includes("lastCountedPlayAt") || !questionB.includes("peek && !formalListening") || !questionB.includes("const formalListening = mockMode || examMode"))
    errors.push("990: TTS failure must refund the play and the transcript must stay locked pre-answer");
  // Mock timing/labels key off the match snapshot, not the live toggle.
  if (!adaptiveB.includes("progress.timedMode || duelMockMode(progress) ? round.timedFrom")
      || !summaryB.includes("duelMockMode(progress)"))
    errors.push("990: clock and summary label must use the duelMockMode snapshot");
  // Weakness revenge: one serving per question per match, set-mates in
  // order, similar drills hard-capped to the level window.
  if (!adaptiveB.includes("answeredThisMatch") || !adaptiveB.includes("orderedMistakes")
      || !adaptiveB.includes("Math.abs(itemMmr(item) - level) <= 380"))
    errors.push("weakness: revenge must dedupe per match, keep set order and cap similar drills to the level window");
  // Legacy unanswered stranded Q1 is redrawn on load; answered sets are
  // never redrawn (that would unmask the deferred verdict).
  if (!storageB.includes("Legacy stranded set"))
    errors.push("storage: legacy stranded unanswered set Q1 must redraw on load");
}
// --- Lazy-bank boundary guards ---
// The bank (~519 kB gzip) loads behind main.tsx's dynamic import so the
// shell paints first. That is only save-safe while the entry shell cannot
// reach storage/wordBank before the bank graph has fully evaluated:
// a static App/storage/wordBank import in main.tsx would either re-bloat
// the preload shell or, worse, let sanitize run against a partial bank
// and delete/overwrite saved IDs. The bank chunks must also stay in the
// shell precache (guarded above) so offline boot can still play.
{
  const mainLazy = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  if (!mainLazy.includes("import('./App.tsx')") || !mainLazy.includes("Lazy bank boundary"))
    errors.push("lazy bank: main.tsx must load App via dynamic import behind the Boot shell");
  if (/^import[^;]*from\s+['"]\.\/(?:App|engine\/storage|data\/wordBank)/m.test(mainLazy))
    errors.push("lazy bank: entry shell must not statically import App/storage/wordBank (save-sanitize would race the bank)");
  const storageLazy = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  if (!storageLazy.includes("Deferred-sanitize invariant"))
    errors.push("lazy bank: storage.ts must keep the deferred-sanitize invariant documented");
}
// --- Subtask B round 2 guards (formal-match lock / TTS / PWA bar) ---
{
  const appB2 = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const questionB2 = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  const mainB2 = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const storageB2 = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  // Formal/placement locks cover the whole match, including feedback
  // between questions: vault browsing, placement starts and profile
  // import/reset/drill jumps must not open mid-match.
  if (!appB2.includes("function formalMatchActive") || !appB2.includes("function placementInProgress")
      || appB2.includes("formalUnanswered") || appB2.includes("placementUnanswered"))
    errors.push("leak: formal/placement tab lock must cover feedback between questions, not only unanswered ones");
  // Accent picker sits in the 990 listening tools row: changing accent
  // must not cancel (and burn) a counted play.
  const accentFn = appB2.slice(appB2.indexOf("function setAccent"), appB2.indexOf("function star"));
  if (!accentFn || accentFn.includes("stopSpeech"))
    errors.push("990: accent change must not stop narration and burn a counted listening play");
  // A late TTS error after unmount must not refund the next round.
  if (!questionB2.includes("playToken"))
    errors.push("990: TTS refund must be token-guarded against unmount/next-question errors");
  // Update bar defers for any unanswered question (placement/untimed
  // have no countdown) and does not cover the achievement toast.
  if (!mainB2.includes(".answer-option:not(:disabled)") || !mainB2.includes(".achievement-toast"))
    errors.push("PWA: update bar must defer while a question is unanswered or a toast is showing");
  // In-progress mockValid requires the blueprint queue in saved data.
  if (!storageB2.includes("delete matchRun.mockValid"))
    errors.push("990: saved mockValid must be dropped when the queue is off-blueprint mid-match");
  // Sticky next button clears the bottom nav wherever the nav is rendered.
  if (!readFileSync(new URL("../src/arena.css", import.meta.url), "utf8")
    .includes(".app-shell:not([data-battle]) .feedback-panel .next-action { bottom:calc(88px + env(safe-area-inset-bottom)) }"))
    errors.push("mobile: sticky next button must clear the bottom nav at 390px");
}
// --- Boot/offline/save-safety guards ---
{
  const workerD = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const mainD = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const indexD = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const storageD = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const viteD = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  // Offline-pack status must count shell + deferred (a partially evicted
  // shell once reported "offline ready" on deferred images alone), and
  // only the active worker may run the repair pass.
  if (!workerD.includes("offlinePackAssets") || !workerD.includes("self.registration.active === self.serviceWorker") || !workerD.includes("isActiveWorker()"))
    errors.push("PWA: offline pack must repair/count shell+deferred and run only on the active worker");
  // Poisoned-cache recovery: boot failure offers cache purge (progress
  // untouched) and forces a worker update check; entry failure surfaces
  // the hint immediately instead of after the stall timer.
  if (!mainD.includes("purgeCacheAndReload") || !mainD.includes("matcha-boot-failed") ||
      !mainD.includes("matcha-boot-loading") || !indexD.includes("boot-purge"))
    errors.push("PWA: boot failure must offer cache purge + forced update check, update bar must defer over boot loading");
  // A resident old tab must not overwrite an unseen newer save, and
  // unknown top-level fields ride along only within a size budget.
  if (!storageD.includes("lastSeenRaw") || !storageD.includes("KNOWN_PROGRESS_KEYS"))
    errors.push("storage: unseen foreign saves must not be overwritten; unknown fields need a size budget");
  // Worker placeholder substitution must not expand $-patterns in filenames.
  if (!viteD.includes("() => JSON.stringify(files)"))
    errors.push("PWA: offline worker placeholder replacement must use replacer functions");
  // Redundant workers must not resurrect deleted caches, and a quota full
  // of refetchable font subsets must not block every future update install.
  if (!workerD.includes("self.serviceWorker?.state === 'redundant'") || !workerD.includes("isRedundant()"))
    errors.push("PWA: redundant worker writes must be guarded");
  if (!workerD.includes("QuotaExceededError"))
    errors.push("PWA: precache quota failure must evict refetchable fonts and retry");
  // Boot placeholder removal polls without a deadline (background rAF /
  // low-end jank once left it covering the app forever).
  if (!mainD.includes("window.setInterval(removeBoot, 250)"))
    errors.push("PWA: boot placeholder must be removed by deadline-free polling");
  // Quarantine restore UI: parse first, back up current progress to the
  // pre-restore slot, never auto-overwrite.
  const profileD = readFileSync(new URL("../src/views/ProfileView.tsx", import.meta.url), "utf8");
  if (!storageD.includes("restoreSaveSlot") || !storageD.includes("_pre_restore_backup") ||
      !profileD.includes("restoreSaveSlot") || !profileD.includes("saveSlotInfo"))
    errors.push("storage: quarantine restore UI with pre-restore backup must exist");
  // TTS: no-callback engines need the watchdog, offline playback needs
  // localService voices, double callbacks must settle once.
  const speechD = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  if (!speechD.includes("localService") || !speechD.includes("onboundary") ||
      !speechD.includes("elapsed > 12000"))
    errors.push("TTS: watchdog, onboundary started-marking and localService preference required");
}
// --- Real-device risk guards (TTS / SW / save slots) ---
{
  const speechE = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  const workerE = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const storageE = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const appE = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const mainE = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const boundaryE = readFileSync(new URL("../src/components/ErrorBoundary.tsx", import.meta.url), "utf8");
  // Network voices fail pre-start offline/on portals: one local-voice
  // retry, silent-drop (instant onend, no audio) detection, and decimal
  // points must not split counted listening audio into fragments.
  if (!speechE.includes("retryWithLocalVoice") || !speechE.includes("Silent drop") ||
      !speechE.includes("navigator.onLine === false"))
    errors.push("TTS: network-voice failure must retry locally and silent drops must not burn a counted play");
  // Quota: fonts first, then the oldest version cache; runtime puts get
  // the same retry, and activate must not wait minutes on pack repair.
  if (!workerE.includes("pruneOldestCaches") || !workerE.includes("putWithQuotaRetry") ||
      !workerE.includes("Promise.race"))
    errors.push("PWA: quota retry must escalate fonts -> oldest cache, and activate must cap pack repair");
  // Cross-tab: an unseen save (parseable or not) is never overwritten by
  // a stale tab; resurfacing re-reads storage. An unreadable save with
  // no quarantine copy blocks overwrite until the copy lands.
  if (!storageE.includes("unquarantinedRaw") || !appE.includes("syncFromStorage") ||
      !appE.includes("lastSeenSaveRaw"))
    errors.push("storage: stale tabs must not overwrite unseen saves; unquarantined saves must block overwrite");
  // Cache purge is scope-scoped and reachable from the error boundary;
  // a failed SW registration retries on reconnect.
  if (!boundaryE.includes("matcha-english:${scope}:") || !mainE.includes("registerWorker"))
    errors.push("PWA: cache purge must be scope-scoped and SW registration must retry online");
}
// --- 990 Q1 anti-reroll + TTS/SW/save-slot guards (2026-12-23 round) ---
{
  const appF = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const speechF = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  const workerF = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const storageF = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  // Both mode toggles must refuse while a formal match is active (Q1 may
  // still be unanswered), before stopSpeech/enqueue can reroll the draw.
  for (const fn of ["toggleMockMode", "toggleTimedMode"]) {
    const body = appF.slice(appF.indexOf(`function ${fn}`));
    const guard = body.indexOf("formalMatchActive(current.current)");
    const stop = body.indexOf("stopSpeech()");
    const redraw = body.indexOf("enqueue(old, old.queue)");
    if (!(guard >= 0 && guard < stop && (redraw < 0 || guard < redraw)))
      errors.push(`990: ${fn} must lock a drawn formal Q1 before stopSpeech/redraw`);
  }
  if (!appF.includes("990 模擬進行中不能換題"))
    errors.push("990: queue() must keep the mockValid/formal reroll guard");
  // TTS: wait once for the voice list, never trust a stale speaking flag
  // as proof of audible start, detect ignored iOS pause() in background.
  if (!speechF.includes("voicesWaitExhausted") || !speechF.includes("staleSpeaking") ||
      !speechF.includes("pausedAt") || speechF.includes("if (synthesis.speaking) markStarted()"))
    errors.push("TTS: voice-list wait, stale-speaking guard and pause-failure detection required");
  // Storage: a failed load read (lastSeenRaw undefined) must not exempt
  // the unseen-save guard; an empty profile never evicts quarantine, and
  // quota eviction can reach the backup slot for real progress.
  if (storageF.includes("lastSeenRaw !== undefined") ||
      !storageF.includes('progress.played === 0 && readSaveSlot("quarantine")') ||
      !storageF.includes("SAVE_SLOTS.backup.key"))
    errors.push("storage: unseen-save guard, quarantine protection and backup quota eviction required");
  // SW: redirected asset bodies are never cached under hashed URLs,
  // offline completeness counts only the current cache, and activate
  // keeps a viable shell cache over a revived partial one.
  if ((workerF.match(/response\.redirected/g) ?? []).length < 2 ||
      !workerF.includes("currentOnly") || !workerF.includes("keepOther") ||
      !workerF.includes("viable"))
    errors.push("PWA: redirect rejection, current-cache completeness and viable-shell retention required");
}
// --- Leak / weakness / 990 / save / mobile guards (2026-12-23 round 2) ---
{
  const appG = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const rankedG = readFileSync(new URL("../src/views/RankedView.tsx", import.meta.url), "utf8");
  const cardsG = readFileSync(new URL("../src/views/CardsView.tsx", import.meta.url), "utf8");
  const adaptiveG = readFileSync(new URL("../src/engine/adaptiveEngine.ts", import.meta.url), "utf8");
  const duelG = readFileSync(new URL("../src/engine/duel.ts", import.meta.url), "utf8");
  const storageG = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const backupG = readFileSync(new URL("../src/components/BackupDialog.tsx", import.meta.url), "utf8");
  const mainG = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const cssG = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  // Wholesale state replacement (cross-tab adopt, import, reset) and
  // context switches (placement answer, card grade/view/range) must stop
  // narration started for the replaced round/card: a counted formal
  // passage kept playing over the synced round is an uncounted listen.
  const adoptFn = appG.slice(appG.indexOf("function adopt"), appG.indexOf("function sync(event"));
  if (!adoptFn.includes("stopSpeech()") || !appG.includes("Cross-tab adopt stops stale narration"))
    errors.push("leak: cross-tab adopt must stop stale narration from the overwritten round");
  if (!appG.includes("Wholesale state replacement") || !appG.includes("Like pickRanked")
      || !cardsG.includes("stopSpeech"))
    errors.push("leak: import/placement/card context switches must stop stale narration");
  // Mode chips show the match snapshot's effective conditions, not only
  // the live toggles (imported mockValid with toggle off still runs 990
  // timing and exam listening rules).
  if (!rankedG.includes("effectiveMock") || !rankedG.includes("effectiveTimed")
      || !rankedG.includes("aria-pressed={effectiveTimed}"))
    errors.push("990: timed/mock chips must reflect the match snapshot, not only the toggles");
  // Two-play listening budget must fit real TTS speed in both the player
  // countdown and duel scoring, mock and timed alike.
  if (!adaptiveG.includes('listeningLimit(question, 60_000)')
      || !adaptiveG.includes('listeningLimit(question, 65_000)')
      || !adaptiveG.includes('listeningLimit(question, 35_000)')
      || !adaptiveG.includes('words * 2 / 2.5 * 1000')
      || !duelG.includes('return listening(60000)')
      || !duelG.includes('return listening(65000)')
      || !duelG.includes('return listening(35000)')
      || !duelG.includes('words * 2 / 2.5 * 1000'))
    errors.push("990: listening limits must fit two TTS plays in countdown and duel scoring");
  // Grammar diagnosis is evidence-weighted and an all-correct category
  // never outranks a real error for the one-tap drill.
  if (!adaptiveG.includes("Math.log2(counts.total + 1)")
      || !adaptiveG.includes("counts.total - counts.wins === 0 ? 0"))
    errors.push("weakness: grammar diagnosis must be evidence-weighted with zero score for no errors");
  // Save-code import is two-step with a pre-import backup; quarantine
  // never overwrites a different quarantined save; quota eviction only
  // when freeing the slots can plausibly make room.
  const confirmImportG = backupG.slice(backupG.indexOf("function confirmImport"), backupG.indexOf("function confirmReset"));
  if (!backupG.includes("pendingImport") || !backupG.includes("onClick={confirmImport}") || !backupG.includes("facts(pendingImport)")
      || !/backupProgressBeforeImport\(progress\)[\s\S]*!backup\.ok[\s\S]*return;[\s\S]*onImport\(pendingImport\)/.test(confirmImportG)
      || !storageG.includes("backupProgressBeforeImport"))
    errors.push("storage: save-code import must confirm with a summary and back up current progress first");
  if (!storageG.includes("Never overwrite a different quarantined save")
      || !storageG.includes("requiredFree"))
    errors.push("storage: quarantine must preserve a different existing copy and quota eviction must be plausible");
  // Boot slow shell keeps the cache-purge escape; narrow phones keep the
  // save-failure indicator and dialogs centre inside the safe area.
  if (!mainG.includes("(failed || slow) && online"))
    errors.push("PWA: slow boot shell must offer cache purge, not only reload");
  if (!cssG.includes(".header-status.status-off{display:flex}")
      || !cssG.includes(".backup-dialog,.rank-dialog,.match-dialog{transform:translateX"))
    errors.push("mobile: save failure must stay visible at 390px and dialogs must centre in the safe area");
}
// --- SW / save / mobile guards (2026-12-23 round 3) ---
{
  const workerH = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const mainH = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  const indexH = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const cssH = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  const storageH = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const viteH = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  // Poison can live in the HTTP cache, which cache purge does not clear:
  // precache, asset and navigation fetches must retry once past it
  // (cache:'reload') when validation fails, or recovery loops forever.
  if ((workerH.match(/cache: 'reload'/g) ?? []).length < 3)
    errors.push("PWA: precache/asset/navigation validation failure must retry once past the HTTP cache");
  // A same-version reinstall must not delete a cache that already held a
  // viable shell when the network fails the reinstall.
  if (!workerH.includes("hadViableShell") || !workerH.includes("if (!hadViableShell) await caches.delete(cacheName)"))
    errors.push("PWA: failed reinstall must preserve a pre-existing viable shell cache");
  // Images/fonts precached from a portal text/plain answer counted as a
  // complete offline pack while serving a broken background/icon.
  if (!workerH.includes("type.startsWith('image/')"))
    errors.push("PWA: image/font precache entries must validate their MIME type, not only reject HTML");
  // Update bar must not cover the boot placeholder or an achievement
  // toast that lands after the bar is already up.
  if (!mainH.includes("getElementById('boot-fallback')") ||
      (mainH.match(/\.achievement-toast/g) ?? []).length < 2)
    errors.push("PWA: update bar must defer over the boot placeholder and yield to achievement toasts");
  // A failed app CSS chunk is a boot failure and must surface the hint
  // immediately, like a failed entry chunk.
  if (!indexH.includes("target.rel === 'stylesheet'"))
    errors.push("PWA: app CSS chunk failure must show the boot hint immediately");
  // Landscape phones exceed the width breakpoint: select size must key
  // off pointer:coarse or iOS zooms on focus and stays zoomed.
  if (!cssH.includes("@media(pointer:coarse)") || !cssH.includes(".mistake-list li>*{min-width:0"))
    errors.push("mobile: coarse-pointer selects need 16px (iOS zoom) and mistake rows must shrink/wrap at 390px");
  // Never write a save the next launch would reject for size, and do not
  // destroy the quarantine copy when the backup slot alone frees enough.
  if (!storageH.includes("serialized.length > MAX_DATA_SIZE") ||
      !storageH.includes("backupLength >= requiredFree"))
    errors.push("storage: oversize saves must be refused and quota eviction must preserve quarantine when backup suffices");
  if (!storageH.includes('STORAGE_KEY = "matcha_lol_english_web_v1"'))
    errors.push("storage: localStorage key must stay matcha_lol_english_web_v1");
  // Precache filenames must stay inside the worker's shell charset and
  // the shell must carry CSS, or installs reject their own shell / boot
  // unstyled offline.
  if (!viteH.includes("offline shell has no CSS chunk") || !viteH.includes("precache filename outside"))
    errors.push("PWA: build must guard shell CSS presence and precache filename charset");
  // Manifest truthfulness: declared icon sizes must match the PNGs,
  // theme must match index.html, shortcuts must target real tabs, and
  // id/start_url/scope must stay inside this deployment.
  const manifestH = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
  if (manifestH.id !== "./" || manifestH.start_url !== "./" || manifestH.scope !== "./" ||
      manifestH.display !== "standalone")
    errors.push("PWA: manifest id/start_url/scope must stay ./ with standalone display");
  const themeMeta = indexH.match(/name="theme-color" content="([^"]+)"/)?.[1];
  if (!themeMeta || manifestH.theme_color !== themeMeta || manifestH.background_color !== themeMeta)
    errors.push("PWA: manifest theme/background must match the index.html theme-color");
  for (const icon of manifestH.icons ?? []) {
    if (!/^\d+x\d+$/.test(icon.sizes ?? "")) continue;
    const png = readFileSync(new URL(`../public/${icon.src}`, import.meta.url));
    const actual = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
    if (actual !== icon.sizes)
      errors.push(`PWA: manifest icon ${icon.src} declares ${icon.sizes} but the PNG is ${actual}`);
  }
  for (const shortcut of manifestH.shortcuts ?? []) {
    const tab = new URL(shortcut.url, "https://example.invalid/app/").searchParams.get("tab");
    if (!["ranked", "placement", "cards", "profile"].includes(tab))
      errors.push(`PWA: manifest shortcut ${shortcut.name} targets unknown tab ${JSON.stringify(tab)}`);
  }
}
// --- Leak / weakness / 990 / TTS guards (2026-12-23 round 3) ---
{
  const appH = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const questionH = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  const adaptiveH = readFileSync(new URL("../src/engine/adaptiveEngine.ts", import.meta.url), "utf8");
  const storageH = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const speechH = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  // Both-active saves (formal match + placement run) stay on ranked:
  // the formal lock wins even when the save already sits on ranked,
  // instead of falling through to the placement lock mid-match.
  const lockFn = appH.slice(appH.indexOf("function rankedLockedTab"), appH.indexOf("function scrollToQuestion"));
  if (!lockFn.includes('return tab === "ranked" ? null : "ranked"')
      || !appH.includes("Returning to a formal ranked match outranks a waiting placement"))
    errors.push("leak: formal lock must win over placement in both-active saves");
  // Passage-set Q1 feedback (formal or training) must not offer unlimited replays
  // before the companion: replay locks until the set completes.
  if (!questionH.includes("const replayLocked = companionPending && picked !== null")
      || !questionH.includes("disabled={!available || replayLocked || (formalListening && picked === null && plays >= 2 && !pendingPlay && !playingPlay)}")
      || !questionH.includes("if (replayLocked) return;"))
    errors.push("990: formal set Q1 feedback replay must stay locked until the companion is answered");
  // Placement validation accepts every question mode, so runs saved by an
  // older build with other PLACEMENT_MODES survive too: rejecting a drawn probe mode dropped the whole run on
  // reload/sync and unlocked lookup screens mid-placement.
  if (!adaptiveH.includes("export const PLACEMENT_MODES")
      || !storageH.includes("member(QUESTION_MODES, value.question.mode)")
      || storageH.includes('value.question.mode === "wordSkill"'))
    errors.push("placement: probe validation must accept every PLACEMENT_MODES mode, wordSkill included");
  // Placement/ranked overlap repair runs on parse and on every commit,
  // and probe exclusions cover history, not only the truncated recent.
  if (!adaptiveH.includes("export function repairPlacementOverlap")
      || !adaptiveH.includes("...progress.history.map((answer) => answer.id)")
      || !storageH.includes("repairPlacementOverlap(redrawn)")
      || !appH.includes("repairPlacementOverlap(rawUpdated)"))
    errors.push("leak: placement/ranked overlap must be repaired on parse and commit, with history excluded");
  // The 990 summary label requires mode/item agreement, not only the
  // blueprint mode multiset on tier-6 items.
  if (!adaptiveH.includes('answer.mode === "part34" ? item.passage?.kind === "listening"')
      || !adaptiveH.includes('answer.mode === "reading7" ? item.passage?.kind === "reading"'))
    errors.push("990: blueprint label must require mode/item agreement for listening and reading slots");
  // Novelty voices lose to any intelligible alternative across tiers,
  // not only within their own locale tier.
  if (!speechH.includes("const nonNovelty") || !speechH.includes("cleanLocalExact ?? cleanExact[0]"))
    errors.push("TTS: novelty voices must not shadow natural voices in another tier");
}

// --- Confusable-pair leak / paraphrase depth / TTS-SW-save-mobile guards ---
{
  const adaptiveI = readFileSync(new URL("../src/engine/adaptiveEngine.ts", import.meta.url), "utf8");
  const speechI = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  const workerI = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const storageI = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  const cssI = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  const indexI = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  // Confusable mates leak through feedback ("ensure 接事情；assure 接人"):
  // every draw path must block the mate of a recently seen headword, not
  // only the same headword, and pool exhaustion must report no question
  // rather than serve the just-taught mate.
  for (const pair of ['["ensure", "assure", "insure"]', '["stationery", "stationary"]',
      '["principal", "principle"]', '["discrete", "discreet"]', '["imply", "infer"]',
      '["averse", "adverse"]', '["censure", "censor"]', '["counsel", "council", "consul"]']) {
    if (!adaptiveI.includes(pair)) errors.push(`leak: curated confusable group ${pair} missing from adaptiveEngine`);
  }
  if (!adaptiveI.includes("export const CONFUSABLE_PAIRS")
      || !adaptiveI.includes("function blockedBySeen")
      || !adaptiveI.includes("Adjacency, not connected components")
      || (adaptiveI.match(/blockedBySeen\(/g) ?? []).length < 5)
    errors.push("leak: confusable-mate blocking must cover ranked, revenge and placement draws");
  // Broken WebView TTS engines throw instead of erroring: unguarded calls
  // hung counted plays with no refund. Empty voiceschanged must not end
  // the voice-list wait or burn the session's one wait.
  if (!speechI.includes("function safeVoices()") || !speechI.includes("function safeCancel")
      || !speechI.includes("if (!timedOut && safeVoices().length === 0) return;")
      || (speechI.match(/\.getVoices\(\)/g) ?? []).length !== 1
      || (speechI.match(/\.cancel\(\)/g) ?? []).length !== 1)
    errors.push("TTS: engine calls must go through safeVoices/safeCancel and empty voiceschanged must not end the wait");
  // Slow links need graded fetch bounds, and a rejected respondWith is a
  // browser error page even online: both navigation and asset paths fall
  // back to plain network, then the offline shell/response.
  if (!workerI.includes("function networkTimeoutMs")
      || !workerI.includes("navigationResponse(event).catch")
      || !workerI.includes("assetResponse(event).catch"))
    errors.push("SW: graded network timeouts and respondWith rejection fallbacks required");
  // Stringify throws and quota uncertainty must not abort taps or destroy
  // both recovery copies; revenge IDs dedupe like other ID lists.
  if (!storageI.includes("try { serialized = JSON.stringify(progress); } catch { return false; }")
      || !storageI.includes("queue.revengeIds = [...new Set(queue.revengeIds)]")
      || !storageI.includes("sacrifice only the"))
    errors.push("storage: stringify guard, revenge-ID dedupe and quota-uncertainty handling required");
  // Display-only overlays must not swallow answer taps on phones, and the
  // boot purge must reload even if Cache Storage stalls.
  // Counted formal plays charge on proven start (onStarted), not on tap:
  // network-voice buffering past the old 600ms guard burned the second
  // play on a double-tap. Pending guard runs until start/fail/end.
  const questionI = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  if (!speechI.includes("onStarted?: () => void") || !speechI.includes("hooks.onStarted?.()")
      || !questionI.includes("onStarted: () => {") || !questionI.includes("準備播放中"))
    errors.push("TTS: counted plays must charge via onStarted with a pending guard, not on tap");
  // Precache/deferred timeouts and concurrency grade by connection, quota
  // retry must not re-download, and cleanup keeps the newest shell cache.
  if (!workerI.includes("networkTimeoutMs(isCriticalShell(asset) ? 20000 : 10000)")
      || !workerI.includes("putWithQuotaRetry") || !workerI.includes("keepOtherCache"))
    errors.push("SW: graded precache timeouts, quota put-retry and shell-keeping cleanup required");
  // Import/restore must not clobber the pre-restore backup from a stale
  // tab whose storage event has not arrived yet.
  if (!storageI.includes("function unseenMainSave") || (storageI.match(/unseenMainSave\(/g) ?? []).length < 3)
    errors.push("storage: unseen-main-save guard required on import backup and slot restore");
  if (!indexI.includes("interactive-widget=resizes-content"))
    errors.push("mobile: viewport must resize content for the keyboard so dialogs stay reachable");
  if (!cssI.includes(".audio-error,.countdown-label{pointer-events:none}")
      || !cssI.includes(".backup-dialog textarea{max-height:min(45dvh,320px)}")
      || !indexI.includes("window.setTimeout(done, 5000)"))
    errors.push("mobile: overlay pointer-events, backup textarea cap and bounded boot purge required");
}
// --- AI reveal lift + SW lifecycle + TTS/storage guards (2026-12-23) ---
{
  const appJ = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  const rankedJ = readFileSync(new URL("../src/views/RankedView.tsx", import.meta.url), "utf8");
  const profileJ = readFileSync(new URL("../src/views/ProfileView.tsx", import.meta.url), "utf8");
  const summaryJ = readFileSync(new URL("../src/components/MatchSummaryModal.tsx", import.meta.url), "utf8");
  const speechJ = readFileSync(new URL("../src/engine/speech.ts", import.meta.url), "utf8");
  const workerJ = readFileSync(new URL("../src/offline-worker.js", import.meta.url), "utf8");
  const storageJ = readFileSync(new URL("../src/engine/storage.ts", import.meta.url), "utf8");
  // Duel rewards bank at the final answer, before the AI reveal: the
  // pending-reveal marker (pre-match snapshot) lives in App so Profile,
  // summary, chest, equip and export render the snapshot, never the
  // banked increment, until RankedView reports the reveal.
  if (!appJ.includes("duelRevealPending") || !appJ.includes("duelRevealBlocked()") ||
      !rankedJ.includes("onDuelReveal") || !summaryJ.includes("duelMasked"))
    errors.push("leak: AI pending-reveal must be lifted to App with snapshot masking");
  // The one legitimate banked-field read is slotRevealPending gating
  // backup-slot export; every render must go through duelView/snapshot.
  const profileBanked = profileJ.match(/progress\.(duelStats|coins|achievements)/g) ?? [];
  if (profileBanked.length > 1 || !profileJ.includes("slotRevealPending") ||
      !profileJ.includes("duelView.duelStats") || !profileJ.includes("displayEquipped"))
    errors.push("leak: ProfileView must render the duel snapshot view, not banked progress fields");
  if (!appJ.includes("maskedEquipped") || profileJ.includes("reportedRevealKey") ||
      !storageJ.includes('"duelRevealPending"') && !storageJ.includes("duelRevealPending"))
    errors.push("leak: equipped masking, no reveal latch, marker known-key required");
  // Global scope has no .state and registration.active is the
  // ServiceWorker object, not self: both old checks were always false.
  if (!workerJ.includes("self.serviceWorker?.state === 'redundant'") ||
      !workerJ.includes("self.registration.active === self.serviceWorker") ||
      !workerJ.includes("isActiveWorker()") || !workerJ.includes("isRedundant()"))
    errors.push("PWA: SW lifecycle checks must go through self.serviceWorker");
  // Late onstart after a settled failure must not charge; retry resets
  // the silent-drop clock; background arm covers buffering; watchdog
  // visible-time caps frozen gaps.
  if (!speechJ.includes("if (started || failed || ended") ||
      !speechJ.includes("firstIssuedAt = 0; drainDeadline = 0") ||
      !speechJ.includes("speechActive") ||
      !speechJ.includes("Math.min(now - lastCheck, 2000)"))
    errors.push("TTS: settled-start guard, retry clock reset, buffering pause-arm, watchdog gap cap required");
  // Unhashed public icons (apple-touch-icon, icon-maskable) must not
  // match the hashed-asset pattern or stale copies impersonate fresh
  // ones forever; HTML under any non-.html asset is poison.
  if (!workerJ.includes("const hashedAsset = /(?:^|\\/)assets\\/") ||
      workerJ.includes("const hashedAsset = /-[A-Za-z0-9_-]{8,}") ||
      !workerJ.includes("const revalidate = !hashedAsset.test(asset);") ||
      !workerJ.includes("htmlPoison") || !workerJ.includes("CACHE_DEFERRED_FORCE") ||
      workerJ.includes("registration.active === self)") || /\bif \(self\.state ===/.test(workerJ))
    errors.push("PWA: hashed-asset anchor, HTML-poison and lifecycle guards required");
  // Formal listening charges only on guarded plays; Siri-variant voices
  // are natural, not novelty.
  const cardJ = readFileSync(new URL("../src/components/QuestionCard.tsx", import.meta.url), "utf8");
  if (!cardJ.includes("countable = guarded") || speechJ.includes('"Eddy"') && /novelty[^;]*Eddy/s.test(speechJ))
    errors.push("TTS: formal-only play charging and natural Siri voices required");
  // Near-limit nested junk must not trap the profile; save codes must
  // not depend on Blob.stream().
  if (!storageJ.includes("stripNestedJunk") || !storageJ.includes("id.length <= 60") ||
      !storageJ.includes("key.length > 128") || !storageJ.includes("transformBytes") ||
      storageJ.includes(".stream().pipeThrough"))
    errors.push("storage: nested-junk rescue, key-length caps and Blob.stream-free save codes required");
}
// --- Foundation evidence / option-shape / gloss-dump guards (2026-12-23) ---
{
  // Evidence quotes must be complete sentences from the passage, not
  // truncated clauses ("...has been postponed" with the reason cut off)
  // or mid-sentence fragments, and must not carry the passage's document
  // header ("Memo: ...") as if it were part of the evidence. Speaker
  // labels (Man:/Woman:) stay: who said it is part of the evidence.
  const baseText = new Map(passages.filter((row) => (row.questionIndex ?? 1) === 1)
    .map((row) => [row.groupId ?? row.id, row.passage ?? ""]));
  for (const row of passages) {
    const evidence = row.note.match(/證據句：「([^」]+)」/)?.[1];
    if (!evidence) continue;
    const passage = row.passage ?? baseText.get(row.groupId) ?? "";
    const label = passage.match(/^([^:]{2,40}): /)?.[1];
    if (label && !["Man", "Woman", "Announcement", "Manager"].includes(label) &&
        evidence.startsWith(`${label}: `))
      errors.push(`Passage ${row.id}: evidence quote carries the document header ${JSON.stringify(label)}; quote the sentence itself`);
    const body = evidence.replace(/^(Man|Woman|Announcement|Manager): /, "");
    if (!/^[A-Z0-9]/.test(body) || !/[.!?]$/.test(body))
      errors.push(`Passage ${row.id}: evidence quote is not a complete sentence ${JSON.stringify(evidence)}`);
  }
  // A disjunctive option that contains another option verbatim
  // ("Parking garage or main entrance" beside "Main entrance") is either
  // a second correct answer or a redundant distractor; either way one
  // option is dead weight that teaches elimination by shape.
  for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2], ["Paraphrase", paraphrase],
    ["Passages", passages], ["Word skills", wordSkills]]) {
    for (const row of rows) {
      const options = [row.answer, ...(row.distractors ?? [])];
      for (const option of options) for (const other of options) {
        if (option === other || option.length < 6 || !/ or /i.test(other)) continue;
        const escaped = option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`(^| or )${escaped}( or |$)`, "i").test(other))
          errors.push(`${bankName} ${row.id}: disjunctive option ${JSON.stringify(other)} contains option ${JSON.stringify(option)} verbatim`);
      }
    }
  }
  // Dictionary-dump gloss fragments: wrong-POS tails (skin 剝皮, drum 擊鼓),
  // truncated senses (apart 成零碎, fasten 系) and mistranslations
  // (stamp 列印器, leaf 花瓣) taught the wrong word. Keep them out.
  const glossDump = /剝皮|擊鼓|加煤|弄髒|用針縫|裝入籃|成零碎|成距離|列印器|墊牌|花瓣|牌樓|禁衛軍|戰俘營|發跡的途徑|逼真的描繪/;
  for (const [word, , , zh] of vocab)
    if (glossDump.test(zh)) errors.push(`Vocabulary ${word}: dictionary-dump gloss ${JSON.stringify(zh)}; use the TOEIC-primary sense at the headword's POS`);
}

// --- Reveal-key / SW poison / storage / TTS / mobile guards (2026-12-23) ---
{
  const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  const appJ = read("../src/App.tsx");
  const rankedJ = read("../src/views/RankedView.tsx");
  const profileJ = read("../src/views/ProfileView.tsx");
  const workerJ2 = read("../src/offline-worker.js");
  const viteJ = read("../vite.config.ts");
  const storageJ2 = read("../src/engine/storage.ts");
  const speechJ2 = read("../src/engine/speech.ts");
  const backupJ = read("../src/components/BackupDialog.tsx");
  const uiJ = read("../src/components/ui.tsx");
  const cssJ = read("../src/index.css");
  // Reveal tombstone key must sign the actual settlement (id/mode/correct/
  // responseMs + opponent + mock) in all three views, or a rematch of the
  // same seven questions inherits the previous reveal and unmasks early.
  for (const [name, src] of [["App", appJ], ["RankedView", rankedJ], ["ProfileView", profileJ]])
    if (!src.includes("2166136261") || !src.includes("16777619") ||
        !src.includes("responseMs") || !src.includes('opponentId ?? ""'))
      errors.push(`Reveal: ${name} settlement-signature key fragments required`);
  if (!appJ.includes("quietAchievements ? []") ||
      !appJ.includes("return !!progress.round?.feedback;"))
    errors.push("Reveal: quiet import must not flush deferred achievements; a scored final question must reveal at once");
  // 204/206 poison responses and redundant-worker cache resurrection.
  if (!workerJ2.includes("response.status === 204 || response.status === 206") ||
      !workerJ2.includes("emptyOrPartial") || !workerJ2.includes("status !== 204"))
    errors.push("PWA: 204/206 poison-response guards required");
  if (!viteJ.includes("collides with the generated") ||
      !viteJ.includes("shell public asset missing"))
    errors.push("PWA: vite shell-collision and missing-asset build guards required");
  // Bloated reveal marker must be whitelist-cleaned; save codes tolerate
  // whitespace introduced by chat/note-app round-trips.
  if (!storageJ2.includes("cleanRevealMarker") ||
      !storageJ2.includes('code.replace(/\\s+/g, "")'))
    errors.push("storage: reveal-marker cleaning and whitespace-tolerant save codes required");
  // Bare language tags (en/zh) are same-language local voices; dropping
  // them forces offline formal listening onto network voices.
  if (!speechJ2.includes("norm(v.lang) === language"))
    errors.push("TTS: bare language-tag voice matching required");
  if (!backupJ.includes("codeRef") || !backupJ.includes('autoCorrect="off"'))
    errors.push("BackupDialog: async code race guard and autocorrect-off required");
  if (!uiJ.includes("errorFor"))
    errors.push("UI: AudioControls error must be keyed by text (errorFor)");
  if (!cssJ.includes(".queue-drawer:has(> .select-field:nth-child(4))"))
    errors.push("Mobile: queue-drawer two-column layout up to 520px required");
  // Shell plugin must run post-order or index.html never enters the SW
  // version hash and index-only changes never update installed PWAs.
  if (!viteJ.includes("order: 'post'") && !viteJ.includes('order: "post"'))
    errors.push("PWA: offline-shell generateBundle must be post-order (index.html in version hash)");
  // Formal play in progress ignores re-taps (no supersede burning play 2).
  if (!speechJ2.includes("speechBusy"))
    errors.push("TTS: speechBusy guard for formal-play re-tap required");
  // Reset is irreversible like import: must back up first.
  if (backupJ.split("backupProgressBeforeImport(progress)").length < 3)
    errors.push("BackupDialog: reset must back up progress before overwriting");
}
// --- SW update / TTS background guards (2026-12-23 round) ---
{
  const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  const workerK = read("../src/offline-worker.js");
  const speechK = read("../src/engine/speech.ts");
  const appK = read("../src/App.tsx");
  // Nested unknown navigations (/scope/typo/index.html) served the shell
  // where its relative chunk URLs resolve under the typo path and boot
  // fails; nesting alone must canonicalise to the scope root.
  if (!workerK.includes("(rel.includes('/') || !rel.split('/').at(-1).includes('.'))"))
    errors.push("PWA: nested unknown navigations must canonicalise to the scope root");
  // Background repair must not race a newer worker's install precache
  // for the same thin link; forced downloads still run.
  if (!workerK.includes("const updateInstalling") ||
      !workerK.includes("if (!force && updateInstalling())"))
    errors.push("PWA: background offline-pack repair must yield to an installing update");
  // Discarded network responses (portal/404/wrong-MIME) must cancel
  // their bodies or they hold phone connections open.
  if (!workerK.includes("function discard(response)") ||
      (workerK.match(/discard\(response\)/g) ?? []).length < 5)
    errors.push("PWA: discarded network responses must cancel their bodies");
  // Silent-drop duration guards must subtract background-paused time,
  // or a chunk silent-dropping on return from background looks like it
  // spoke for the whole hidden span and burns a counted play. pagehide
  // (bfcache, no visibilitychange) must pause narration too.
  if (!speechK.includes("pausedAccumMs") ||
      !speechK.includes("pausedMs() - pausedAtIssue") ||
      !speechK.includes("pausedMs() - pausedAtFirstIssue") ||
      !appK.includes("function onPageHide() { pauseSpeech();"))
    errors.push("TTS: silent-drop guards must exclude background-paused time and pagehide must pause speech");
}
// --- Surface-cue / SW body-read / countdown guards (2026-12-23) ---
{
  const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  // Passage inference items: if only the answer hedges (may/might/could)
  // or only the distractors use absolutes (only/never/completely), the
  // item is guessable by tone without reading the passage.
  const hedge = /\b(may|might|could|probably|likely)\b/i;
  const absolute = /\b(only|all|never|always|every|completely|entirely)\b/i;
  for (const row of passages) {
    if (row.tier >= 4 && hedge.test(row.answer) &&
        !row.distractors.some((option) => hedge.test(option)))
      errors.push(`Passage ${row.id}: answer is the only hedged option (tone cue)`);
    if (row.tier >= 5 && !absolute.test(row.answer) &&
        row.distractors.filter((option) => absolute.test(option)).length >= 2)
      errors.push(`Passage ${row.id}: distractors carry absolutes the answer lacks (tone cue)`);
    const lengths = row.distractors.map((option) => option.length).sort((a, b) => a - b);
    const median = lengths[Math.floor(lengths.length / 2)];
    if ((row.answer.length > 1.8 * median && row.answer.length - median >= 15) ||
        (median > 1.8 * row.answer.length && median - row.answer.length >= 15))
      errors.push(`Passage ${row.id}: answer length ${row.answer.length} vs distractor median ${median} (length cue)`);
  }
  // Part 2 fragment distractors ("Only the manager, ...") are eliminable
  // by form alone; opening-word precision must stay near chance so the
  // first word never predicts correctness.
  const fragment = /^(Only|Not)\b[^.]*,|^It's .+, the .+\.$|^It's only\b/;
  const opening = new Map();
  for (const row of part2) {
    for (const option of row.distractors)
      if (fragment.test(option))
        errors.push(`Part 2 ${row.id}: fragment distractor ${JSON.stringify(option)}`);
    for (const [option, correct] of [[row.answer, 1], ...row.distractors.map((d) => [d, 0])]) {
      const word = option.split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, "");
      const stat = opening.get(word) ?? [0, 0];
      stat[0] += correct; stat[1] += 1;
      opening.set(word, stat);
    }
  }
  for (const [word, [correct, total]] of opening)
    if (total >= 15 && (correct / total < 0.15 || correct / total > 0.70))
      errors.push(`Part 2: opening word ${JSON.stringify(word)} precision ${correct}/${total} predicts correctness`);
  // TOEIC uses American spelling; British forms in options/headwords
  // (honour/cheque/licence class) teach the wrong written form.
  const british = /\b(honour|honours|cheque|cheques|licence|centre|favour|defence|offence|summarised|labelled|cancelled|publicised|recognised|millimetres|amongst|fulfil|harbour|travelling)\b/i;
  for (const [bankName, rows] of [["Grammar", grammar], ["Part 2", part2],
    ["Paraphrase", paraphrase], ["Word skills", wordSkills], ["Passages", passages]])
    for (const row of rows)
      for (const text of [row.term, row.prompt, row.question, row.passage, row.answer, ...(row.distractors ?? [])])
        if (text && british.test(text))
          errors.push(`${bankName} ${row.id}: British spelling ${JSON.stringify(text.match(british)[0])}; use American spelling`);
  for (const [word] of vocab)
    if (british.test(word)) errors.push(`Vocabulary ${word}: British headword; use American spelling`);
  // Shell body-read failure (null from shellHtmlOf) must never be folded
  // into "" and mistaken for a poisoned/portal page worth deleting.
  const workerL = read("../src/offline-worker.js");
  if (workerL.includes(".text().catch(() => '')") || !workerL.includes("async function shellHtmlOf"))
    errors.push("PWA: shell HTML reads must go through shellHtmlOf (null = unread, not poisoned)");
  // A sub-second hidden span (notification shade) must not let the
  // countdown fire on return; gap heuristics alone miss it.
  const questionL = read("../src/components/QuestionCard.tsx");
  if (!questionL.includes("wasHidden"))
    errors.push("QuestionCard: countdown wasHidden disarm required");
  // 320px rank strip: heading label ellipsises, LP number stays whole.
  const cssL = read("../src/index.css");
  if (!cssL.includes(".strip-heading>*") || !cssL.includes(".strip-heading>span:first-child"))
    errors.push("Mobile: 320px strip-heading ellipsis guard required");
}
// --- TTS onstart silent-drop / formal-play controls guards (2026-12-23) ---
{
  const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  const speechM = read("../src/engine/speech.ts");
  const questionM = read("../src/components/QuestionCard.tsx");
  const uiM = read("../src/components/ui.tsx");
  const cssM = read("../src/index.css");
  // Missing-voice engines can fire onstart then an impossibly fast
  // onend with no audio: the silent-drop duration guard must not be
  // gated on !chunkStarted, the partial/refund decision must key off
  // heardChunk (a chunk that ended after a plausible duration), the
  // whole-play guard must use it too, and the retry/report must cancel
  // any audio continuing under a premature onend. A synchronous
  // speak() throw likewise proves the chunk unissued, so its local
  // retry is allowed mid-passage.
  if (speechM.includes("if (!chunkStarted && chunkText.length >= 24") ||
      !speechM.includes("let heardChunk = false") ||
      !speechM.includes("reportError(heardChunk)") ||
      speechM.includes("totalChars >= 24") ||
      (speechM.match(/retryWithLocalVoice\(true\)/g) ?? []).length < 2)
    errors.push("TTS: onstart silent-drop guard, heardChunk partial/refund and mid-passage throw retry required");
  // Unnumbered "Speaker:" labels real Part 4 passages; requiring a
  // number read the label aloud at the start of a counted play.
  if (!speechM.includes("Speaker(?: \\d+)?"))
    errors.push("TTS: unnumbered Speaker: label must be stripped, not read aloud");
  // Second formal play charges at onStarted: plays>=2 must not disable
  // the button mid-play (focus drop, silenced aria-busy), and the
  // accent picker must be disabled during a counted play so an
  // accidental tap cannot open the native picker over the passage.
  if (!questionM.includes("plays >= 2 && !pendingPlay && !playingPlay") ||
      !questionM.includes("disabled={pendingPlay || playingPlay}") ||
      !uiM.includes("disabled={disabled}") ||
      !cssM.includes('.listening-play[aria-disabled="true"]') ||
      !cssM.includes(".accent-picker:has(select:disabled)"))
    errors.push("Mobile/TTS: formal play button stays enabled while playing; accent picker disabled during counted play");
}
// --- Surface-cue precision guards II (2026-12-23) ---
// Form alone once predicted correctness far above chance: Part 2 options
// containing "if" were correct 20/22 times and modal options ~65% (the
// correct reply hedged with will/would/can while distractors were flat
// past statements); passage options carrying absolutes (only/all/every/
// never) were correct under 5% of the time, so "cross out the absolute"
// beat reading; paraphrase answers opening not/make, grammar despite and
// word-skill approve openings, listening contractions and reading
// hyphenated compounds were similarly lopsided. Distractors now share
// those surface forms and supported answers carry absolutes too; keep
// every precision near its base rate (33% Part 2, 25% four-option).
{
  const precision = (rows, pattern) => {
    const answers = rows.filter((row) => pattern.test(row.answer)).length;
    const distractors = rows.flatMap((row) => row.distractors).filter((option) => pattern.test(option)).length;
    return { answers, distractors, rate: answers + distractors ? answers / (answers + distractors) : 0 };
  };
  // "may" is excluded: the month May in schedule answers is not a modal.
  const modal = precision(part2, /\b(will|would|can|could|should|might|must|'ll|'d)\b/i);
  if (modal.rate > 0.58)
    errors.push(`Part 2: modal options are correct ${modal.answers}/${modal.answers + modal.distractors} times; give distractors modal forms too`);
  const conditional = precision(part2, /\bif\b/i);
  if (conditional.rate > 0.62)
    errors.push(`Part 2: options containing "if" are correct ${conditional.answers}/${conditional.answers + conditional.distractors} times; add conditional distractors`);
  for (const kind of ["listening", "reading"]) {
    const absolute = precision(passages.filter((row) => row.kind === kind),
      /\b(only|all|never|always|every|completely|entirely)\b/i);
    if (absolute.rate < 0.12 || absolute.rate > 0.6)
      errors.push(`${kind}: absolute-word options are correct ${absolute.answers}/${absolute.answers + absolute.distractors} times; absolutes must not be an elimination cue`);
  }
  for (const word of ["not", "make"]) {
    const opening = precision(paraphrase, new RegExp(`^${word}\\b`, "i"));
    if (opening.answers + opening.distractors >= 10 && opening.rate > 0.55)
      errors.push(`Paraphrase: options opening ${JSON.stringify(word)} are correct ${opening.answers}/${opening.answers + opening.distractors} times`);
  }
  for (const [label, rows, word] of [["Grammar", grammar, "despite"], ["Word skills", wordSkills, "approve"]]) {
    const opening = precision(rows, new RegExp(`^${word}\\b`, "i"));
    if (opening.answers + opening.distractors >= 10 && opening.rate < 0.1)
      errors.push(`${label}: options opening ${JSON.stringify(word)} are correct only ${opening.answers}/${opening.answers + opening.distractors} times; the opening must not mean "wrong"`);
  }
  const contraction = precision(passages.filter((row) => row.kind === "listening"), /\b\w+'(s|re|ve|ll|d|m|t)\b/i);
  if (contraction.rate > 0.5)
    errors.push(`listening: contracted options are correct ${contraction.answers}/${contraction.answers + contraction.distractors} times`);
  const hyphen = precision(passages.filter((row) => row.kind === "reading"), /-/);
  if (hyphen.rate > 0.5)
    errors.push(`reading: hyphenated options are correct ${hyphen.answers}/${hyphen.answers + hyphen.distractors} times`);
  // Extreme Part 2 length ratios (answer twice the distractor median, or
  // under half) are pickable by shape in a listening item heard once.
  for (const row of part2) {
    const lengths = row.distractors.map((option) => option.length);
    const median = (lengths[0] + lengths[1]) / 2;
    if (row.answer.length > 2.1 * median || median > 2.2 * row.answer.length)
      errors.push(`Part 2 ${row.id}: answer length ${row.answer.length} vs distractor median ${median} (length cue)`);
  }
  // accountably is a rare dictionary adverb, not a TOEIC word form; the
  // accountable family trap uses accounting/accountant instead.
  for (const [label, rows] of [["Grammar", grammar], ["Word skills", wordSkills]])
    for (const row of rows)
      if ((row.distractors ?? []).some((option) => /^accountably$/i.test(option)))
        errors.push(`${label} ${row.id}: obscure fake-feeling distractor "accountably"`);
}
// --- Repeated-word traps / reverse cues / SW-TTS resilience (2026-12-23) ---
{
  const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  // Passage answers were once the unique highest word-overlap option in
  // 58% of tier 1-3 items (63% at tier 1): matching repeated words beat
  // reading. Distractors now repeat passage words with wrong facts
  // (swapped numbers, negated items, swapped subjects) and answers are
  // paraphrased; tier 1-3 unique-highest fell to ~28%. Keep it there.
  const stop = new Set("the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would can could should may might must shall to from in on as it its this that these those i you he she we they me him her us them my your his our their what which who whom when where why how all any both each few more most other some such no nor not only own same so than too very".split(" "));
  const stem = (word) => word.replace(/(ing|edly|edly|ed|es|s)$/, "");
  const contentWords = (text) => new Set((String(text ?? "").toLowerCase().match(/[a-z][a-z'-]*/g) ?? [])
    .map((word) => stem(word.replace(/['-]/g, ""))).filter((word) => word.length > 2 && !stop.has(word)));
  const passageByGroup = new Map();
  for (const row of passages) if (row.passage) passageByGroup.set(row.groupId ?? row.id, row.passage);
  const overlapStats = (rows) => {
    let uniqueHighest = 0;
    for (const row of rows) {
      const passageWords = contentWords(row.passage || passageByGroup.get(row.groupId ?? row.id) || "");
      const rate = (option) => {
        const words = [...contentWords(option)];
        return words.length ? words.filter((word) => passageWords.has(word)).length / words.length : 0;
      };
      if (rate(row.answer) > Math.max(...row.distractors.map(rate))) uniqueHighest += 1;
    }
    return rows.length ? uniqueHighest / rows.length : 0;
  };
  const foundation = passages.filter((row) => Number(row.tier) <= 3);
  const advanced = passages.filter((row) => Number(row.tier) >= 4);
  if (overlapStats(foundation) > 0.4)
    errors.push(`Passage tier 1-3: answer is unique highest word-overlap in ${Math.round(overlapStats(foundation) * 100)}% of items; add repeated-word trap distractors`);
  if (overlapStats(passages) > 0.45)
    errors.push(`Passage: answer is unique highest word-overlap in ${Math.round(overlapStats(passages) * 100)}% of items, expected at most 45%`);
  if (overlapStats(advanced) > 0.38)
    errors.push(`Passage tier 4-6: answer is unique highest word-overlap in ${Math.round(overlapStats(advanced) * 100)}% of items, expected at most 38%`);
  // Part 2 echo trap, both directions: answers once echoed the question
  // almost never (unique zero-overlap option correct 88%), so deleting
  // the echoing options beat listening. After rebalancing both unique
  // zero-overlap and unique-overlap precision sit near chance (~0.35).
  for (const [label, wantOverlap] of [["zero-overlap", false], ["overlap", true]]) {
    let sample = 0, correct = 0;
    for (const row of part2) {
      const questionWords = contentWords(row.question);
      const overlaps = [row.answer, ...row.distractors].map((option) =>
        [...contentWords(option)].some((word) => questionWords.has(word)));
      const flagged = overlaps.filter((has) => has === wantOverlap);
      if (flagged.length === 1) { sample += 1; if (overlaps[0] === wantOverlap) correct += 1; }
    }
    const rate = sample ? correct / sample : 0;
    if (sample >= 20 && (rate < 0.15 || rate > 0.55))
      errors.push(`Part 2: unique ${label} option is correct ${Math.round(rate * 100)}% of ${sample} items; echoing must not predict or eliminate`);
  }
  // Reverse surface cues: fixing "answer-only comma" by pairing commas
  // into distractors made the unique-comma option always wrong in
  // Part 2 (0/74), an elimination cue in the other direction. Unique-
  // feature precision must stay two-sided near chance.
  const uniquePrecision = (rows, has) => {
    let sample = 0, correct = 0;
    for (const row of rows) {
      const options = [row.answer, ...row.distractors];
      const flagged = options.filter(has);
      if (flagged.length === 1) { sample += 1; if (flagged[0] === row.answer) correct += 1; }
    }
    return { sample, rate: sample ? correct / sample : 0 };
  };
  for (const [label, has] of [["comma", (t) => t.includes(",")], ["apostrophe", (t) => /['\u2019]/.test(t)]]) {
    const stat = uniquePrecision(part2, has);
    if (stat.sample >= 20 && (stat.rate < 0.08 || stat.rate > 0.55))
      errors.push(`Part 2: unique-${label} option is correct ${Math.round(stat.rate * 100)}% of ${stat.sample} items; surface form must not predict or eliminate`);
  }
  const yesNo = uniquePrecision(part2, (t) => /^(yes|no)\b/i.test(t));
  if (yesNo.sample >= 20 && yesNo.rate > 0.55)
    errors.push(`Part 2: unique Yes/No opening is correct ${Math.round(yesNo.rate * 100)}% of ${yesNo.sample} items`);
  const ingStat = uniquePrecision(wordSkills, (t) => /\w+ing$/i.test(t.trim()));
  if (ingStat.sample >= 20 && ingStat.rate < 0.05)
    errors.push(`Word skills: unique -ing option is correct only ${Math.round(ingStat.rate * 100)}% of ${ingStat.sample} items; use same-part-of-speech distractors`);
  // TTS: an engine with no onstart/onboundary that ends chunk 1 after a
  // plausible duration has audibly played it; that end is started
  // evidence, and a later failure is partial, never a free full listen.
  const speechN = read("../src/engine/speech.ts");
  if (!speechN.includes("heardChunk = true; notifyStarted()") ||
      !speechN.includes("partial = started || heardChunk") ||
      speechN.includes("(partial = started)"))
    errors.push("TTS: plausible-duration chunk end must notifyStarted and count as partial on later failure");
  // SW: activate rotation must stand down while a newer worker installs
  // (else it deletes that worker's partial precache) and must never let
  // a delete failure skip clients.claim(); single-cache read failures
  // degrade to the next version instead of blocking every fallback.
  const workerN = read("../src/offline-worker.js");
  for (const marker of ["if (!otherUpdateWorker())", "unreadable cache: try the next version",
    "keep pruning", "Per-asset guard", "openCurrentCache()",
    "})().catch(() => ({ complete: false"])
    if (!workerN.includes(marker))
      errors.push(`SW: resilience marker missing: ${JSON.stringify(marker)}`);
  if (workerN.includes("for (const name of others) if (name !== keepOther) await caches.delete(name);"))
    errors.push("SW: bare activate rotation delete returned; rotation must be best-effort and stand down for installing workers");
  // Vite replaces only the first placeholder occurrence; a second copy
  // in a comment would receive the substitution instead of the code.
  for (const placeholder of ["__CACHE_VERSION__", "__PRECACHE_FILES__"])
    if ((workerN.match(new RegExp(placeholder, "g")) ?? []).length !== 1)
      errors.push(`SW: ${placeholder} must appear exactly once for vite substitution`);
  // Boot cache-purge paths must never touch saved progress.
  for (const rel of ["../index.html", "../src/main.tsx"]) {
    const code = read(rel).split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
    if (/localStorage\s*\./.test(code))
      errors.push(`Boot: ${rel} must not access localStorage; cache purge must leave progress intact`);
  }
  // Manifest body validation (portal HTML under a manifest URL must not
  // count as offline-complete), deferred promotion using the same
  // validity check as the completeness sweep, short-utterance
  // silent-drop refund (no 24-char floor), first-install failure
  // clearing the update throttle, and 320px promotion particle clip.
  if (!workerN.includes("function isManifestJson(text)") ||
      !workerN.includes("if (!(await packAssetCached(cache, asset, true)))"))
    errors.push("SW: manifest body validation and validity-checked deferred promotion required");
  if (speechN.includes("totalChars >= 24"))
    errors.push("TTS: silent-drop guard must not exempt short utterances from refund");
  const mainN = read("../src/main.tsx");
  if (!mainN.includes("worker.state === 'redundant' && !registration.active"))
    errors.push("Boot: first-install failure must clear the SW update throttle");
  if (!read("../src/index.css").includes(".promotion-content{overflow:hidden}"))
    errors.push("CSS: promotion dialog must clip particles at 320px");
}
// Exam-length sets (toeicLong.json): ten long readings and ten long talks or
// conversations, three questions each, unlocked at a predicted 850.
{
  const rows = loadBank("toeicLong.json");
  const audio = JSON.parse(readFileSync(new URL("../src/data/listeningAudioManifest.json", import.meta.url), "utf8"));
  const wordCount = text => text.split(/\s+/).filter(Boolean).length;
  const groups = new Map();
  // Only the first row of a set carries the text.
  const textOf = row => rows.find(entry => entry.id === row.groupId)?.passage ?? "";
  let longest = 0;
  for (const row of rows) {
    groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
    const options = [row.answer, ...row.distractors];
    if (!row.long || row.cefr !== "C1" || ![5, 6].includes(row.tier)) errors.push(`${row.id}: long rows must be flagged, C1 and tier 5-6`);
    if (options.length !== 4 || new Set(options.map(o => o.toLowerCase())).size !== 4) errors.push(`${row.id}: long rows need four distinct options`);
    const quote = row.note.match(/「([^「」]*[A-Za-z][^「」]*)」/)?.[1];
    if (!quote || !textOf(row).replace(/\s+/g, " ").includes(quote)) errors.push(`${row.id}: the evidence must be quoted from the passage`);
    for (const text of [row.note, row.passageZh ?? ""])
      for (const char of text) if (simplifiedOnly.has(char)) errors.push(`${row.id}: simplified character ${char}`);
    if (options.every(option => option === row.answer || option.length < row.answer.length)) longest++;
    if (row.kind === "listening" && (!audio[row.id] || !existsSync(new URL(`../public/audio/listening/${row.id}.mp3`, import.meta.url))))
      errors.push(`${row.id}: long listening needs a recording`);
  }
  for (const [id, set] of groups) {
    const words = wordCount(set[0].passage);
    const [min, max] = set[0].kind === "listening" ? [120, 190] : [180, 290];
    if (set.length !== 3 || set.some((row, i) => row.questionIndex !== i + 1 || row.questionCount !== 3 || row.tier !== set[0].tier))
      errors.push(`${id}: a long set is one passage with questions 1-3`);
    if (words < min || words > max) errors.push(`${id}: ${words} words, expected ${min}-${max}`);
  }
  for (const kind of ["listening", "reading"])
    if ([...groups.values()].filter(set => set[0].kind === kind).length < 10) errors.push(`long: fewer than 10 ${kind} sets`);
  if (longest / rows.length > .4) errors.push(`long: the answer is the longest option in ${longest}/${rows.length}`);
  console.log(`Long sets: ${groups.size}, ${rows.length} questions; answer strictly longest in ${longest}`);
}

// Starter bank (toeicStarter.json, V2.18): for people who know only a few
// words, so sentences stay short and every question keeps exactly four options
// (Part 2: three). test-v218 checks that every word can be tapped for Chinese.
// The bridge bank (toeicBridge.json, V2.29) follows the same rules one step up:
// the questions between the lowest rank and the ordinary bank.
// Later additions (toeicMore.json, V2.35) name the rank they were written for,
// and that rank sets the label and how long the English may be.
const written = {
  iron: { cefr: "A1", tier: 1, sentence: [4, 8], short: 16, passage: 32 },
  bronze: { cefr: "A2", tier: 1, sentence: [4, 11], short: 20, passage: 42 },
  silver: { cefr: "A2", tier: 1, sentence: [5, 12], short: 20, passage: 50 },
  gold: { cefr: "A2", tier: 1, sentence: [5, 12], short: 20, passage: 55 },
  platinum: { cefr: "B1", tier: 2, sentence: [5, 13], short: 22, passage: 70 },
  emerald: { cefr: "B1", tier: 3, sentence: [5, 14], short: 22, passage: 75 },
  diamond: { cefr: "B2", tier: 3, sentence: [6, 15], short: 24, passage: 80 },
  master: { cefr: "B2", tier: 4, sentence: [6, 15], short: 24, passage: 85 },
  grandmaster: { cefr: "C1", tier: 5, sentence: [6, 16], short: 24, passage: 90 },
  challenger: { cefr: "C1", tier: 6, sentence: [6, 18], short: 26, passage: 90 },
};
const starterIds = new Set(ids);
const starterPrompts = new Set(prompts);
for (const { name, file, cefr, digit, sentence, short, passage } of [
  { name: "Starter", file: "toeicStarter.json", cefr: "A1", digit: "3", sentence: [4, 8], short: 16, passage: 32 },
  { name: "Bridge", file: "toeicBridge.json", cefr: "A2", digit: "6", sentence: [5, 11], short: 20, passage: 50 },
  { name: "More", file: "toeicMore.json", digit: "7" },
]) {
  const levelOf = row => {
    if (cefr) return { cefr, tier: 1, sentence, short, passage };
    if (!written[row.rank]) errors.push(`${name} ${row.id}: unknown rank ${row.rank}`);
    return written[row.rank] ?? written.gold;
  };
  const { words: bankWords = [], gloss = {}, ...bank } = JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url), "utf8"));
  const audio = JSON.parse(readFileSync(new URL("../src/data/listeningAudioManifest.json", import.meta.url), "utf8"));
  const terms = new Set(vocab.map(([word]) => canonical(word)));
  const wordCount = text => text.split(/\s+/).filter(Boolean).length;
  const zhOptions = (label, options) => {
    if (options.length !== 4 || new Set(options).size !== 4) errors.push(`${label}: expected four distinct options`);
    options.forEach(option => auditText(label, option));
  };
  for (const row of bankWords) {
    const [word, , pos, zh, cefr, topic, , tier, exampleEn, exampleZh] = row;
    const label = `Starter word ${word}`;
    if (row.length !== 10 || cefr !== "A1" || tier !== 1 || !positions.includes(pos) || !topics.includes(topic)) errors.push(`${label}: malformed row`);
    if (terms.has(canonical(word))) errors.push(`${label}: already in the bank`);
    terms.add(canonical(word));
    [zh, exampleZh].forEach(text => auditText(label, text));
    if (wordCount(exampleEn) > 9) errors.push(`${label}: the example has ${wordCount(exampleEn)} words, expected at most 9`);
  }
  for (const row of bank.phrases) {
    const label = `${name} ${row.id}`;
    const level = levelOf(row);
    if (row.cefr !== level.cefr || row.tier !== level.tier) errors.push(`${label}: expected ${level.cefr}, tier ${level.tier}`);
    if (!cefr && !topics.includes(row.topic)) errors.push(`${label}: unknown topic`);
    unique(starterIds, row.id, label);
    unique(starterPrompts, row.term, label);
    zhOptions(label, [row.zh, ...row.distractorsZh]);
    const [min, max] = row.kind === "phrase" ? [2, cefr ? 4 : 5] : level.sentence;
    if (wordCount(row.term) < min || wordCount(row.term) > max) errors.push(`${label}: ${wordCount(row.term)} words, expected ${min}-${max}`);
  }
  const kinds = [["grammar", `^g${digit}\\d{3}$`, 3], ["wordSkill", `^ws_${digit}\\d{3}$`, 3], ["paraphrase", `^pp_${digit}\\d{3}$`, 3], ["part2", `^p2_${digit}\\d{3}$`, 2],
    ["passages", `^p(34|7)_${cefr === "A1" ? 5 : digit}\\d{5}$`, 3]];
  for (const [kind, idPattern, distractors] of kinds) {
    const rows = bank[kind];
    for (const row of rows) {
      const label = `${name} ${row.id}`;
      const text = row.passage ?? row.question ?? row.prompt;
      if (!new RegExp(idPattern).test(row.id)) errors.push(`${label}: invalid ID`);
      unique(starterIds, row.id, label);
      unique(starterPrompts, text, label);
      const level = levelOf(row);
      if (row.cefr !== level.cefr || row.tier !== level.tier || !topics.includes(row.topic)) errors.push(`${label}: expected ${level.cefr}, tier ${level.tier} and a known topic`);
      for (const value of [row.note, row.passageZh ?? row.questionZh ?? row.promptZh]) auditText(label, value);
      auditOptions(row, distractors, label);
      const words = wordCount(text.replaceAll("Woman: ", "").replaceAll("Man: ", ""));
      if (words > (row.passage ? level.passage : level.short)) errors.push(`${label}: ${words} words is too long`);
      if ((kind === "grammar" || kind === "wordSkill" && row.skill !== "同義反義") && text.split("_____").length !== 2) errors.push(`${label}: expected exactly one blank`);
      if (row.passage) {
        const quote = row.note.match(/「([^「」]*[A-Za-z0-9][^「」]*)」/)?.[1];
        if (!quote || !row.passage.includes(quote)) errors.push(`${label}: the evidence must be quoted from the passage`);
      }
      if ((kind === "part2" || row.kind === "listening") && (!audio[row.id] || !existsSync(new URL(`../public/audio/listening/${row.id}.mp3`, import.meta.url))))
        errors.push(`${label}: listening needs a recording`);
    }
    const longest = rows.filter(row => row.answer.length > Math.max(...row.distractors.map(option => option.length))).length;
    if (longest / rows.length > .4) errors.push(`${name} ${kind}: the answer is the longest option in ${longest}/${rows.length}`);
  }
  for (const text of Object.values(gloss)) auditText("Starter gloss", text);
  if (cefr === "A1" && bankWords.length < 450) errors.push("Expected at least 450 starter words");
  console.log(`${name} bank: ${bankWords.length} words, ${bank.phrases.length} phrases and sentences, ${kinds.reduce((sum, [kind]) => sum + bank[kind].length, 0)} questions`);
}
// Medium readings (toeicMid.json, V2.18): between a notice and an exam-length page.
{
  const rows = loadBank("toeicMid.json");
  const groups = new Map();
  const mediumIds = new Set(ids);
  let longest = 0;
  for (const row of rows) {
    groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
    unique(mediumIds, row.id, row.id);
    if (!row.medium || row.kind !== "reading" || !/^p7_4\d{5}$/.test(row.id) || ![["B2", 4], ["C1", 5]].some(([cefr, tier]) => row.cefr === cefr && row.tier === tier))
      errors.push(`${row.id}: medium rows are flagged readings, B2 tier 4 or C1 tier 5`);
    if (!topics.includes(row.topic) || !passageSkills.has(row.skill)) errors.push(`${row.id}: unknown topic or skill`);
    auditOptions(row, 3, row.id);
    auditText(row.id, row.note);
    const text = groups.get(row.groupId)[0].passage ?? "";
    const quote = row.note.match(/「([^「」]*[A-Za-z][^「」]*)」/)?.[1];
    if (!quote || !text.replace(/\s+/g, " ").includes(quote)) errors.push(`${row.id}: the evidence must be quoted from the passage`);
    if (row.answer.length > Math.max(...row.distractors.map(option => option.length))) longest++;
  }
  for (const [id, set] of groups) {
    const words = (set[0].passage ?? "").split(/\s+/).filter(Boolean).length;
    const [min, max] = set[0].tier === 5 ? [150, 230] : set.length === 2 ? [80, 115] : [110, 175];
    if (id !== set[0].id || set.length < 2 || set.length > 3 || set.some((row, i) => row.questionIndex !== i + 1 || row.questionCount !== set.length || row.tier !== set[0].tier))
      errors.push(`${id}: a medium set is one passage with two or three questions in order`);
    if (words < min || words > max) errors.push(`${id}: ${words} words, expected ${min}-${max}`);
    auditText(id, set[0].passageZh);
  }
  if (groups.size < 12) errors.push("Expected at least 12 medium reading sets");
  if (longest / rows.length > .4) errors.push(`medium: the answer is the longest option in ${longest}/${rows.length}`);
  console.log(`Medium sets: ${groups.size}, ${rows.length} questions; answer strictly longest in ${longest}`);
}
// Texts for the reading mode only (toeicReads.json, V2.50). Each names the rank
// it was written for, which sets its difficulty, its label and its length.
{
  const lengths = { iron: [12, 32], bronze: [30, 50], silver: [60, 95], gold: [70, 105], platinum: [100, 150], emerald: [120, 220], diamond: [180, 260], master: [200, 280] };
  const rows = loadBank("toeicReads.json");
  const groups = new Map();
  const readIds = new Set(starterIds), texts = new Set(starterPrompts);
  let longest = 0;
  for (const row of rows) {
    groups.set(row.groupId, [...(groups.get(row.groupId) ?? []), row]);
    unique(readIds, row.id, row.id);
    const level = written[row.rank];
    if (row.kind !== "reading" || !/^p7_8\d{5}$/.test(row.id) || !lengths[row.rank] || row.cefr !== level.cefr || row.tier !== level.tier)
      errors.push(`${row.id}: a reading-mode row needs its own id, a known rank and the label of that rank`);
    if (row.medium && row.long || !row.medium && !row.long && !["iron", "bronze"].includes(row.rank)) errors.push(`${row.id}: flag it medium or long`);
    if (!topics.includes(row.topic) || !passageSkills.has(row.skill)) errors.push(`${row.id}: unknown topic or skill`);
    if (!row.question.endsWith("?")) errors.push(`${row.id}: question must end with ?`);
    auditOptions(row, 3, row.id);
    auditText(row.id, row.note);
    const quote = row.note.match(/證據句：「([^「」]+)」$/)?.[1];
    if (!quote || !(groups.get(row.groupId)[0].passage ?? "").replace(/\s+/g, " ").includes(quote)) errors.push(`${row.id}: the evidence must be quoted from the passage`);
    if (row.answer.length > Math.max(...row.distractors.map(option => option.length))) longest++;
  }
  for (const [id, set] of groups) {
    const words = (set[0].passage ?? "").split(/\s+/).filter(Boolean).length, [min, max] = lengths[set[0].rank] ?? [0, 0];
    if (id !== set[0].id || set.length < 2 || set.length > 3 || set.some((row, i) => row.questionIndex !== i + 1 || row.questionCount !== set.length
      || row.rank !== set[0].rank || row.medium !== set[0].medium || row.long !== set[0].long || row.topic !== set[0].topic))
      errors.push(`${id}: a set is one passage with two or three questions in order`);
    if (words < min || words > max) errors.push(`${id}: ${words} words, expected ${min}-${max}`);
    if (new Set(set.map(row => row.question)).size !== set.length) errors.push(`${id}: the same question twice`);
    unique(texts, set[0].passage, id);
    auditText(id, set[0].passageZh);
  }
  if (longest / rows.length > .4) errors.push(`reading mode: the answer is the longest option in ${longest}/${rows.length}`);
  console.log(`Reading-mode sets: ${groups.size}, ${rows.length} questions; answer strictly longest in ${longest}`);
}
// Translations shown with the answer (sentenceZh.json, V2.23): every sentence
// question and every Part 2 reply has one, and none points at a missing id.
{
  const { sentences, replies } = JSON.parse(readFileSync(new URL("../src/data/sentenceZh.json", import.meta.url), "utf8"));
  const starter = JSON.parse(readFileSync(new URL("../src/data/toeicStarter.json", import.meta.url), "utf8"));
  const bridge = JSON.parse(readFileSync(new URL("../src/data/toeicBridge.json", import.meta.url), "utf8"));
  const more = JSON.parse(readFileSync(new URL("../src/data/toeicMore.json", import.meta.url), "utf8"));
  const mainland = /視頻|軟件|硬件|信息|網絡|打印|默認|質量|短信|出租車|地鐵站台|優化|激活/;
  for (const [name, lines, rows] of [["Sentence", sentences, [...grammar, ...paraphrase, ...loadBank("toeicWordSkills.json")]], ["Reply", replies, [...part2, ...starter.part2, ...bridge.part2, ...more.part2]]]) {
    const wanted = new Set(rows.map(row => row.id));
    for (const id of wanted) {
      const zh = lines[id];
      auditText(`${name} translation ${id}`, zh);
      if (!zh) continue;
      if (!/[\u4e00-\u9fff]/.test(zh) || /_{2,}/.test(zh)) errors.push(`${name} translation ${id}: expected a full Chinese sentence`);
      if (!/[。？！]$/.test(zh)) errors.push(`${name} translation ${id}: must end with 。？ or ！`);
      if (mainland.test(zh)) errors.push(`${name} translation ${id}: use Taiwan wording, got ${zh}`);
    }
    for (const id of Object.keys(lines)) if (!wanted.has(id)) errors.push(`${name} translation ${id}: no such question`);
    console.log(`${name} translations: ${wanted.size}`);
  }
}

// Example sentences for single words (wordExamples.json, V2.32): every word has
// one here, in recallExamples.json or borrowed from a grammar question.
{
  const read = name => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
  const examples = read("wordExamples.json");
  const taught = read("recallExamples.json");
  const borrowed = new Set(grammar.filter(row => row.cat === "商務搭配與易混字" && row.term === row.answer && /^[a-z]+$/.test(row.term)).map(row => row.term));
  const terms = new Set(read("toeicVocab.json").map(([term]) => term));
  const irregular = { fight: "fought", steal: "stole", mislead: "misled", undergo: "underwent", overcome: "overcame", dig: "dug", cling: "clung", flee: "fled",
    grind: "ground", overpay: "overpaid", repay: "repaid", misunderstand: "misunderstood" };
  const seen = new Set();
  for (const term of terms) {
    if (!examples[term] && !taught[term] && !borrowed.has(term)) errors.push(`Word example ${term}: missing, add it to wordExamples.json`);
  }
  for (const [term, [en, zh]] of Object.entries(examples)) {
    const label = `Word example ${term}`;
    if (!terms.has(term)) errors.push(`${label}: no such word`);
    unique(seen, en, label);
    auditText(label, zh);
    // The word itself or a regular ending: s, es, ed, ing, y to ies, f to ves.
    const stem = term.replace(/(?:e|y|f|fe|ie)$/, "");
    const forms = new RegExp(`(?<![a-z])(?:${term}(?:s|es|d|ed|ing|${term.at(-1)}ed|${term.at(-1)}ing)?|${stem}(?:ing|ies|ied|ves|ying)${irregular[term] ? `|${irregular[term]}` : ""})(?![a-z])`, "i");
    if (!forms.test(en)) errors.push(`${label}: the sentence does not use the word: ${en}`);
    if (en.split(" ").length > 14) errors.push(`${label}: ${en.split(" ").length} words, expected at most 14`);
    if (!/[.?!]"?$/.test(en) || !/[。？！」]$/.test(zh)) errors.push(`${label}: both sentences need an ending mark`);
  }
  console.log(`Word examples: ${Object.keys(examples).length}`);
}

// Option meanings shown with the answer (optionZh.json, V2.24): one per option,
// in the order [answer, ...distractors]. option-zh.lock.json remembers which
// English each meaning was written for, so an edited or reordered option cannot
// silently keep the old Chinese. After updating optionZh.json, accept the new
// English with: node scripts/audit-bank.mjs --accept-options
{
  const read = name => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), "utf8"));
  const starter = read("toeicStarter.json");
  const bridge = read("toeicBridge.json");
  const more = read("toeicMore.json");
  const meanings = read("optionZh.json");
  const lockUrl = new URL("./option-zh.lock.json", import.meta.url);
  const rows = [...grammar, ...paraphrase, ...loadBank("toeicWordSkills.json"), ...starter.wordSkill, ...bridge.wordSkill, ...part2, ...starter.part2, ...bridge.part2,
    ...["toeicListeningFoundation.json", "toeicListeningAdvanced.json", "toeicReadingFoundation.json", "toeicReadingAdvanced.json", "toeicMid.json", "toeicLong.json"].flatMap(loadBank), ...starter.passages, ...bridge.passages, ...loadBank("toeicReads.json"), ...more.wordSkill, ...more.part2, ...more.passages];
  const byId = new Map([...starter.grammar, ...starter.paraphrase, ...bridge.grammar, ...bridge.paraphrase, ...more.grammar, ...more.paraphrase, ...rows].map(row => [row.id, row]));
  const lock = Object.fromEntries([...byId].map(([id, row]) => [id,
    createHash("sha256").update(JSON.stringify([row.answer, ...row.distractors])).digest("hex").slice(0, 8)]));
  if (process.argv.includes("--accept-options")) writeFileSync(lockUrl, JSON.stringify(lock).replaceAll(",", ",\n") + "\n");
  const accepted = JSON.parse(readFileSync(lockUrl, "utf8"));
  const mainland = /視頻|軟件|硬件|信息|網絡|打印|默認|質量|短信|出租車|優化|激活|酒店|用戶/;
  for (const [id, row] of byId) {
    const zh = meanings[id];
    if (zh?.length !== row.distractors.length + 1) { errors.push(`Option meanings ${id}: expected ${row.distractors.length + 1}, got ${zh?.length ?? 0}`); continue; }
    if (new Set(zh).size !== zh.length) errors.push(`Option meanings ${id}: two options read the same in Chinese`);
    for (const line of zh) {
      auditText(`Option meanings ${id}`, line);
      if (mainland.test(line)) errors.push(`Option meanings ${id}: use Taiwan wording, got ${line}`);
    }
    if (accepted[id] !== lock[id]) errors.push(`Option meanings ${id}: the English options changed; update optionZh.json, then run node scripts/audit-bank.mjs --accept-options`);
  }
  for (const id of Object.keys(meanings)) if (!byId.has(id)) errors.push(`Option meanings ${id}: no such question`);
  console.log(`Option meanings: ${byId.size}`);
}

if (errors.length) {
  for (const error of errors) console.error(error);
  console.error(`\nAudit failed with ${errors.length} error(s).`);
  process.exitCode = 1;
} else {
  console.log("Audit passed: no duplicate words, prompts or options, missing fields, or Simplified-only characters.");
}

