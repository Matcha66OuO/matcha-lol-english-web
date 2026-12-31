// V2.22: 單字亂鬥, sixty seconds of quick vocabulary picks. Checks that no
// question can have two right answers, that two options are always close to the
// answer, that a round gets harder, forgives and ends, and that rewards stay
// inside the daily allowance without touching the rank or the predicted score.
import assert from "node:assert/strict";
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
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { senses, sensesOverlap } = await load("data/vocabChoices.ts");
  const { dailyCount, localDay } = await load("engine/activity.ts");
  const { creditGrowth, growthOf } = await load("engine/growth.ts");
  const { creditBoss, startBoss } = await load("engine/boss.ts");
  const { startWeek } = await load("engine/weekly.ts");
  const { predictedScore } = await load("engine/predictedScore.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { Brawl } = await load("views/Brawl.tsx");
  const { default: sets } = await load("data/brawlSets.json");
  const b = await load("engine/brawl.ts");

  const DAY = 86400000, noon = new Date(2026, 11, 30, 12).getTime();
  const reload = p => parseProgress(JSON.stringify(p), false);
  const base = (rating = 1000, at = noon) => {
    const p = initialProgress(at);
    delete p.weekly; delete p.boss;
    return startBoss(startWeek({ ...p, onboarded: true, played: 60, wins: 44, coins: 100, abilities: { ...p.abilities, vocab: { ...p.abilities.vocab, rating } } }, at), at);
  };
  let seed = 11;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Answers `count` questions; `pick` says whether the next one is right.
  const run = (p, count, pick = () => true) => {
    let round = b.newRound(p, random);
    const log = [];
    for (let i = 0; i < count; i++) {
      const { q } = round, right = pick(i, q);
      const step = b.answerBrawl(round, right ? q.word.zh : q.options.find(zh => zh !== q.word.zh), random);
      log.push({ ...q, near: q.options.filter(zh => b.nearOptions(q.word).includes(zh)).length, ...step.verdict, level: round.level });
      round = step.round;
    }
    return { round, log };
  };
  // What App does around a settled round.
  const settle = (p, round, at = noon) => {
    const after = b.settleBrawl(p, round, at);
    return creditBoss(p, creditGrowth(p, after, at), at);
  };

  // --- The prepared options -----------------------------------------------------
  await check("every word is in the bank once, with a short gloss of its own", () => {
    assert.ok(b.BRAWL_WORDS.length >= 1500, "enough words for months of rounds");
    assert.equal(b.BRAWL_BY_ID.size, b.BRAWL_WORDS.length, "a word sits in one set only");
    for (const set of sets) {
      const words = Object.keys(set.words), zh = Object.values(set.words);
      assert.ok(words.length >= 4, `${words[0]}: a set needs three near options for every word`);
      assert.equal(new Set(zh).size, zh.length, `${words}: two words share a gloss`);
      for (const term of words) {
        const item = ITEM_BY_ID.get(`v:${term}`);
        assert.ok(item, `${term} is not in the bank`);
        assert.equal(item.pos, set.pos, `${term} would stand out by its part of speech`);
        assert.ok(set.words[term].length <= 7, `${set.words[term]} does not fit a button`);
      }
      assert.equal(set.far.length, 2);
      const far = set.far.map(term => sets.findIndex(other => term in other.words));
      assert.ok(far.every(i => i >= 0 && sets[i] !== set) && far[0] !== far[1], `${words[0]}: far sets`);
    }
  });
  await check("no wrong option shares a meaning with the word", () => {
    const wrong = [];
    for (const word of b.BRAWL_WORDS) {
      const meanings = [...senses(ITEM_BY_ID.get(word.id).zh), ...senses(word.zh)];
      for (const zh of [...b.nearOptions(word), ...b.farOptions(word), ...b.trapOptions(word)])
        if (senses(zh).some(sense => meanings.some(own => sensesOverlap(own, sense)))) wrong.push(`${word.term}(${word.zh}) ← ${zh}`);
    }
    assert.deepEqual(wrong, []);
  });
  await check("the check above catches a second right answer", () => {
    const refund = b.BRAWL_BY_ID.get("v:refund");
    assert.ok(senses("退款").some(a => senses(ITEM_BY_ID.get(refund.id).zh).some(own => sensesOverlap(own, a))));
  });

  // --- A round --------------------------------------------------------------------
  await check("four options, one right, two of them close", () => {
    const places = [0, 0, 0, 0];
    for (const rating of [300, 700, 1200, 2000, 2700]) for (let i = 0; i < 12; i++) {
      const { log } = run(base(rating), 60, () => random() < .9);
      for (const [n, q] of log.entries()) {
        assert.equal(new Set(q.options).size, 4);
        assert.equal(q.options.filter(zh => zh === q.word.zh).length, 1);
        // Early on every option outside the word's own set is a far one; later only look-alikes may come from outside.
        const far = q.options.filter(zh => zh !== q.word.zh && !b.nearOptions(q.word).includes(zh) && !(q.stage && b.trapOptions(q.word).includes(zh))).length;
        assert.equal(far, q.stage ? 0 : rating < 660 && n < 5 ? 2 : 1, `${q.word.term} at ${n}: ${far} far`);
        places[q.options.indexOf(q.word.zh)]++;
      }
    }
    const total = places.reduce((a, c) => a + c);
    for (const n of places) assert.ok(Math.abs(n / total - .25) < .03, `the answer favours a place: ${places}`);
  });
  await check("easy words first, then harder ones", () => {
    const mean = list => list.reduce((sum, q) => sum + q.word.rating, 0) / list.length;
    for (const rating of [900, 1300, 1800]) {
      const { log } = run(base(rating), 50);
      const opening = mean(Array.from({ length: 10 }, () => run(base(rating), 8).log).flat());
      // V2.49: a player past the basics opens about 100 below, not 220.
      assert.ok(opening < rating - 30 && opening > rating - 130, `${rating}: opens at ${opening}`);
      assert.ok(mean(log.slice(-10)) > mean(log.slice(0, 8)) + 200, `${rating}: ends at ${mean(log.slice(-10))}`);
    }
    const slipping = run(base(1300), 20, i => i < 10);
    assert.ok(slipping.log.at(-1).level < slipping.log[10].level, "misses bring easier words");
  });
  await check("a missed word returns in the same round, others do not repeat", () => {
    const { log, round } = run(base(), 30, i => i !== 3);
    const id = log[3].word.id, again = log.findIndex((q, i) => i > 3 && q.word.id === id);
    assert.ok(again >= 8 && again <= 10, `came back at ${again}`);
    assert.ok(log[again].back && log[again].saved);
    assert.deepEqual([round.missed, round.saved], [[id], [id]]);
    assert.equal(new Set(log.map(q => q.word.id)).size, 29);
  });
  await check("missing everything still brings new words", () => {
    const { log } = run(base(), 40, () => false), times = new Map();
    for (const q of log) times.set(q.word.id, (times.get(q.word.id) ?? 0) + 1);
    assert.ok(times.size >= 18, `${times.size} different words in 40`);
    assert.ok(Math.max(...times.values()) <= 3);
    assert.ok(log.every((q, i) => !i || !(q.back && log[i - 1].back)));
  });
  await check("words waiting for review join in", () => {
    const ids = b.BRAWL_WORDS.slice(100, 103).map(word => word.id);
    const p = { ...base(), weakPoints: Object.fromEntries(ids.map(id => [id, { misses: 1, box: 0, due: noon }])) };
    const met = new Set(run(p, 40).log.map(q => q.word.id));
    assert.ok(ids.every(id => met.has(id)));
  });
  await check("combos, bursts and points", () => {
    const { log } = run(base(), 100);
    assert.deepEqual(log.flatMap((q, i) => q.burst ? [i + 1] : []), [10, 30, 50, 100]);
    assert.equal(log[0].points, 10);
    // The hardest stage pays half as much again; the burst does not.
    assert.equal(log[9].points, 20 + b.burstPoints(10));
    assert.equal(log[10].points, 30);
    assert.equal(log[99].points, 90 + b.burstPoints(100));
    assert.equal(run(base(), 12, i => i !== 10).round.combo, 1, "a miss starts the combo over");
    assert.equal(run(base(), 1, () => false).log[0].points, 0);
  });
  await check("a round ends for the fast, and tapping blindly gets nowhere", () => {
    // [score, seconds] of a round answered every `pace` ms, reveal excluded.
    const clock = (pace, pick) => {
      let round = b.newRound(base(), random), left = b.ROUND_MS, seconds = 0;
      while (left > 0 && seconds < 600) {
        const { q } = round;
        left -= pace; seconds += pace / 1000;
        if (left <= 0) break;
        const step = b.answerBrawl(round, pick(q), random);
        round = step.round;
        left = Math.min(b.ROUND_MS, left + step.verdict.time);
      }
      return [round, seconds];
    };
    const [perfect, long] = clock(1000, q => q.word.zh);
    assert.ok(long < 150, `a perfect round at one word a second lasts ${long}s`);
    let blind = 0, right = 0;
    for (let i = 0; i < 40; i++) { const [round] = clock(300, q => q.options[Math.floor(random() * 4)]); blind += round.score / 40; right += round.right / 40; }
    assert.ok(blind < perfect.score / 10, `blind ${blind} against ${perfect.score}`);
    assert.ok(right < 12, `blind tapping is paid for ${right} words a round`);
  });

  // --- Rewards ----------------------------------------------------------------------
  await check("a round pays gold, experience and boss damage, and nothing about the rank", () => {
    const p = base(), { round } = run(p, 40), after = settle(p, round);
    assert.equal(after.coins - p.coins, 20);
    assert.equal(growthOf(after).xp - growthOf(p).xp, 20);
    assert.equal(after.boss.hurt - p.boss.hurt, 400);
    assert.equal(dailyCount(after, noon), 10, "forty quick picks weigh as much as ten questions");
    for (const key of ["rank", "abilities", "items", "played", "wins", "casualPlayed", "casualWins", "duelStats", "matchRun", "weakSteps", "masteredWeakPoints", "lastStudyId"])
      assert.deepEqual(after[key], p[key], `${key} changed`);
    assert.deepEqual([after.log.matches, after.log.placed], [p.log.matches, p.log.placed]);
    assert.deepEqual(predictedScore(after.abilities), predictedScore(p.abilities));
    assert.deepEqual([after.brawl.best, after.brawl.combo, after.brawl.rounds], [round.score, 40, 1]);
    assert.equal(b.settleBrawl(p, b.newRound(p, random), noon), p, "leaving without an answer leaves no trace");
  });
  await check("the daily allowance", () => {
    const first = base();
    let p = first;
    for (let i = 0; i < 6; i++) p = settle(p, run(p, 45).round);
    assert.equal(p.coins - first.coins, 50);
    assert.equal(growthOf(p).xp - growthOf(first).xp, 50);
    assert.equal(p.boss.hurt - first.boss.hurt, 1000);
    assert.equal(b.paidLeft(p, noon), 0);
    const back = settle(p, run(p, 45).round, noon - 3 * DAY);
    assert.equal(back.coins, p.coins, "an earlier date opens nothing");
    assert.equal(settle(back, run(p, 45).round, noon).coins, p.coins, "nor does coming back from it");
    assert.equal(settle(p, run(p, 40).round, noon + DAY).coins - p.coins, 20);
  });
  await check("odd counts add up over rounds", () => {
    let p = base();
    for (let i = 0; i < 7; i++) p = settle(p, run(p, 3).round);
    assert.equal(p.coins - 100, 10);
  });
  await check("missed words go to review, a few a day, without upsetting the ones already there", () => {
    const p = base(), { round } = run(p, 6, i => i !== 2), id = round.missed[0], after = settle(p, round);
    assert.deepEqual(Object.keys(after.weakPoints), [id]);
    assert.equal(after.weakPoints[id].box, 0);
    const known = { ...p, weakPoints: { [id]: { ...after.weakPoints[id], box: 2, due: noon + 5 * DAY } } };
    assert.deepEqual(settle(known, round).weakPoints, known.weakPoints);
    let q = base();
    for (let i = 0; i < 3; i++) q = settle(q, run(q, 12, () => false).round);
    assert.equal(Object.keys(q.weakPoints).length, b.FILED_PER_DAY);
    q = settle(q, run(q, 40, () => false).round, noon + DAY);
    assert.equal(Object.keys(q.weakPoints).length, 2 * b.FILED_PER_DAY);
  });

  // --- Saves --------------------------------------------------------------------------
  await check("saves: old ones, reloads, codes, damage and merges", async () => {
    const old = reload(base());
    assert.equal(old.brawl, undefined);
    const p = settle(old, run(old, 30, i => i % 9 !== 4).round);
    assert.deepEqual(reload(p).brawl, p.brawl);
    assert.deepEqual((await decodeSaveCode(await encodeSaveCode(p))).brawl, p.brawl);
    for (const brawl of [null, 3, [], "x"]) assert.equal(reload({ ...p, brawl }).brawl, undefined);
    const mended = reload({ ...p, brawl: { best: -5, combo: 1.5, rounds: "9", paid: 1e999, day: "soon", today: 40, filed: 4, recent: ["v:refund", "v:refund", "nope", 7] } }).brawl;
    assert.deepEqual(mended, { best: 0, combo: 0, rounds: 0, paid: 0, day: "", today: 0, filed: 0, recent: ["v:refund"] });
    assert.equal(reload({ ...p, brawl: { ...p.brawl, today: -50 } }).brawl.today, 0);
    const further = settle(p, run(p, 60).round);
    for (const merged of [mergeSaves(p, further), mergeSaves(further, p)]) assert.deepEqual(merged.brawl, further.brawl);
    assert.deepEqual(mergeSaves(old, p).brawl, p.brawl);
    assert.deepEqual(mergeSaves(p, old).brawl, p.brawl);
    assert.equal(p.brawl.day, localDay(noon));
  });

  // --- The screen ----------------------------------------------------------------------
  await check("the opening screen", () => {
    const show = p => renderToStaticMarkup(createElement(JourneyActions, { value: { openGift() {}, openBoss() {}, themeDrill() {}, cards: [] } },
      createElement(Brawl, { p, at: noon, onSettle() {}, onLeave() {} }))).replace(/<[^>]+>/g, "");
    const p = base();
    assert.match(show(p), /單字亂鬥.*60 秒.*不影響段位和預測分/);
    assert.doesNotMatch(show(p), /最高/);
    let full = p;
    for (let i = 0; i < 3; i++) full = settle(full, run(full, 45).round);
    assert.match(show(full), /最高.*獎勵拿滿了/);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.22: the word brawl, its options and its rewards hold");
