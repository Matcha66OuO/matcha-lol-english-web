// V2.24: the answer screen comes in two steps. First only what the player
// picked and what was right, each with its meaning; 看詳解 then opens every
// option and the reasons, and is there for a right answer too.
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
  const { optionGloss } = await load("engine/study.ts");
  const { makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const noop = () => {};
  const escaped = text => renderToStaticMarkup(text);
  const card = (question, picked, extra) => renderToStaticMarkup(createElement(QuestionCard,
    { question, picked, accent: "US", marked: false, onAccent: noop, onStar: noop, onPick: noop, onNext: noop, ...extra }));
  const spread = (items, size = 40) => items.filter((_, index) => index % Math.ceil(items.length / size) === 0);
  // [what shows at once, what waits behind 看詳解]
  const steps = html => {
    const panel = html.slice(html.indexOf('class="feedback-panel'));
    const start = panel.indexOf('<details class="explain"'), end = panel.lastIndexOf("</details>");
    return start < 0 ? [panel, ""] : [panel.slice(0, start) + panel.slice(end), panel.slice(start, end)];
  };
  const lastOfSet = item => (item.passage.questionIndex ?? 1) === (item.passage.questionCount ?? 1);
  const banks = [["grammar", B.GRAMMAR_ITEMS], ["paraphrase", B.PARAPHRASE_ITEMS], ["wordSkill", B.WORD_SKILL_ITEMS], ["part2", B.PART2_ITEMS],
    ["part34", B.LISTENING34_ITEMS.filter(lastOfSet)], ["reading7", B.READING7_ITEMS.filter(lastOfSet)], ["enZh", B.WORDS], ["zhEn", B.WORDS]];

  await check("every option of every question has a meaning", () => {
    for (const [mode, items] of banks) for (const item of mode.includes("Zh") || mode.includes("zh") ? spread(items, 800) : items) {
      const { options } = makeQuestion(item, mode);
      const meanings = options.map(option => optionGloss(item, mode, option));
      assert.ok(meanings.every(Boolean), `${mode} ${item.id}: ${options[meanings.findIndex(zh => !zh)]}`);
    }
  });

  await check("first the pick and the answer, then all options behind 看詳解", () => {
    for (const [mode, items] of banks) for (const item of spread(items)) {
      const question = makeQuestion(item, mode);
      const gloss = option => escaped(optionGloss(item, mode, option));
      const right = question.options.indexOf(question.answer), wrong = (right + 1) % question.options.length;
      assert.doesNotMatch(card(question, null), /answer-key|option-list|看詳解/, `${mode} ${item.id}: shown before the answer`);
      for (const picked of [right, wrong, -1]) {
        const [shown, folded] = steps(card(question, picked));
        const where = `${mode} ${item.id} picked ${picked}`;
        const rows = [...shown.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/gs)].slice(picked === wrong ? -2 : -1);
        assert.deepEqual(rows.map(row => row[1]), picked === wrong ? ["你選的", "正解"] : ["正解"], where);
        if (picked === wrong) assert.ok(rows[0][2].includes(escaped(question.options[wrong])) && rows[0][2].includes(gloss(question.options[wrong])), where);
        assert.ok(rows.at(-1)[2].includes(escaped(question.answer)) && rows.at(-1)[2].includes(gloss(question.answer)), where);
        assert.doesNotMatch(shown, /option-list|usage-tip/, where);
        assert.match(folded, /看詳解/, where);
        const list = folded.match(/<ul class="option-list">.*?<\/ul>/gs).at(-1);
        for (const option of question.options) assert.ok(list.includes(`${escaped(option)}</strong>`) && list.includes(gloss(option)), `${where}: ${option}`);
        if (item.tip) assert.match(folded, /usage-tip/, where);
      }
    }
  });

  await check("exam listening and unfinished sets give no meanings away", () => {
    for (const [mode, items] of [["part2", B.PART2_ITEMS], ["part34", B.LISTENING34_ITEMS.filter(lastOfSet)]]) for (const item of spread(items, 10))
      for (const state of [{ examMode: true, deferStudy: true }, { mockMode: true, deferStudy: true }]) {
        const question = makeQuestion(item, mode), html = card(question, 0, state);
        assert.doesNotMatch(html, /option-list/, item.id);
        // A name such as "Lake Airways" has no Chinese, so its meaning is the option itself.
        for (const option of question.options.filter(option => optionGloss(item, mode, option) !== option)) assert.ok(!html.includes(`${escaped(optionGloss(item, mode, option))}</span>`), `${item.id}: ${option}`);
      }
    for (const item of spread(B.PASSAGE_ITEMS.filter(item => !lastOfSet(item)), 30))
      assert.doesNotMatch(card(makeQuestion(item, item.passage.kind === "listening" ? "part34" : "reading7"), 0), /answer-key|option-list|看詳解/, item.id);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("Two-step answers passed.");
