import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import examples from "../src/data/recallExamples.json" with { type: "json" };
import grammar from "../src/data/toeicGrammar.json" with { type: "json" };

const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = path => server.ssrLoadModule("/src/" + path);
  const { WORDS } = await load("data/wordBank.ts");
  const { recallPrompt, recallRating } = await load("engine/recall.ts");
  const { reviewCard, getDeck } = await load("engine/srsEngine.ts");
  const { initialProgress } = await load("engine/storage.ts");
  const { RecallCard } = await load("views/CardsView.tsx");
  const original = new Set(grammar.filter(g => g.cat === "商務搭配與易混字" && g.term === g.answer && /^[a-z]+$/.test(g.term)).map(g => g.term));
  const added = WORDS.filter(w => Object.hasOwn(examples, w.term));
  assert.equal(added.length, Object.keys(examples).length);
  assert.ok(added.length >= 150);
  assert.equal(new Set(added.map(w => w.exampleEn)).size, added.length);
  for (const card of added) {
    assert.ok(!original.has(card.term));
    assert.match(card.exampleZh, /[\u4e00-\u9fff]/);
    assert.match(card.collocation, /[a-z].* · .*[\u4e00-\u9fff]/i);
    const prompt = recallPrompt(card);
    assert.ok(prompt, card.term);
    const stem = card.term.replace(/e$/, "");
    const expected = [card.term, card.term + "s", card.term + "es", stem + "ed", stem + "ing"];
    if (card.term === "refer") expected.push("referred");
    assert.ok(expected.includes(prompt.answer), card.term);
    assert.ok(card.exampleEn.toLowerCase().split(/[^a-z]+/).includes(prompt.answer));
    assert.ok(!prompt.masked.toLowerCase().split(/[^a-z]+/).includes(prompt.answer));
    assert.equal(recallRating(prompt.answer, prompt.answer), 4);
  }
  assert.equal(recallPrompt({term:"book"}), null);
  assert.equal(recallPrompt({term:"book",exampleEn:"A notebook."}), null);
  assert.equal(recallPrompt({term:"pay",exampleEn:"Pay what we paid."}), null);
  assert.equal(recallPrompt({term:"buy",exampleEn:"We bought tools."}).answer, "bought");
  assert.equal(recallPrompt({term:"pay",exampleEn:"Pay as you pay."}).masked, "_____ as you _____.");
  const item = added.find(w => w.term === "publish");
  const { answer } = recallPrompt(item);
  assert.equal(answer, "publishes");
  const html = renderToStaticMarkup(createElement(RecallCard, { item }));
  assert.doesNotMatch(html, /publish|發音/i);
  for (const attr of ["autocomplete","autocapitalize","autocorrect"]) assert.match(html, new RegExp(attr + '="off"', "i"));
  const now = Date.now();
  for (const [input, rating] of [[" PUBLISHES ",4],["publish",1],["",1]]) {
    assert.equal(recallRating(input, answer), rating);
    const next = reviewCard(initialProgress(now), item.id, recallRating(input, answer), now);
    assert.equal(next.items[item.id].srs.reviews, 1);
    assert.equal(next.items[item.id].srs.due, now + (rating === 4 ? 86400000 : 0));
    assert.equal(getDeck(next, item.tier, now).some(c => c.id === item.id), rating === 1);
  }
  console.log(added.length, "new examples,", WORDS.filter(w => w.exampleEn).length, "vocabulary examples total");
} finally {
  await server.close();
}
