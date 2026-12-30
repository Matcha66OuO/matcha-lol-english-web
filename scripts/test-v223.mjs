// V2.23: every answered question shows its sentence in Chinese, whether the
// answer was right or wrong, and never before it is answered.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const B = await load("data/wordBank.ts");
  const { hintText } = await load("engine/village.ts");
  const { makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const noop = () => {};
  const escaped = text => renderToStaticMarkup(text);
  const card = (question, picked, extra) => renderToStaticMarkup(createElement(QuestionCard,
    { question, picked, accent: "US", marked: false, onAccent: noop, onStar: noop, onPick: noop, onNext: noop, ...extra }));
  const block = html => html.match(/<div class="sentence-zh">.*?<\/div>/s)?.[0] ?? "";
  const count = (html, text) => html.split(escaped(text)).length - 1;
  const spread = (items, size = 40) => items.filter((_, index) => index % Math.ceil(items.length / size) === 0);

  await check("every sentence question has a translation, right or wrong, only after the answer", () => {
    for (const [mode, items] of [["grammar", B.GRAMMAR_ITEMS], ["paraphrase", B.PARAPHRASE_ITEMS], ["wordSkill", B.WORD_SKILL_ITEMS]]) {
      for (const item of items) assert.ok(item.sentenceZh, item.id);
      for (const item of spread(items)) {
        const question = makeQuestion(item, mode);
        const right = question.options.indexOf(question.answer);
        assert.equal(count(card(question, null), item.sentenceZh), 0, `${item.id} gives the Chinese away`);
        for (const picked of [right, (right + 1) % question.options.length, -1]) {
          const html = card(question, picked);
          assert.ok(block(html).includes(escaped(item.sentenceZh)), `${item.id} picked ${picked}`);
          assert.equal(count(html, item.sentenceZh), 1, `${item.id}: shown twice`);
          assert.ok(html.indexOf("sentence-zh") < html.indexOf("usage-tip"), `${item.id}: below the explanation`);
        }
      }
    }
  });

  await check("a Part 2 answer shows both the question and the reply in Chinese", () => {
    for (const item of B.PART2_ITEMS) assert.ok(item.replyZh, item.id);
    for (const item of spread(B.PART2_ITEMS)) {
      const question = makeQuestion(item, "part2");
      assert.equal(block(card(question, null)), "");
      // V2.24: the reply is the right option, so its Chinese is on the 正解 line.
      const html = card(question, 0);
      assert.ok(block(html).includes(escaped(item.part2.questionZh)), item.id);
      const right = html.match(/<div data-right="true"><dt>正解<\/dt>.*?<\/div>/s)?.[0] ?? "";
      assert.ok(right.includes(escaped(item.replyZh)), item.id);
    }
    // Exam conditions keep hiding the text until the match is reviewed.
    const question = makeQuestion(B.PART2_ITEMS[0], "part2");
    for (const state of [{ examMode: true, deferStudy: true }, { mockMode: true, deferStudy: true }]) assert.equal(block(card(question, 0, state)), "");
  });

  await check("a passage shows its Chinese once, at the end of the set", () => {
    const passages = B.PASSAGE_ITEMS.filter(item => !item.passage.long && !item.passage.medium);
    for (const item of spread(passages, 60)) {
      const { kind, questionIndex = 1, questionCount = 1, passageZh } = item.passage;
      const html = card(makeQuestion(item, kind === "listening" ? "part34" : "reading7"), 0);
      if (questionIndex < questionCount) assert.equal(count(html, passageZh), 0, `${item.id}: early`);
      else assert.ok(block(html).includes(escaped(passageZh)) && count(html, passageZh) === 1, item.id);
    }
    const long = B.READING7_ITEMS.find(item => item.passage.long && item.passage.questionIndex === item.passage.questionCount);
    const html = card(makeQuestion(long, "reading7"), 0);
    assert.equal(block(html), "");
    assert.equal(count(html, long.passage.passageZh), 1);
  });

  await check("hints and the first lesson work as before", () => {
    // A bank translation answers many of these questions, so it is no hint.
    const bank = [...B.GRAMMAR_ITEMS, ...B.PARAPHRASE_ITEMS, ...B.WORD_SKILL_ITEMS].filter(item => item.cefr !== "A1" && !item.bridge && !item.rank);
    assert.ok(bank.length > 2000 && bank.every(item => hintText(item) === undefined));
    // Words whose example comes from a grammar question must not count as
    // taught words with an example of their own.
    const borrowed = B.WORDS.filter(item => item.exampleEn && !item.exampleZh);
    assert.ok(borrowed.length && borrowed.every(item => item.sentenceZh));
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("Translations after every answer passed.");
