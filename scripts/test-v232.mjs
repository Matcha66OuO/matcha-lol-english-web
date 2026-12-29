// V2.32: every single-word answer comes with an example sentence and its
// Chinese, behind 看詳解 and never before the question is answered.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import usages from "../src/data/wordExamples.json" with { type: "json" };

globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
try {
  const { WORDS } = await load("data/wordBank.ts");
  const { makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { recallPrompt } = await load("engine/recall.ts");
  const { expressionCard } = await load("engine/study.ts");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const noop = () => {};
  const card = (question, picked) => renderToStaticMarkup(createElement(QuestionCard,
    { question, picked, accent: "US", marked: false, onAccent: noop, onStar: noop, onPick: noop, onNext: noop }));
  const count = (html, text) => html.split(renderToStaticMarkup(text)).length - 1;

  for (const item of WORDS) {
    assert.ok(item.exampleEn ? item.exampleZh ?? item.sentenceZh : item.usage?.en && item.usage.zh, `${item.term} has no example`);
    assert.ok(!(item.exampleEn && item.usage), `${item.term} has two examples`);
  }

  const words = WORDS.filter(item => item.usage);
  assert.equal(words.length, Object.keys(usages).length);
  const sample = [words.find(item => item.term === "fleet"), ...words.filter((_, index) => index % 100 === 0)];
  for (const item of sample) for (const mode of ["enZh", "zhEn"]) {
    const { en, zh } = item.usage;
    const question = makeQuestion(item, mode);
    const right = question.options.indexOf(question.answer);
    const before = card(question, null);
    assert.equal(count(before, en) + count(before, zh), 0, `${item.term}: shown before answering`);
    for (const picked of [right, (right + 1) % question.options.length, -1]) {
      const html = card(question, picked);
      assert.deepEqual([count(html, en), count(html, zh)], [1, 1], `${item.term} ${mode} ${picked}`);
      assert.ok(html.indexOf('class="explain"') < html.indexOf("example-block"), `${item.term}: belongs behind 看詳解`);
    }
    // The saved card keeps the sentence the player just read.
    assert.equal(expressionCard(item).example, en);
  }

  // These sentences only illustrate: they add no word to the spelling deck.
  assert.ok(words.every(item => recallPrompt(item) === null));
} finally {
  await server.close();
}
console.log("Examples for single-word answers passed.");
