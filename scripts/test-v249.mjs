// V2.49: 單字亂鬥 gets trickier while the player is on a roll. Checks that the
// look-alike options are fair, that they come and go with the right answers,
// that beginners are spared, and that a miss names the word it was mixed up with.
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress } = await load("engine/storage.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { default: traps } = await load("data/brawlTraps.json");
  const b = await load("engine/brawl.ts");
  const word = term => b.BRAWL_BY_ID.get(`v:${term}`);
  let seed = 5;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const start = rating => {
    const p = initialProgress(Date.now());
    return b.newRound({ ...p, abilities: { ...p.abilities, vocab: { ...p.abilities.vocab, rating } } }, random);
  };
  const looks = q => q.options.filter(zh => b.trapOptions(q.word).includes(zh) && !b.nearOptions(q.word).includes(zh)).length;
  // Plays `count` questions and returns each one with the heat it was asked at.
  const play = (rating, count, right = () => true) => {
    let round = start(rating);
    return Array.from({ length: count }, (_, i) => {
      const { q, heat } = round, ok = right(i);
      const step = b.answerBrawl(round, ok ? q.word.zh : q.options.find(zh => zh !== q.word.zh), random);
      round = step.round;
      return { ...q, heat, ok, verdict: step.verdict };
    });
  };

  await check("look-alikes belong to a brawl word, fit a button and never repeat an option", () => {
    assert.ok(Object.keys(traps).length > 1000);
    for (const [term, list] of Object.entries(traps)) {
      const own = word(term);
      assert.ok(own, `${term} is not in the brawl`);
      const zh = Object.values(list);
      assert.ok(zh.length >= 1 && zh.length <= 3 && new Set(zh).size === zh.length, term);
      for (const [other, gloss] of Object.entries(list)) {
        assert.ok(other !== term && gloss !== own.zh && gloss.length <= 7 && !/[（(]/.test(gloss), `${term} ← ${other} ${gloss}`);
        const bank = ITEM_BY_ID.get(`v:${other}`);
        // An adjective ends in 的 and everything else does not, or it would stand out.
        if (ITEM_BY_ID.get(own.id).pos === "adj.") assert.ok(gloss.endsWith("的"), `${term} ← ${gloss}`);
        if (bank && ITEM_BY_ID.get(own.id).pos !== "adj.") assert.ok(!gloss.endsWith("的"), `${term} ← ${gloss}`);
      }
    }
  });
  await check("pairs that would both be right stay out", () => {
    for (const [term, other] of [["extend", "expand"], ["restraint", "constraint"], ["courier", "carrier"], ["institute", "institution"], ["specific", "special"], ["hardly", "rarely"], ["remain", "retain"], ["signal", "sign"]])
      assert.ok(!(other in (traps[term] ?? {})), `${term} / ${other}`);
  });
  await check("five right answers raise the stage, a miss lowers it by one", () => {
    assert.deepEqual([0, 4, 5, 9, 10, 14].map(b.stageOf), [0, 0, 1, 1, 2, 2]);
    let heat = 0;
    for (let i = 0; i < 40; i++) heat = b.warmer(heat, true);
    assert.equal(b.stageOf(heat), 2);
    heat = b.warmer(heat, false); assert.equal(heat, 5);
    heat = b.warmer(heat, false); assert.equal(heat, 0);
    assert.equal(b.warmer(heat, false), 0);
    const log = play(1300, 14, i => i !== 12);
    assert.deepEqual(log.map(q => q.stage), [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 1]);
  });
  await check("look-alikes wait for the last stage: two at most, one for a beginner", () => {
    const most = { 400: 0, 1300: 0, 2000: 0 };
    for (const rating of [400, 1300, 2000]) for (let i = 0; i < 12; i++) for (const q of play(rating, 40, () => random() < .93)) {
      assert.equal(q.options.length, 4);
      if (q.stage < 2) assert.equal(b.optionPlan(rating, 20, q.stage).traps, 0);
      else {
        // A gloss can be both a look-alike and from the same field.
        const wanted = Math.min(b.optionPlan(rating, 20, 2).traps, b.trapOptions(q.word).length);
        assert.ok(q.options.filter(zh => b.trapOptions(q.word).includes(zh)).length >= wanted, q.word.term);
        most[rating] = Math.max(most[rating], looks(q));
      }
    }
    assert.deepEqual(most, { 400: 1, 1300: 2, 2000: 2 });
  });
  await check("a beginner opens as gently as before", () => {
    for (const q of play(400, 5)) {
      assert.equal(q.options.filter(zh => b.nearOptions(q.word).includes(zh)).length, 1);
      assert.ok(q.word.rating < 400);
    }
  });
  await check("the last stage pays half as much again", () => {
    const log = play(1300, 12);
    assert.equal(log[8].verdict.points, 10);
    assert.equal(log[11].verdict.points, 20 * b.TOP_STAGE_BONUS);
    assert.ok(log.every(q => Number.isInteger(q.verdict.points)));
  });
  await check("a miss names the word it was mixed up with", () => {
    assert.equal(b.optionTerm(word("receipt"), "食譜"), "recipe");
    assert.equal(b.optionTerm(word("receipt"), "合約"), "contract");
    for (const rating of [400, 1300, 2000]) for (const q of play(rating, 60, () => random() < .7)) {
      if (q.ok) assert.equal(q.verdict.mixed, undefined);
      else assert.ok(q.verdict.mixed && q.verdict.mixed !== q.word.term, q.word.term);
    }
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.49: the word brawl gets trickier, and stays fair");
