// V2.16: the eight V2.15 follow-up bugs (#5–#12), a softer start after
// placement, and the play diary in the tester's feedback file.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const e = await load("engine/adaptiveEngine.ts");
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { duelPoints, duelScores } = await load("engine/duel.ts");
  const { localDay } = await load("engine/activity.ts");
  const { creditCampaign, campaign } = await load("engine/campaign.ts");
  const { dailyChest, openDailyChest, weeklyPrize } = await load("engine/gifts.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { openDay } = await load("engine/daily.ts");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const DAY = 86400000;
  let seed = 11, clock = new Date(2026, 11, 28, 10).getTime();
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  Date.now = () => clock;

  const answer = (p, right, ms = 9000) => {
    p = e.startRankedClock(p, clock);
    clock += ms;
    const { question } = p.round;
    const index = question.options.findIndex(option => (option === question.answer) === right);
    return e.scoreRanked(p, index, clock);
  };
  const match = (p, right = () => true) => {
    if (p.matchRun.answers.length >= e.matchLength(p)) p = e.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    for (let i = 0; i < e.matchLength(p); i++) {
      p = answer(p, right(i));
      if (i < e.matchLength(p) - 1) p = e.enqueue(p);
    }
    return e.settleDuel(p);
  };

  await check("#5 g156 has one defensible answer", () => {
    const raw = JSON.parse(readFileSync(new URL("../src/data/toeicGrammar.json", import.meta.url))).find(x => x.id === "g156");
    assert.match(raw.prompt, /^[^,]+, _____ [^,]+, /, "two commas fence off the clause, so that cannot open it");
    assert.equal(raw.answer, "which");
    assert.deepEqual([...raw.distractors].sort(), ["that", "what", "whose"]);
  });

  await check("#11 four quarterly talks fit in the year", () => {
    for (const id of ["p34_300501", "p34_300502", "p34_300503"]) {
      const { passage } = ITEM_BY_ID.get(id).passage;
      assert.match(passage, /all four conversations/);
      assert.match(passage, /beginning in January/);
    }
  });

  await check("#6 slow answers on long sets keep their real time", () => {
    let longest = 0;
    for (const item of ITEM_BY_ID.values()) {
      if (!item.passage) continue;
      const mode = item.passage.kind === "listening" ? "part34" : "reading7";
      for (const mock of [false, true])
        longest = Math.max(longest, e.rankTimeLimit({ id: item.id, mode, options: [], answer: "" }, mock));
    }
    assert.ok(longest > 60_000 && longest <= e.MAX_SAVED_RESPONSE_MS, `longest limit ${longest}`);
    for (const [id, mode] of [["p7_300101", "reading7"], ["p34_300101", "part34"], ["g156", "grammar"]]) {
      const [right, ...wrong] = e.fixedQuestionChoices(ITEM_BY_ID.get(id), mode);
      const question = { id, mode, options: [right, ...wrong], answer: right };
      const limit = e.rankTimeLimit(question);
      const base = { ...initialProgress(), timedMode: true, matchRun: { answers: [], firstWinBonus: 0, length: 7 } };
      const at = startedAt => ({ ...base, round: { question, feedback: null, startedAt, timedFrom: startedAt } });
      const slow = reload(e.scoreRanked(at(clock), 0, clock + limit - 1000));
      const saved = slow.matchRun.answers[0].responseMs;
      assert.equal(saved, limit - 1000, id);
      assert.equal(slow.round.feedback.responseMs, saved);
      assert.equal(slow.history[0].responseMs, saved);
      assert.equal(slow.totalResponseMs, saved);
      assert.equal(duelScores(slow).player, duelPoints(true, limit - 1000, 0, 1, mode, id));
      assert.equal(e.scoreRanked({ ...base, round: { question, feedback: null, startedAt: null, timedFrom: null } }, 0, clock).matchRun.answers[0].responseMs, limit, "an unmeasured answer earns no speed");
      const idle = e.scoreRanked({ ...at(clock), timedMode: false }, 0, clock + 3600000);
      assert.equal(idle.matchRun.answers[0].responseMs, Math.max(60_000, limit), "leaving the phone does not count for ever");
    }
    const old = { ...initialProgress(), played: 1, timedCount: 1, totalResponseMs: 60_000 };
    assert.equal(reload(old).totalResponseMs, 60_000, "old totals are not recalculated");
  });

  await check("#7 a clock set forward and back cannot bank tomorrow's match", () => {
    const today = clock;
    let p = creditCampaign(match({ ...initialProgress(), onboarded: true }), clock);
    assert.ok(campaign(p, clock).credited);
    p = openDailyChest(p, clock);
    clock = today + DAY;
    p = reload(openDay(p));
    assert.equal(p.quests.date, localDay(clock));
    clock = today + 3600000;
    const before = p.duelStats.matches;
    p = reload(match(reload(p)));
    assert.equal(p.duelStats.matches, before + 1, "the match itself still counts");
    assert.equal(p.quests.duels ?? 0, 0, "but not towards a day that has not come");
    clock = today + DAY;
    p = creditCampaign(openDay(reload(p)), clock);
    assert.ok(!dailyChest(p, clock).ready && !campaign(p, clock).battled);
    assert.equal(match(p).quests.duels, 1, "the real day counts normally");
    // A match crossing midnight belongs to the day it ends on.
    clock = new Date(2027, 0, 5, 23, 59, 30).getTime();
    const late = match({ ...initialProgress(), onboarded: true });
    assert.equal(late.quests.date, "2027-1-6");
    assert.equal(late.quests.duels, 1);
    assert.equal(match(late).quests.duels, 2);
  });

  await check("#8 a 15-question run from an old build ends clearly", async () => {
    const { PlacementView } = await load("views/PlacementView.tsx");
    const noop = () => {};
    const render = (answered, picked) => {
      let run = e.startPlacement(initialProgress(), 1500);
      const answers = Array.from({ length: answered }, (_, i) => ({ id: [...ITEM_BY_ID.keys()][i], mode: "grammar", correct: true }));
      run = { ...run, answers, picked };
      return renderToStaticMarkup(createElement(PlacementView, { progress: { ...initialProgress(), active: run },
        onMute: noop, onStart: noop, onRanked: noop, onPick: noop, onNext: noop, onAccent: noop, onStar: noop }));
    };
    for (const step of [11, 13, 15]) {
      for (const html of [render(step - 1, null), render(step, 0)]) {
        assert.ok(html.includes("舊版定級賽 · 最後一題"), `question ${step}`);
        assert.ok(!html.includes(`${step} / 10`));
      }
      assert.ok(render(step, 0).includes("揭曉定級結果"));
    }
    assert.ok(render(9, null).includes("10 / 10") && render(10, 0).includes("揭曉定級結果"));
    assert.ok(render(5, 0).includes("下一題") && !render(5, 0).includes("舊版定級賽"));
  });

  await check("#9 the nickname cannot reroll a chest", () => {
    const quests = { date: localDay(clock), bestCombo: 0, reviews: 0, claimed: [3], duels: 1 };
    const bare = { ...initialProgress(), placements: [], quests };
    const { giftSeed, ...old } = bare;
    assert.ok(Number.isSafeInteger(giftSeed));
    const prizes = save => new Set(Array.from({ length: 40 }, (_, i) => {
      const p = reload({ ...save, playerName: `Matcha${i}` });
      const { coins, inventory } = openDailyChest(p, clock);
      return JSON.stringify([coins, inventory, weeklyPrize(p, "2026-W53").id]);
    }));
    assert.equal(prizes(bare).size, 1, "a new save");
    assert.equal(prizes(old).size, 1, "a backup from before the field existed");
    assert.equal(prizes({ ...old, placements: undefined }).size, 1);
    const varied = new Set(Array.from({ length: 200 }, (_, i) => openDailyChest({ ...bare, giftSeed: i }, clock).coins));
    assert.ok(varied.size > 2, "different saves still differ");
    const placed = { ...old, placements: [{ date: 1766800000000, mmr: 1000, rank: old.rank,
      answers: Array.from({ length: 10 }, () => ({ id: "g156", mode: "grammar", correct: true })) }] };
    assert.equal(reload(placed).giftSeed, 1766800000000, "placed players keep the draw they had");
    assert.equal(mergeSaves(bare, bare).giftSeed, giftSeed);
  });

  await check("#10 no phone rule shrinks an option below 48px", () => {
    for (const file of ["index.css", "arena.css"]) {
      const css = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
      for (const [rule, height] of css.matchAll(/(?:\.answer-option|\.placement-skip)\s*\{[^}]*?min-height:\s*(\d+)px/g))
        assert.ok(Number(height) >= 48, `${file}: ${rule}`);
    }
  });

  await check("#12 nothing promises the self-rating has no effect", async () => {
    for (const file of ["README.md", "docs/STATUS.md"])
      assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /只決定起點/, file);
  });

  // A player of fixed skill, from the self-rating through n matches.
  const chance = (theta, id) => .25 + .73 / (1 + Math.exp((e.itemMmr(ITEM_BY_ID.get(id)) - theta) / 185));
  const place = (theta, prior) => {
    let p = e.openPlacement({ ...initialProgress(), onboarded: true }, prior, clock);
    while (p.active) {
      const { question } = p.active, right = Math.random() < chance(theta, question.id);
      clock += 9000;
      p = e.scorePlacement(p, question.options.findIndex(option => (option === question.answer) === right), clock);
      p = e.advancePlacement(p, clock);
    }
    return p;
  };
  const play = (p, theta) => {
    if (p.matchRun.answers.length >= e.matchLength(p)) p = e.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    for (let i = 0; i < e.matchLength(p); i++) {
      p = answer(p, Math.random() < chance(theta, p.round.question.id));
      if (i < e.matchLength(p) - 1) p = e.enqueue(p);
    }
    return e.settleDuel(p);
  };

  await check("#13 the first two matches after placement start softer", () => {
    const pool = [...ITEM_BY_ID.values()].filter(item => item.part && !item.archived);
    const at = answered => ({ ...initialProgress(), played: answered,
      placements: [{ date: clock, mmr: 1500, rank: initialProgress().rank, answers: [], answered: 0 }],
      abilities: Object.fromEntries(["vocab", "grammar", "reading", "listening", "paraphrase"].map(k => [k, { rating: 1500, toeic: "", cefr: "" }])) });
    const level = p => e.adaptivePool(pool, p, "grammar", 0, clock, .9).rating;
    assert.ok(e.warmingUp(at(0)) && e.warmingUp(at(13)) && !e.warmingUp(at(14)));
    assert.ok(!e.warmingUp({ ...at(0), placements: [] }), "players who never placed are unchanged");
    assert.ok(level(at(0)) < level(at(14)) - 80, `${level(at(0))} vs ${level(at(14))}`);
    const hot = { ...at(3), history: Array.from({ length: 3 }, () => ({ id: "g156", mode: "grammar", correct: true, revenge: false, delta: 0, at: clock })) };
    assert.ok(!e.warmingUp(hot), "three hits in a row end it early");
  });

  await check("play diary", async () => {
    const { playMetrics, cleanLog, emptyLog, LOG_MATCHES } = await load("engine/playLog.ts");
    const { testerReport } = await load("engine/testerReport.ts");
    clock = new Date(2027, 1, 1, 20).getTime();
    let p = place(1500, 1500);
    assert.deepEqual(p.log.placed, [1, 1]);
    p = play(p, 1500);
    clock += DAY;
    p = reload(play(p, 1500));
    assert.deepEqual(p.log.days, { "2027-02-01": 17, "2027-02-02": 7 });
    assert.equal(p.log.matches.length, 2);
    const [at, correct, length, result] = p.log.matches[1];
    assert.equal(at, clock); assert.equal(length, 7);
    assert.equal(correct, p.matchRun.answers.filter(entry => entry.correct).length);
    assert.equal(p.duelStats.wins, p.log.matches.filter(row => row[3] === 1).length);
    assert.ok([1, 0, -1].includes(result));

    const report = testerReport(p, { feel: "剛剛好", realScore: null, note: "" }, clock);
    assert.equal(report.version, 2);
    assert.deepEqual(report.log, p.log);
    const { log, ...before } = p;
    const upgraded = reload(before);
    assert.equal(upgraded.log.whole, false, "an older save does not pretend to know its first match");
    assert.equal(upgraded.played, p.played);
    assert.equal(playMetrics(upgraded.log, clock).replayed, null);
    for (const junk of ["x", 4, [], { since: -1, days: { "2027-02-01": "a", x: 3 }, matches: [[1], [clock, 9, 7, 1], [clock, 3, 7, 2], null], placed: 3 }]) {
      const safe = reload({ ...p, log: junk });
      assert.equal(safe.played, p.played);
      assert.deepEqual([safe.log.matches, safe.log.days], [[], {}]);
    }
    const full = { ...emptyLog(1, true), matches: Array.from({ length: 5000 }, (_, i) => [i + 1, 3, 7, 1]),
      days: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`${2000 + i}-01-01`, 5])) };
    assert.ok(JSON.stringify(cleanLog(full)).length < 8000);
    assert.equal(cleanLog(full).matches.length, LOG_MATCHES);

    const other = { ...p, log: { ...p.log, days: { "2027-02-02": 3, "2027-02-03": 9 }, matches: [p.log.matches[0], [clock + DAY, 5, 7, 1]] } };
    const merged = mergeSaves(p, other).log;
    assert.deepEqual(merged.days, { "2027-02-01": 17, "2027-02-02": 7, "2027-02-03": 9 });
    assert.equal(merged.matches.length, 3, "the shared match counts once");

    const t = new Date(2027, 1, 1, 20).getTime();
    const story = (matches, days = ["2027-02-01"]) => ({ ...emptyLog(t, true), placed: [1, 1], matches,
      days: Object.fromEntries(days.map(day => [day, 7])) });
    const loss = at => [at, 1, 7, -1], win = at => [at, 6, 7, 1];
    assert.equal(playMetrics(story([win(t)]), t + 3600000).replayed, null, "too early to tell");
    assert.equal(playMetrics(story([win(t)]), t + 2 * DAY).replayed, false);
    assert.equal(playMetrics(story([win(t), win(t + 60000)]), t + 60000).replayed, true);
    assert.equal(playMetrics(story([loss(t), loss(t + 1)]), t + 2 * DAY).leftAfterLosses, true);
    assert.equal(playMetrics(story([loss(t), loss(t + 1), win(t + 2)]), t + 2 * DAY).leftAfterLosses, false);
    assert.equal(playMetrics(story([loss(t), win(t + 1)]), t + 2 * DAY).leftAfterLosses, null);
    assert.equal(playMetrics(story([win(t)]), t + 6 * DAY).weekReturn, null);
    assert.equal(playMetrics(story([win(t)]), t + 7 * DAY).weekReturn, false);
    assert.equal(playMetrics(story([win(t)], ["2027-02-01", "2027-02-08"]), t + 8 * DAY).weekReturn, true);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.16: every V2.15 follow-up, the softer start and the play diary hold");
