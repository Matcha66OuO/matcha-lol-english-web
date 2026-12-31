// V2.18: starter questions, the beginner village, and medium readings.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const data = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const engine = await load("engine/adaptiveEngine.ts");
  const { enqueue, enterVillage, itemMmr, longReadingMs, makeQuestion, openPlacement, rankedDeadline, scoreRanked, settleDuel, startRankedClock, seedAbilities, SELF_LEVELS } = engine;
  const village = await load("engine/village.ts");
  const { ITEM_BY_ID, PHRASE_ITEMS, WORDS, isStarter } = await load("data/wordBank.ts");
  const { glossOf, wordsIn } = await load("data/gloss.ts");
  const { duelScores } = await load("engine/duel.ts");
  const { rankFromMmr } = await load("engine/rankSystem.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { LessonPanel, HintBar } = await load("components/Beginner.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const NOW = new Date(2027, 0, 11, 10).getTime();
  const starter = data("toeicStarter"), mid = data("toeicMid"), bridge = data("toeicBridge"), more = data("toeicMore");
  // Texts only the reading mode serves (V2.50): rated in groups of their own.
  const reads = new Set(data("toeicReads").map(row => row.id));
  const added = new Set([...starter.words.map(([term]) => `v:${term}`), ...mid.map(row => row.id),
    ...["phrases", "grammar", "wordSkill", "paraphrase", "part2", "passages"].flatMap(kind => [...starter[kind], ...bridge[kind], ...more[kind]].map(row => row.id))]);
  const newcomer = () => enterVillage({ ...initialProgress(NOW), onboarded: true }, NOW);
  // Any level, with a finished placement and an empty match.
  const at = (mmr, extra = {}) => ({ ...newcomer(), mmr, abilities: seedAbilities(mmr), matchRun: { answers: [], firstWinBonus: 0 }, round: null, ...extra });
  let clock = NOW;
  // The same draws every run. Unseeded, about one run in sixteen failed by chance:
  // the opponent also scored nothing, or an article came back because the harder
  // ones were still out of reach.
  // V2.31 changed the draws. This seed's medium sets repeated early, which chance
  // did for two of eight seeds before that change as well.
  let seed = 231;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  Date.now = () => clock;
  const answer = (p, correct, ms = 5000) => {
    const { question } = p.round;
    p = startRankedClock({ ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson ? { lessonDone: true } : {}) } }, clock);
    const option = correct ? question.options.indexOf(question.answer) : question.options.findIndex(value => value !== question.answer);
    return scoreRanked(p, option, clock += ms);
  };
  function match(p, correct) {
    p = enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    const start = p, asked = [];
    for (let i = 0; i < 7; i++) {
      if (i) p = enqueue(p);
      asked.push(p.round.question);
      p = answer(p, correct(i));
    }
    const score = duelScores(p);
    return { start, asked, score, end: settleDuel(p) };
  }

  await check("only tier 5 and 6 texts changed their difficulty", () => {
    // Exam-length sets used to be ranked among the short texts of their tier.
    const rows = [...ITEM_BY_ID.values()].filter(item => !added.has(item.id) && !reads.has(item.id) && !(item.passage && item.tier >= 5))
      .map(item => `${item.id}=${itemMmr(item)}`).sort();
    // Recorded from V2.17. A later version that re-rates on purpose updates it.
    // V2.21 replaced options that gave the answer away in nine questions. Options
    // count towards difficulty, so those moved and their neighbours shifted by a few points.
    assert.equal(rows.length, 8219);
    assert.equal(createHash("sha256").update(rows.join("\n")).digest("hex"), "278c6f20647fd51c6e74d70ec85c490719e711fb04be60dd0faa1dfd1c422e3d");
    const long = data("toeicLong").map(row => ITEM_BY_ID.get(row.id));
    for (const item of long) {
      const [min, max] = item.tier === 5 ? [1760, 2020] : [2060, 2400];
      assert.ok(itemMmr(item) >= min && itemMmr(item) <= max, `${item.id} ${itemMmr(item)}`);
    }
  });

  await check("starters sit below 450, medium texts between platinum and diamond", () => {
    const starters = [...ITEM_BY_ID.values()].filter(item => isStarter(item) && !reads.has(item.id));
    assert.equal(starters.length, added.size - mid.length - Object.values(bridge).flat().length - Object.values(more).flat().filter(row => row.rank !== "iron").length);
    for (const item of starters) assert.ok(itemMmr(item) >= 150 && itemMmr(item) < 450, `${item.id} ${itemMmr(item)}`);
    for (const row of mid) assert.ok(itemMmr(ITEM_BY_ID.get(row.id)) >= 1400 && itemMmr(ITEM_BY_ID.get(row.id)) <= 1980, row.id);
    const mean = kind => { const list = PHRASE_ITEMS.filter(item => item.phrase === kind).map(itemMmr); return list.reduce((a, b) => a + b) / list.length; };
    assert.ok(mean("phrase") < mean("sentence"));
  });

  await check("every word a beginner can tap has Chinese", () => {
    const easy = kind => more[kind].filter(row => row.rank === "iron" || row.rank === "bronze");
    const lines = [...starter.words.map(row => row[8]), ...[...starter.phrases, ...easy("phrases")].map(row => row.term),
      ...["grammar", "wordSkill", "paraphrase", "part2", "passages"].flatMap(kind => [...starter[kind], ...easy(kind)].flatMap(row => [row.passage ?? "", row.question ?? "", row.prompt ?? "", row.answer, ...row.distractors]))];
    // Names, clock times and the deliberately wrong forms explain themselves.
    const missing = new Set(lines.flatMap(wordsIn).filter(word => !glossOf(word)));
    assert.deepEqual([...missing], []);
  });

  await check("a starter word never offers a harder word's answer, and the reverse", () => {
    for (const word of starter.words) for (const mode of ["enZh", "zhEn"]) {
      const { options, answer: right } = makeQuestion(ITEM_BY_ID.get(`v:${word[0]}`), mode);
      assert.equal(new Set(options).size, 4, word[0]);
      assert.ok(options.includes(right));
    }
    const starterZh = new Set(starter.words.map(row => row[3])), bankZh = new Set(data("toeicVocab").map(row => row[3]));
    for (const item of WORDS.filter(word => word.cefr === "A2").slice(0, 200))
      for (const option of makeQuestion(item, "enZh").options) assert.ok(!starterZh.has(option) || bankZh.has(option), `${item.id} ${option}`);
  });

  await check("someone who picks 幾乎不會 starts in iron without a placement test", () => {
    assert.equal(SELF_LEVELS.filter(level => level.village).length, 1);
    const p = newcomer();
    assert.equal(p.rank.step, 0);
    assert.equal(p.placements.length, 1);
    assert.equal(p.active, null);
    assert.ok(p.matchRun.village && p.matchRun.lesson.length === village.LESSON_SIZE);
    assert.equal(p.matchRun.opponentId, "sprout");
    assert.ok(p.coins > 0);
    // Doing it again pays nothing more.
    assert.equal(enterVillage(p, NOW + 1).coins, p.coins);
    const saved = reload(p);
    assert.deepEqual(saved.matchRun.lesson, p.matchRun.lesson);
    assert.equal(saved.placements.length, 1);
    assert.equal(saved.placements[0].answers.length, 0);
    assert.equal(mergeSaves(p, p).placements.length, 1);
  });

  await check("three words are taught, then all three are asked in the same match", () => {
    for (let run = 0; run < 25; run++) {
      const { start, asked } = match(newcomer(), i => i % 3 !== 0);
      assert.ok(start.matchRun.lesson.every(id => asked.some(question => question.id === id)));
      assert.ok(start.matchRun.lesson.every(id => ITEM_BY_ID.get(id).exampleEn && ITEM_BY_ID.get(id).exampleZh));
      assert.ok(asked.some(question => ITEM_BY_ID.get(question.id).phrase === "phrase"));
      assert.equal(ITEM_BY_ID.get(asked.at(-1).id).phrase, "sentence");
      assert.equal(new Set(asked.map(question => question.id)).size, 7);
      // At the very bottom everything reads English and picks Chinese.
      assert.ok(asked.slice(0, 5).every(question => question.mode === "enZh"));
    }
  });

  await check("the clock waits while the words are being taught", () => {
    const p = { ...newcomer(), tab: "ranked" };
    assert.ok(village.lessonPending(p.matchRun));
    assert.equal(startRankedClock(p, NOW).round.startedAt, null);
    const ready = startRankedClock({ ...p, matchRun: { ...p.matchRun, lessonDone: true } }, NOW);
    assert.equal(ready.round.startedAt, NOW);
    assert.equal(rankedDeadline(p), null);
    const html = text(renderToStaticMarkup(createElement(LessonPanel, { progress: p, onDone() {} })));
    for (const id of p.matchRun.lesson) assert.ok(html.includes(ITEM_BY_ID.get(id).term) && html.includes(ITEM_BY_ID.get(id).zh));
  });

  await check("a missed word is taught again in the next match", () => {
    for (let run = 0; run < 10; run++) {
      const first = match(newcomer(), i => i !== 0);
      const missed = first.asked[0].id;
      const next = enqueue({ ...first.end, matchRun: { answers: [], firstWinBonus: 0 } });
      assert.ok(next.matchRun.lesson.includes(missed));
    }
  });

  await check("losing in the village costs no rank points, winning still pays", () => {
    const lp = p => p.rank.step * 100 + p.rank.lp;
    const lost = match(at(430, { rank: { ...newcomer().rank, step: 1, lp: 60 } }), () => false);
    assert.ok(lost.score.player < lost.score.ai);
    assert.equal(lp(lost.end), lp(lost.start));
    const won = match(newcomer(), () => true);
    assert.ok(lp(won.end) > lp(won.start));
  });

  await check("steady answers leave the village, and the next match is the normal mix", () => {
    const history = correct => Array.from({ length: 10 }, (_, i) => ({ ...match.sample, correct: i < correct }));
    match.sample = match(newcomer(), () => true).end.history[0];
    assert.equal(village.villageLevel(at(500, { history: history(10) })), true);
    assert.equal(village.villageLevel(at(600, { history: history(7) })), true);
    assert.equal(village.villageLevel(at(600, { history: history(8) })), false);
    assert.equal(village.villageLevel(at(700, { history: history(2) })), false);
    const normal = enqueue(at(900));
    assert.ok(!normal.matchRun.village && !normal.matchRun.lesson);
    assert.notEqual(normal.matchRun.opponentId, "sprout");
    // Never for someone still taking the placement, in a mock, or on a chosen topic.
    assert.equal(village.villageLevel(openPlacement(initialProgress(NOW), 560, NOW)), false);
    assert.equal(village.entersVillage(at(420, { mockMode: true }), at(420).queue), false);
    assert.equal(village.entersVillage(at(420), { ...at(420).queue, mode: "grammar" }), false);
    // A level change in the middle keeps the rules of the match.
    const started = answer(newcomer(), true);
    assert.ok(enqueue({ ...started, mmr: 900 }).matchRun.village);
  });

  await check("normal players do not get starter questions", () => {
    // Since V2.31 the rank decides what a match asks.
    const rank = rankFromMmr(1100);
    let p = at(1100, { rank });
    for (let i = 0; i < 12; i++) {
      const played = match(p, n => n % 4 !== 1);
      for (const question of played.asked) assert.ok(!isStarter(ITEM_BY_ID.get(question.id)), question.id);
      p = { ...played.end, mmr: 1100, rank, abilities: seedAbilities(1100) };
    }
  });

  await check("a hint removes two wrong answers, is remembered, and moves the estimate less", () => {
    const options = ["a", "b", "c", "d"];
    for (const id of ["v:x", "g3001", "ph_010"]) {
      const gone = village.hintRemoves(id, options, "b");
      assert.equal(gone.length, 2);
      assert.ok(!gone.includes("b"));
      assert.deepEqual(gone, village.hintRemoves(id, options, "b"));
    }
    assert.deepEqual(village.hintRemoves("p2_3001", ["a", "b", "c"], "a"), []);
    const word = WORDS.find(isStarter);
    assert.ok(village.hintsAllowed(newcomer(), word));
    assert.ok(!village.hintsAllowed({ ...newcomer(), timedMode: true }, word));
    assert.ok(!village.hintsAllowed(at(1500), WORDS.find(item => item.tier === 4)));
    assert.match(text(renderToStaticMarkup(createElement(HintBar, { used: false, onHint() {} }))), /不扣分/);
    // The same question, answered with and without help.
    let p = answer(newcomer(), true);
    do p = enqueue(p); while (p.matchRun.lesson.includes(p.round.question.id));
    const plain = answer(p, true), helped = answer({ ...p, round: { ...p.round, hinted: true } }, true);
    assert.ok(helped.mmr >= p.mmr && plain.mmr > helped.mmr, `${p.mmr} ${helped.mmr} ${plain.mmr}`);
    assert.equal(reload({ ...p, round: { ...p.round, hinted: true } }).round.hinted, true);
  });

  await check("damaged village fields are dropped and older saves still load", () => {
    const p = newcomer();
    const broken = reload({ ...p, matchRun: { ...p.matchRun, lesson: ["v:nope", 3], lessonDone: "yes" }, round: { ...p.round, hinted: 1 } });
    assert.ok(!broken.matchRun.lesson && !broken.matchRun.lessonDone && !broken.round.hinted);
    assert.equal(broken.mmr, p.mmr);
    const old = at(700, { coins: 1234 });
    const { village: _, lesson: __, ...run } = old.matchRun;
    const loaded = reload({ ...old, matchRun: run });
    assert.equal(loaded.coins, 1234);
    assert.equal(loaded.mmr, 700);
    assert.deepEqual(loaded.rank, old.rank);
  });

  await check("medium readings start at platinum reading, come as whole sets and keep their distance", () => {
    const served = (mmr, matches) => {
      // Since V2.27 only a match at master or above serves texts at all.
      const rank = { ...at(mmr).rank, step: 28, lp: 50, promo: null };
      let p = { ...at(mmr), rank };
      const seen = [];
      for (let i = 0; i < matches; i++) {
        const played = match(p, n => n % 4 !== 1);
        seen.push(...played.asked);
        p = { ...played.end, mmr, rank, abilities: seedAbilities(mmr) };
      }
      return seen.map(question => ITEM_BY_ID.get(question.id).passage);
    };
    assert.ok(!served(1300, 25).some(passage => passage?.medium));
    const seen = served(1650, 60);
    const starts = seen.flatMap((passage, i) => passage?.medium && passage.questionIndex === 1 ? [i] : []);
    assert.ok(starts.length >= 6, `only ${starts.length} medium sets in 60 matches`);
    for (const [i, start] of starts.entries()) {
      const { questionCount, groupId } = seen[start];
      for (let n = 0; n < questionCount && start + n < seen.length; n++) assert.equal(seen[start + n].groupId, groupId);
      if (i) assert.ok(start - starts[i - 1] >= 10, `sets ${start - starts[i - 1]} questions apart`);
    }
    // Eleven sets fit before any text repeats.
    assert.equal(new Set(starts.slice(0, 11).map(start => seen[start].groupId)).size, Math.min(11, starts.length));
    assert.ok(longReadingMs(ITEM_BY_ID.get(mid[0].id)) > 0);
  });
} finally {
  await server.close();
}
if (failures.length) {
  console.error(`\n${failures.length} checks failed: ${failures.join(", ")}`);
  process.exitCode = 1;
} else console.log("V2.18 checks passed");
