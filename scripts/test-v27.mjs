import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = file => server.ssrLoadModule("/src/" + file);
  const { expressionCard, predictedScore } = await load("engine/study.ts");
  const { seedAbilities, makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { PART2_ITEMS, WORD_SKILL_ITEMS } = await load("data/wordBank.ts");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const { JourneyActions } = await load("components/journeyActions.ts");
  for (const [theta, total] of [[100,100],[400,250],[600,450],[1200,700],[1700,800],[2100,900],[2500,970],[2800,990]]) {
    const result = predictedScore(seedAbilities(theta));
    assert.equal(result.total, total);
    assert.equal(result.reading + result.listening, total);
    assert.equal(result.listening % 5 + result.reading % 5, 0);
  }
  assert.deepEqual(predictedScore({...seedAbilities(600), listening:seedAbilities(2800).listening}),
    {listening:495, reading:225, total:720});
  const question = makeQuestion(PART2_ITEMS[0], "part2");
  const view = (props, cards=[]) => renderToStaticMarkup(h(JourneyActions.Provider, {value:{cards}},
    h(QuestionCard, {question, picked:0, accent:"US", marked:false, ...props})));
  for (const state of [{picked:null},{examMode:true,deferStudy:true},{mockMode:true,deferStudy:true}]) {
    assert.doesNotMatch(view(state), /加入單字卡|答後逐句逐字稿/);
  }
  assert.match(view({}), /答後逐句逐字稿/);
  assert.match(view({}), /＋ 加入單字卡/);
  assert.match(view({},[expressionCard(PART2_ITEMS[0])]), /已加入單字卡/);
  const item = WORD_SKILL_ITEMS[0];
  const q = makeQuestion(item, "wordSkill");
  const picked = q.options.findIndex(o=>o!==q.answer);
  Object.assign(item.wordSkill,{optionNotes:{[q.options[picked]]:"專屬解析"},completed:"A complete example.",gloss:"sample"});
  const html = view({question:q,picked});
  for (const text of ["專屬解析","A complete example.","[=sample]"]) assert.ok(html.includes(text));
  assert.match(html, /class="feedback-gloss"[^>]*>\[=sample\]<\/span>/);
  // V2.24: each option's own note sits with the four options inside 看詳解.
  assert.match(html, /class="explain".*class="option-list".*專屬解析.*save-expression.*<\/details>.*next-action/s);
  assert.match(html, /你選的<\/dt>/);
  assert.doesNotMatch(view({question:q,picked:q.options.indexOf(q.answer)}), /你選的<\/dt>/);
  assert.equal(expressionCard(item).example, "A complete example.");
  console.log("Prediction, formal reveal, transcript, flashcards and contextual feedback passed.");
} finally {
  await server.close();
}
