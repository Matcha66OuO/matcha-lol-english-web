// V2.51: 各科程度. Words, grammar, listening and reading each get a colour of the
// TOEIC certificate. It is only shown: rank, questions and scores stay the same.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  const e = await load("engine/adaptiveEngine.ts"), L = await load("engine/skillLevel.ts"), V = await load("engine/skillView.ts");
  const R = await load("engine/reading.ts"), B = await load("engine/brawl.ts");
  const { WORDS, GRAMMAR_ITEMS, PARAPHRASE_ITEMS } = await load("data/wordBank.ts");
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { rankFromMmr } = await load("engine/rankSystem.ts");
  const { scoreOfRating, predictedScore } = await load("engine/predictedScore.ts");
  const { earningsBetween } = await load("engine/profile.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const DAY = 86400000, NOW = new Date(2027, 0, 4, 10).getTime();
  let seed = 5, clock = NOW;
  Date.now = () => clock;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const reload = p => parseProgress(JSON.stringify(p), false);
  const at = (rating, extra = {}) => ({ ...initialProgress(), mmr: rating, abilities: e.seedAbilities(rating), rank: rankFromMmr(rating), ...extra });
  const near = (items, mmr) => [...items].sort((a, b) => Math.abs(e.itemMmr(a) - mmr) - Math.abs(e.itemMmr(b) - mmr));
  const answer = (p, item, mode, right) => {
    const q = e.makeQuestion(item, mode);
    return e.scorePractice(p, q, right, clock += 60_000);
  };
  const play = (p, items, mode, right) => items.reduce((old, item, i) => answer(old, item, mode, right(i)), p);
  const words = near(WORDS, 1000), grammar = near(GRAMMAR_ITEMS, 1000);
  const held = (rating, band, extra) => ({ rating, spread: 60, answers: 80, band, top: band, ...extra });
  const levels = (vocab, extra = {}) => ({ vocab, grammar: held(1000, 2), listening: held(1000, 2), ...extra });
  const colour = (p, key) => V.skillView(p, key, clock).level.zh;

  await check("the colours are those of the certificate, on both scales", () => {
    assert.deepEqual(L.LEVELS.map(({ from }) => from), [10, 220, 470, 730, 860]);
    // A rating at the start of a colour is a score at the start of it, give or take one step of the certificate.
    for (const level of L.LEVELS.slice(1)) assert.ok(Math.abs(scoreOfRating(level.mmr) - level.from) <= 5, `${level.zh}: ${scoreOfRating(level.mmr)}`);
  });

  await check("a colour shows after fifteen answers, and not one before", () => {
    let p = play(at(1000), words.slice(0, 14), "enZh", i => i % 4 !== 0);
    assert.equal(V.skillView(p, "vocab").needed, 1);
    p = answer(p, words[14], "enZh", true);
    assert.equal(V.skillView(p, "vocab").needed, 0);
    assert.equal(V.skillView(p, "grammar").needed, 15);
  });

  await check("only the skill that was asked about moves; the same meaning in other words is a word", () => {
    const before = at(1000, { levels: levels(held(1000, 2)) });
    const g = answer(before, grammar[0], "grammar", true);
    assert.ok(g.levels.grammar.rating > 1000);
    assert.deepEqual([g.levels.vocab, g.levels.listening], [before.levels.vocab, before.levels.listening]);
    const same = answer(before, near(PARAPHRASE_ITEMS, 1000)[0], "paraphrase", true);
    assert.ok(same.levels.vocab.rating > 1000);
    assert.equal(same.levels.vocab.answers, 81);
    assert.ok(answer(before, words[0], "enZh", false).levels.vocab.rating < 1000);
  });

  await check("a question seen before counts for less", () => {
    const base = at(1000, { levels: levels(held(1000, 2)) });
    const first = answer(base, words[0], "enZh", true).levels.vocab.rating - 1000;
    const again = answer({ ...base, items: { [words[0].id]: { wins: 1, total: 1, run: 1 } } }, words[0], "enZh", true).levels.vocab.rating - 1000;
    assert.ok(first > 0 && again > 0 && again < first / 2, `${first} ${again}`);
  });

  await check("it is steadier than the number that picks the questions", () => {
    let p = at(1000, { levels: levels(held(1000, 2)) }), quick = 0, slow = 0;
    for (const [i, word] of words.slice(0, 40).entries()) {
      const next = answer(p, word, "enZh", i % 4 !== 0);
      quick += Math.abs(next.abilities.vocab.rating - p.abilities.vocab.rating);
      slow += Math.abs(next.levels.vocab.rating - p.levels.vocab.rating);
      p = next;
    }
    assert.ok(slow < quick / 3, `${slow} ${quick}`);
  });

  await check("on a line the colour stays until the estimate is clearly past it", () => {
    assert.equal(L.settle(2, 1350, "mmr"), 2);
    assert.equal(L.settle(2, 1389, "mmr"), 2);
    assert.equal(L.settle(2, 1390, "mmr"), 3);
    assert.equal(L.settle(3, 1311, "mmr"), 3);
    assert.equal(L.settle(3, 1309, "mmr"), 2);
    assert.equal(L.settle(0, 2500, "mmr"), 4);
    assert.equal(L.settle(4, 100, "mmr"), 0);
    // Reading moves in steps of 50: 750 does not turn blue, 800 does, and 750 keeps it.
    assert.deepEqual([L.settle(2, 750, "from"), L.settle(2, 800, "from"), L.settle(3, 750, "from"), L.settle(3, 650, "from")], [2, 3, 3, 2]);
  });

  await check("only a new best colour is news: not a drop, nor getting back up", () => {
    const p = at(1000, { levels: levels(held(1389.9, 2)) });
    const hard = near(WORDS, 1390)[0];
    const up = answer(p, hard, "enZh", true);
    assert.equal(colour(up, "vocab"), "藍色");
    assert.deepEqual(earningsBetween(p, up).levels, ["vocab"]);
    assert.ok(V.skillView(up, "vocab", clock).fresh);
    assert.ok(!V.skillView(up, "vocab", clock + DAY).fresh);
    const low = { ...up, levels: { ...up.levels, vocab: { ...up.levels.vocab, rating: 1310.1 } } };
    const down = answer(low, hard, "enZh", false);
    assert.equal(colour(down, "vocab"), "綠色");
    assert.equal(earningsBetween(low, down).levels, undefined);
    const back = { ...down, levels: { ...down.levels, vocab: { ...down.levels.vocab, rating: 1389.9 } } };
    const again = answer(back, hard, "enZh", true);
    assert.equal(colour(again, "vocab"), "藍色");
    assert.equal(earningsBetween(back, again).levels, undefined);
  });

  await check("a save from before V2.51 keeps all it had and starts from what it knows", () => {
    let old = play(at(1500), words.slice(0, 20), "enZh", i => i % 4 !== 0);
    delete old.levels;
    const loaded = reload(old);
    assert.equal(loaded.levels, undefined);
    for (const key of ["mmr", "rank", "coins", "items", "abilities", "mistakes"]) assert.deepEqual(loaded[key], reload({ ...old, levels: levels(held(1000, 2)) })[key], key);
    assert.equal(V.skillView(loaded, "vocab").needed, 0);
    assert.equal(V.skillView(loaded, "grammar").needed, 15);
    const { rating } = loaded.abilities.vocab;
    assert.equal(V.skillView(loaded, "vocab").band, L.LEVELS.findLastIndex(({ mmr }) => rating >= mmr));
    // What it shows on the first day is not an achievement of that day.
    const next = answer(loaded, words[30], "enZh", false);
    assert.equal(earningsBetween(loaded, next).levels, undefined);
    assert.equal(next.levels.vocab.answers, 21);
  });

  await check("a save round trip keeps it, and what cannot be read is dropped alone", () => {
    const good = levels(held(1500, 3, { at: NOW }), { reading: { rating: 600, spread: 0, answers: 7, band: 2, top: 2 } });
    assert.deepEqual(reload(at(1000, { levels: good })).levels, good);
    for (const bad of [{ rating: "x" }, { band: 9 }, { band: 1.5 }, { top: 7 }, { answers: -1 }, { spread: 0 }, { spread: null }, { rating: 1e9 }]) {
      const found = reload(at(1000, { levels: { ...good, vocab: { ...good.vocab, ...bad } } })).levels;
      assert.equal(found.vocab, undefined, JSON.stringify(bad));
      assert.deepEqual(found.grammar, good.grammar);
    }
    for (const bad of ["x", [], 5, null, {}]) {
      const p = reload(at(1000, { levels: bad }));
      assert.equal(p.levels, undefined);
      assert.equal(V.skillView(answer(p, words[0], "enZh", true), "vocab").needed, 14);
    }
  });

  await check("two devices: each skill comes from the one that practised it more", () => {
    const a = at(1000, { levels: levels(held(1500, 3, { answers: 90 })) });
    const b = at(1000, { levels: levels(held(1100, 2, { answers: 120, top: 2 }), { grammar: held(700, 2, { answers: 20 }) }) });
    for (const merged of [mergeSaves(a, b), mergeSaves(b, a)]) {
      assert.equal(merged.levels.vocab.rating, 1100);
      assert.equal(merged.levels.vocab.top, 3);
      assert.equal(merged.levels.grammar.answers, 80);
    }
    assert.equal(mergeSaves(at(1000), at(1000)).levels, undefined);
  });

  await check("it changes nothing else: same question, rank, abilities and score with or without it", () => {
    const run = seedLevels => {
      seed = 99; clock = NOW;
      const start = at(1000, { levels: seedLevels });
      const p = e.enqueue(play(start, words.slice(0, 12), "enZh", i => i % 3 !== 0));
      const { levels: _, ...rest } = p;
      assert.ok(rest.round.question);
      return { rest, score: predictedScore(p.abilities) };
    };
    const [low, high] = [run(levels(held(120, 0))), run(levels(held(2500, 4)))];
    assert.deepEqual(low, high);
  });

  await check("單字亂鬥 shows it but does not move it", () => {
    const p = at(1000, { levels: levels(held(1000, 2)) });
    let round = B.newRound(p);
    for (let i = 0; i < 12; i++) round = B.answerBrawl(round, i % 3 ? round.q.word.zh : round.q.options.find(zh => zh !== round.q.word.zh)).round;
    assert.deepEqual(B.settleBrawl(p, round, NOW).levels, p.levels);
  });

  await check("reading takes its colour from the reading mode, after three texts", () => {
    const texts = R.textsOn("medium").filter(text => text.items.length === 3).map(text => text.items);
    const read = (p, items) => {
      p = R.openText(p, items, clock += 60_000);
      for (const item of items) p = R.scoreReading(p, R.readingQuestion(item), true, clock);
      return R.finishText(p, p.reading.open.answers, clock);
    };
    let p = at(1000, { reading: { level: 650, run: 0, at: NOW } });
    const seen = [];
    for (const items of texts.slice(0, 5)) {
      const before = p;
      p = read(p, items);
      const { needed, level } = V.skillView(p, "reading", clock);
      seen.push([R.readingLevel(p), needed, level.zh, V.raised(before, p).includes("reading")]);
      assert.equal(p.levels.reading.rating, R.readingLevel(p));
    }
    assert.deepEqual(seen, [[650, 2, "綠色", false], [700, 1, "綠色", false], [750, 0, "藍色", true], [800, 0, "藍色", false], [850, 0, "藍色", false]]);
    // An answer to a reading question elsewhere leaves the colour to the reading mode.
    assert.deepEqual(e.scorePractice(p, R.readingQuestion(texts[7][0]), false, clock).levels, p.levels);
  });

  await check("the skill to practise first is the one clearly behind", () => {
    const p = at(1000, { levels: levels(held(1700, 3), { grammar: held(500, 1), listening: held(1200, 2) }) });
    assert.equal(V.weakest(p).key, "grammar");
    assert.equal(V.weakest(at(1000, { levels: levels(held(1000, 2)) })), undefined);
    assert.equal(V.weakest(at(1000)), undefined);
  });

  await check("it is on the stats page and in the modes, never on the main screen or in a ranked match", async () => {
    const { SkillLevels, SkillStrip, SkillUp } = await load("components/SkillLevel.tsx");
    const { Brawl } = await load("views/Brawl.tsx"), { Reading } = await load("views/Reading.tsx"), { BattleLobby } = await load("views/BattleLobby.tsx");
    const nothing = () => {};
    const p = at(1000, { onboarded: true, levels: levels(held(1500, 3)), placements: [{ date: NOW, mmr: 1000, rank: rankFromMmr(1000), answers: [], answered: 0 }] });
    const html = (type, props) => renderToStaticMarkup(createElement(type, { p, progress: p, at: NOW, ...props }));
    const stats = html(SkillLevels, { onPractise: nothing });
    assert.match(stats, /單字.*藍色.*730–855.*文法.*綠色.*聽力.*綠色.*閱讀.*再讀 3 篇就知道/s);
    assert.match(stats, /先練/);
    assert.match(html(SkillStrip, { skill: "vocab", slim: true }), /單字程度/);
    assert.match(html(SkillUp, { levels: ["vocab", "vocab"] }), /^(?!.*程度到.*程度到).*單字程度到藍色了/s);
    assert.equal(html(SkillUp, { levels: ["vocab"], p: { ...p, levels: levels(held(1000, 2, { top: 3 })) } }), "");
    // Not a rank: no cat names and no 牌位.
    for (const shown of [stats, html(SkillStrip, { skill: "vocab" })]) assert.doesNotMatch(shown, /貓|牌位|段位|喵力/);
    assert.match(html(Brawl, { onDone: nothing, onLeave: nothing, onFinish: nothing }), /單字程度/);
    assert.match(html(Reading, { onLeave: nothing }), /閱讀程度/);
    assert.doesNotMatch(html(BattleLobby, {}), /單字程度|文法程度|聽力程度|閱讀程度|各科程度|skill-/);
    for (const file of ["views/RankedView.tsx", "views/BattleLobby.tsx", "components/RewardRoad.tsx", "components/RankDisplay.tsx"])
      assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), /SkillLevel|skillView/, file);
  });
} finally {
  await server.close();
}
if (failures.length) {
  console.error(`\n${failures.length} checks failed: ${failures.join(", ")}`);
  process.exitCode = 1;
} else console.log("V2.51 checks passed");
