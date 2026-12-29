// V2.31: a ranked match asks for the rank on screen. Good vocabulary used to
// put legend and master words in front of an alley cat; now nothing above the
// player's rank is served, and whoever is stronger than the rank climbs.
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}.ts`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress } = await load("engine/storage");
  const e = await load("engine/adaptiveEngine");
  const { opponentFor } = await load("engine/duel");
  const { ITEM_BY_ID, WORDS } = await load("data/wordBank");
  const { predictedScore } = await load("engine/predictedScore");
  const { RANKS, rankView } = await load("engine/rankSystem");
  let clock = new Date(2027, 0, 11, 10).getTime(), seed = 231;
  Date.now = () => clock;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const placed = step => ({ step, lp: 13, zeroLosses: 0, promo: null });
  const player = (skills, step, extra = {}) => ({ ...initialProgress(clock), onboarded: true, played: 300, mmr: skills.mmr, rank: placed(step),
    abilities: Object.fromEntries(e.abilities.map(key => [key, e.seedAbilities(skills[key] ?? skills.mmr)[key]])),
    placements: [{ date: 1, mmr: skills.mmr, rank: placed(step), answers: [], answered: 0 }], ...extra });
  const indexOf = p => RANKS.indexOf(rankView(p.rank).info);
  const above = (question, p) => RANKS.indexOf(e.itemRank(ITEM_BY_ID.get(question.id))) - indexOf(p);
  // One whole match. `right` decides each answer; `seen` gets what was served.
  function match(p, right, seen) {
    p = e.enqueue({ ...p, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
    for (let i = 0; i < 7; i++) {
      if (i) p = e.enqueue(p);
      const { question } = p.round;
      seen(question, p);
      const ok = right(question, i);
      p = { ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson && { lessonDone: true }) } };
      p = e.scoreRanked(e.startRankedClock(p, clock), question.options.findIndex(option => (option === question.answer) === ok), clock += 9000);
    }
    return e.settleDuel(p);
  }
  const answersAs = skills => question => {
    const theta = skills[e.abilityFor(question.mode)] ?? skills.mmr;
    return Math.random() < .25 + .73 / (1 + Math.exp((e.itemMmr(ITEM_BY_ID.get(question.id)) - theta) / 185));
  };
  // The reported save: 街貓, predicted about 570, sound off, words far ahead of the rest.
  const uneven = { mmr: 1000, vocab: 1700, grammar: 900, reading: 750, listening: 700, paraphrase: 1300 };

  await check("an alley cat with strong vocabulary only gets alley cat questions", () => {
    const start = player(uneven, 5, { muted: true });
    assert.ok(predictedScore(start.abilities).total < 600);
    for (let round = 0; round < 40; round++) {
      match(start, () => true, (question, p) => assert.equal(above(question, p), 0, question.id));
    }
  });

  await check("no rank is served a question from a higher one, sound on or off", () => {
    for (let step = 4; step <= 30; step += step < 28 ? 4 : 1) {
      const own = RANKS[step < 28 ? step / 4 : step - 21].mmr;
      for (const mmr of [own, 2600]) for (const muted of [false, true]) {
        let p = player({ mmr: Math.max(mmr, 700) }, step, { muted });
        for (let round = 0; round < 6; round++)
          p = { ...match(p, (_, i) => i % 5 !== 2, (question, now) => assert.ok(above(question, now) <= 0, `${rankView(now.rank).info.zh}: ${question.id}`)), rank: p.rank };
      }
    }
  });

  await check("a question queued before the update is swapped on load, everything else stays", () => {
    const p = e.enqueue(player(uneven, 5, { muted: true, coins: 756, round: null, matchRun: { answers: [], firstWinBonus: 0 } }));
    const old = { ...p, round: { ...p.round, question: e.makeQuestion(ITEM_BY_ID.get("v:optimum"), "enZh") } };
    const now = parseProgress(JSON.stringify(old), false);
    assert.equal(above(now.round.question, now), 0);
    for (const field of ["rank", "mmr", "abilities", "coins", "history", "played"]) assert.deepEqual(now[field], old[field], field);
    // A fitting question is not redrawn, so reloading never rerolls it.
    assert.equal(parseProgress(JSON.stringify(now), false).round.question.id, now.round.question.id);
  });

  await check("in the village only a word taught in this match may be a rank higher", () => {
    let p = e.enterVillage({ ...initialProgress(clock), onboarded: true }, clock);
    const taught = new Set();
    for (let round = 0; round < 25; round++) p = match(p, (_, i) => i % 4 !== 3, (question, now) => {
      now.matchRun.lesson?.forEach(id => taught.add(id));
      assert.ok(above(question, now) <= (taught.has(question.id) ? 1 : 0), question.id);
    });
  });

  await check("a player stronger than the rank answers fast and climbs", () => {
    const rates = [], climbs = [];
    for (let run = 0; run < 8; run++) {
      let p = player(uneven, 6, { muted: true }), hits = 0;
      const as = answersAs(uneven);
      for (let round = 0; round < 15; round++) p = match(p, question => { const ok = as(question); hits += ok; return ok; }, () => {});
      rates.push(hits / 105);
      climbs.push(p.rank.step - 6);
    }
    const mean = values => values.reduce((a, b) => a + b) / values.length;
    assert.ok(mean(rates) > .88, String(rates));
    assert.ok(mean(climbs) >= 3.5, String(climbs));
  });

  await check("a weak skill or a losing run may go lower, so a wrong rank never locks anyone out", () => {
    const weak = player({ mmr: 1300, listening: 700 }, 20);
    const levels = [];
    for (let round = 0; round < 25; round++) match(weak, () => true, question => question.mode.startsWith("part") && levels.push(e.itemMmr(ITEM_BY_ID.get(question.id))));
    assert.ok(levels.length > 10 && Math.max(...levels) < 1100, String(levels));
    const low = e.rankRange(weak).low;
    assert.ok(e.rankRange(weak, -3).low < low && e.rankRange(weak, -3).high === e.rankRange(weak).high);
  });

  await check("a hand-picked type still always finds a question", () => {
    for (const step of [0, 4, 8]) for (const mode of ["part2", "part34", "reading7", "paraphrase", "wordSkill", "cloze"]) {
      let p = player({ mmr: 1000 }, step, { queue: { ...e.DEFAULT_QUEUE, mode } });
      for (let round = 0; round < 4; round++) p = { ...match(p, () => true, question => assert.ok(question)), rank: p.rank };
    }
  });

  await check("the opponent is from the player's rank as well", () => {
    const matchRun = { answers: [], firstWinBonus: 0 };
    for (const mmr of [500, 1000, 2400]) assert.equal(opponentFor(player({ mmr }, 5, { matchRun })).id, "lost-minion");
    assert.equal(opponentFor(player({ mmr: 1300 }, 30, { matchRun })).id, "final-990");
  });

  await check("retailer no longer means someone who spreads things", () => {
    assert.equal(WORDS.find(item => item.term === "retailer").zh, "零售商、零售業者、零售店家");
    assert.ok(!WORDS.some(item => item.zh.includes("傳播的人")));
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("Ranked matches keep to the player's rank.");
