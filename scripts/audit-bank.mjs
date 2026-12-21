import { readFileSync, readdirSync } from "node:fs";
import simplifiedToTraditional from "opencc-js/dict/STCharacters";
import traditionalToSimplified from "opencc-js/dict/TSCharacters";
import taiwanVariants from "opencc-js/dict/TWVariants";

const cefrLevels = ["A2", "B1", "B2", "C1", "C2"];
const topics = ["職場辦公", "商務合約", "財務金融", "行銷營運", "人資管理", "旅遊交通", "日常溝通", "文法搭配"];
const categoryMinimums = {
  詞性變化: 55, 時態語態: 40, 主詞動詞一致: 35, 關係子句: 35, 分詞構句: 40,
  動名詞不定詞: 35, 連接詞介系詞: 45, 假設與倒裝: 40, 比較與數量: 35, 商務搭配與易混字: 60,
};
const positions = ["n.", "v.", "adj.", "adv.", "prep.", "conj."];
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

if (vocab.length < 3529) errors.push(`Expected at least 3,529 vocabulary rows, found ${vocab.length}`);
if (grammar.length < 440) errors.push(`Expected at least 440 grammar questions, found ${grammar.length}`);
if (part2.length < 160) errors.push(`Expected at least 160 Part 2 questions, found ${part2.length}`);
if (paraphrase.length < 230) errors.push(`Expected at least 230 paraphrase questions, found ${paraphrase.length}`);

for (const [index, row] of vocab.entries()) {
  const label = `Vocabulary row ${index + 1}`;
  if (!Array.isArray(row) || row.length !== 7) {
    errors.push(`${label}: expected [word, ipa, pos, zh, cefr, topic, src]`);
    continue;
  }
  const fields = ["word", "ipa", "pos", "zh", "cefr", "topic", "src"];
  row.forEach((value, field) => auditText(`${label} ${fields[field]}`, value));
  const [word, , pos, , cefr, topic] = row;
  unique(words, word, label);
  if (!positions.includes(pos)) errors.push(`${label}: unsupported POS ${JSON.stringify(pos)}`);
  count(vocabCefr, cefr, `${label} CEFR`);
  count(vocabTopics, topic, `${label} topic`);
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
    if (quantity === 0) errors.push(`${kind}: no questions at ${level}`);
  }
}
for (const [trap, quantity] of traps) {
  if (quantity === 0) errors.push(`Part 2: no questions for ${trap}`);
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

console.log(`Vocabulary: ${vocab.length.toLocaleString("en-US")} | Grammar: ${grammar.length} | Part 2: ${part2.length} | Paraphrase: ${paraphrase.length}`);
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

if (errors.length) {
  for (const error of errors) console.error(error);
  console.error(`\nAudit failed with ${errors.length} error(s).`);
  process.exitCode = 1;
} else {
  console.log("Audit passed: no duplicate words, prompts or options, missing fields, or Simplified-only characters.");
}
