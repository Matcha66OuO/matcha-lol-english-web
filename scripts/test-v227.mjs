// V2.27: ranked matches below master serve no reading texts, a text at master
// can be passed on, and 閱讀模式 has them all with better pay.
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
  const e = await load("engine/adaptiveEngine.ts");
  const R = await load("engine/reading.ts");
  const { ITEM_BY_ID, READING7_ITEMS, READING_MODE_ITEMS } = await load("data/wordBank.ts");
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { rankFromMmr, MAX_WIN_LP } = await load("engine/rankSystem.ts");
  const { duelScores, COLLECTIBLES, unlockedCollectibles } = await load("engine/duel.ts");
  const { learningRewards } = await load("engine/duel.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { draw } = await load("engine/practice.ts");
  const { predictedScore } = await load("engine/predictedScore.ts");
  const { SkipArticle } = await load("components/SkipArticle.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const { Reading } = await load("views/Reading.tsx");
  const DAY = 86400000, NOW = new Date(2026, 11, 28, 10).getTime();
  let seed = 11, clock = NOW;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  Date.now = () => clock;
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = item => item.passage?.kind === "reading";
  const at = (rating, step, extra = {}) => ({ ...initialProgress(), mmr: rating, abilities: e.seedAbilities(rating),
    rank: step === undefined ? rankFromMmr(rating) : { step, lp: 50, zeroLosses: 0, promo: null }, ...extra });
  const fresh = p => e.enqueue({ ...p, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
  const answer = (p, right) => {
    const { question } = p.round;
    return e.scoreRanked(e.startRankedClock({ ...p, tab: "ranked" }, clock), question.options.findIndex(option => (option === question.answer) === right), clock += 9000);
  };
  const play = (start, right, each = () => {}) => {
    let p = fresh(start);
    for (let i = 0; i < 7; i++) {
      if (i) p = e.enqueue(p);
      each(p, i);
      p = answer(p, right(i));
    }
    return p;
  };
  const serve = (p, id) => ({ ...p, recent: [id, ...p.recent.slice(1)], round: { ...p.round, question: e.makeQuestion(ITEM_BY_ID.get(id), "reading7"), feedback: null } });
  // A master match that opens on a text.
  const opens = (() => { for (;;) { const p = fresh(at(2300, 28, { mixedIndex: 3 })); if (p.round.question.mode === "reading7") return p; } });

  await check("no match below master serves a text or a long Part 6 passage", () => {
    for (const rating of [430, 520, 700, 1000, 1400, 1700, 2100, 2350]) {
      const step = Math.min(27, rankFromMmr(rating).step);
      let p = at(rating, step, rating < 660 ? { placements: [{ date: 1, mmr: rating, rank: rankFromMmr(rating), answers: [], answered: 0 }] } : {});
      for (let match = 0; match < 25; match++) {
        const end = play(p, i => (i + match) % 3 !== 0, run => {
          const item = ITEM_BY_ID.get(run.round.question.id);
          assert.ok(!text(item), `${rating}: ${item.id}`);
          if (item.part === 6) assert.ok(item.grammar.prompt.split(/\s+/).length <= 30, `${rating}: ${item.id}`);
          assert.ok(!e.canSkipArticle(run));
        });
        p = { ...e.settleDuel(end), mmr: rating, abilities: e.seedAbilities(rating), rank: p.rank };
      }
    }
  });

  await check("texts start at master, of every length", () => {
    // Its own draws, so a change below master cannot move this one.
    seed = 11;
    const lengths = new Set();
    let p = at(2300, 28);
    for (let match = 0; match < 40; match++) {
      const end = play(p, i => i % 3 !== 0, run => {
        const { passage } = ITEM_BY_ID.get(run.round.question.id);
        if (passage?.kind === "reading") lengths.add(passage.long ? "long" : passage.medium ? "medium" : "short");
      });
      p = { ...e.settleDuel(end), mmr: 2300, abilities: e.seedAbilities(2300), rank: p.rank };
    }
    assert.deepEqual([...lengths].sort(), ["long", "medium", "short"]);
  });

  await check("choosing reading by hand and the 990 mock still serve texts", () => {
    const chosen = e.enqueue(at(1300), { ...e.DEFAULT_QUEUE, mode: "reading7" });
    assert.equal(chosen.round.question.mode, "reading7");
    assert.ok(!e.canSkipArticle(chosen));
    const modes = [];
    play({ ...at(1300), mockMode: true }, () => true, run => modes.push(run.round.question.mode));
    assert.ok(modes.includes("reading7"));
  });

  await check("going over mistakes in a match leaves the texts for later", () => {
    const read = READING7_ITEMS.find(item => item.tier === 3).id, word = "v:invoice";
    assert.ok(ITEM_BY_ID.has(word));
    const missed = { ...at(1300), mistakes: { [read]: 0, [word]: 0 } };
    for (let i = 0; i < 20; i++) assert.ok(!text(ITEM_BY_ID.get(e.enqueue({ ...missed, recent: [] }, { ...e.DEFAULT_QUEUE, mode: "revenge" }).round.question.id)));
    // Nothing else to go over: the text is better than an empty screen.
    const only = e.enqueue({ ...missed, mistakes: { [read]: 0 } }, { ...e.DEFAULT_QUEUE, mode: "revenge", revengeIds: [read] });
    assert.ok(only.round);
  });

  await check("passing on a text costs nothing and keeps the match short", () => {
    for (let i = 0; i < 25; i++) {
      const before = opens();
      assert.ok(e.canSkipArticle(before));
      const after = reload(e.skipArticle(before));
      assert.notEqual(after.round.question.mode, "reading7");
      for (const key of ["mmr", "rank", "wins", "played", "streak", "coins", "mistakes", "weakPoints", "abilities", "items", "mixedIndex"])
        assert.deepEqual(after[key], reload(before)[key], key);
      assert.equal(after.matchRun.nonce, before.matchRun.nonce);
      assert.equal(after.matchRun.opponentId, before.matchRun.opponentId);
      assert.ok(after.matchRun.shortOnly);
      assert.equal(e.skipArticle(after), after, "nothing left to pass on");
      let p = after;
      for (let n = 0; n < 7; n++) {
        if (n) p = e.enqueue(p);
        assert.ok(!text(ITEM_BY_ID.get(p.round.question.id)));
        p = answer(p, true);
      }
      assert.ok(!fresh(e.settleDuel(p)).matchRun.shortOnly, "the next match has texts again");
    }
  });

  await check("no way past a text once it is started or under exam conditions", () => {
    const before = opens();
    assert.ok(!e.canSkipArticle(answer(before, true)));
    assert.ok(!e.canSkipArticle({ ...before, timedMode: true }));
    assert.ok(!e.canSkipArticle({ ...before, rank: { ...before.rank, step: 27 } }));
    const long = READING7_ITEMS.find(item => item.passage.long && item.passage.questionIndex === 1);
    const second = e.enqueue(answer(serve(before, long.id), true));
    assert.equal(ITEM_BY_ID.get(second.round.question.id).passage.questionIndex, 2);
    assert.equal(e.skipArticle(second), second);
  });

  await check("reading pays extra LP on a win, softens a loss, and never breaks the limits", () => {
    const settle = (reads, right, step = 28, extra = {}) => {
      const id = READING7_ITEMS.filter(item => !item.passage.groupId && item.tier === 5).map(item => item.id);
      let p = fresh(at(2300, step, { firstWinDay: "", ...extra }));
      p = { ...p, matchRun: { ...p.matchRun, nonce: "fixed", opponentId: "lost-minion", pendingLp: true,
        answers: Array.from({ length: 7 }, (_, i) => ({ id: i < reads ? id[i] : `v:${["invoice", "budget", "contract", "schedule", "refund", "client", "salary"][i]}`,
          mode: i < reads ? "reading7" : "enZh", correct: right(i), delta: 0, responseMs: 9000 })) } };
      const { player, ai } = duelScores(p);
      const done = e.settleDuel(p);
      return { win: player > ai, lp: (done.rank.step - p.rank.step) * 100 + done.rank.lp - p.rank.lp, run: done.matchRun };
    };
    const { MAX_READING_LP, READING_LP } = e;
    const plain = settle(0, () => true, 28, { firstWinDay: initialProgress().day }), two = settle(2, () => true, 28, { firstWinDay: initialProgress().day });
    assert.ok(plain.win && two.win);
    assert.equal(two.run.readingLp, 2 * READING_LP);
    assert.equal(two.lp - plain.lp, 2 * READING_LP);
    assert.equal(settle(6, () => true).run.readingLp, MAX_READING_LP);
    assert.ok(settle(6, () => true).lp <= MAX_WIN_LP);
    // Six rights against the weakest opponent always win, so lose with one right text.
    const lost = settle(0, i => i === 0), softer = settle(1, i => i === 0);
    assert.ok(!lost.win && !softer.win);
    assert.ok(softer.lp >= lost.lp && softer.lp <= 0, `${lost.lp} ${softer.lp}`);
    assert.equal(settle(2, () => true, 27).run.readingLp, undefined, "below master nothing changes");
  });

  await check("every text can be read, whole and in order", () => {
    const seen = new Set();
    for (const shelf of R.SHELVES) {
      const texts = R.textsOn(shelf.id);
      for (const { items } of texts) {
        assert.deepEqual(items.map(item => item.passage.questionIndex ?? 1), items.map((_, i) => i + 1));
        assert.equal(items.length, items[0].passage.questionCount ?? 1);
        for (const item of items) seen.add(item.id);
      }
    }
    assert.equal(seen.size, READING_MODE_ITEMS.length);
    // Nothing repeats while something new is left, and the text on hold behind the screen stays hidden.
    let p = at(1700);
    const total = R.textsOn("medium").length, firsts = new Set();
    for (let i = 0; i < total; i++) {
      const items = R.pickText(p, "medium");
      firsts.add(items[0].id);
      for (const item of items) p = R.scoreReading(p, R.readingQuestion(item), true, clock += 9000);
    }
    assert.equal(firsts.size, total);
    assert.deepEqual(R.shelfCount(p, "medium"), { read: total, total });
    const held = R.textsOn("long")[0].items[1];
    for (let i = 0; i < 40; i++) {
      const waiting = { ...at(2300), round: { question: R.readingQuestion(held), feedback: null, startedAt: null, timedFrom: null } };
      assert.ok(!R.pickText(waiting, "long").includes(held));
    }
    for (const rating of [430, 900, 1500, 2100, 2700]) for (const shelf of R.SHELVES) assert.ok(R.pickText(at(rating), shelf.id).length);
  });

  const read = (p, items, right, now) => {
    const answers = [];
    for (const item of items) {
      const question = R.readingQuestion(item), correct = right(item);
      answers.push({ id: item.id, correct, gold: R.answerGold(p, item.id, correct, now) });
      p = R.scoreReading(p, question, correct, now);
    }
    return { p, answers };
  };

  await check("a text pays by length, double once a day, and less from memory", () => {
    const { items } = R.textsOn("long")[0], other = R.textsOn("long")[1].items;
    const start = { ...at(2100), coins: 0 };
    const first = read(start, items, () => true, NOW);
    assert.equal(first.p.coins, 0, "nothing is paid before the end, so the coins give no answer away");
    const paid = R.finishText(first.p, first.answers, NOW);
    assert.equal(paid.coins, 3 * 18 * 2);
    assert.equal(paid.articlesRead, 1);
    assert.ok(!R.doubleReady(paid, NOW));
    const second = read(paid, other, () => true, NOW);
    assert.equal(R.finishText(second.p, second.answers, NOW).coins - paid.coins, 3 * 18);
    // The same text again: nothing within ten minutes, ordinary pay later.
    const again = read(paid, items, () => true, NOW + 60_000);
    assert.equal(R.finishText(again.p, again.answers, NOW + 60_000).coins, paid.coins);
    const later = read(paid, items, () => true, NOW + 700_000);
    assert.equal(R.finishText(later.p, later.answers, NOW + 700_000).coins - paid.coins, 3 * 4);
    // The clock turned back brings no second double; the next day does.
    assert.ok(!R.doubleReady(paid, NOW - 3 * DAY));
    assert.ok(R.doubleReady(paid, NOW + DAY));
    // Guessing wrong pays nothing and keeps today's double.
    const wrong = read(start, items, () => false, NOW), none = R.finishText(wrong.p, wrong.answers, NOW);
    assert.equal(none.coins, 0);
    assert.ok(R.doubleReady(none, NOW));
    assert.equal(none.articlesRead, 0);
    // Leaving half-way keeps the gold so far, and nothing that belongs to a whole text.
    const half = R.finishText(first.p, first.answers.slice(0, 2), NOW);
    assert.equal(half.coins, 2 * 18);
    assert.equal(half.articlesRead, 0);
    assert.ok(R.doubleReady(half, NOW));
    // The same answer in 自由練習 right after is not paid a second time.
    const q = { ...e.makeQuestion(items[0], "reading7"), practiceTurn: paid.practiceTurns ?? 0 };
    assert.equal(e.scorePractice(paid, q, true, NOW + 1000).coins, paid.coins);
  });

  await check("reading moves the predicted score and the reviews, never the rank", () => {
    let p = at(1500);
    for (const { items } of R.textsOn("medium").slice(0, 8)) p = read(p, items, () => true, clock += 60_000).p;
    assert.ok(p.abilities.reading.rating > 1600, String(p.abilities.reading.rating));
    assert.ok(predictedScore(p.abilities).reading > predictedScore(at(1500).abilities).reading);
    assert.deepEqual(p.rank, at(1500).rank);
    assert.equal(p.mmr, 1500);
    assert.ok(p.casualPlayed >= 16 && p.played === 0);
    const missed = read(at(1500), R.textsOn("medium")[0].items, () => false, NOW).p;
    assert.equal(Object.keys(missed.weakPoints).length, R.textsOn("medium")[0].items.length);
  });

  await check("understood texts unlock the titles and the frame", () => {
    for (const [goal, id] of [[5, "title-reader"], [20, "frame-reader"], [50, "title-librarian"]]) {
      const item = COLLECTIBLES.find(entry => entry.id === id);
      assert.ok(item?.limited);
      const has = count => unlockedCollectibles(learningRewards(at(1500, undefined, { articlesRead: count }), NOW)).some(entry => entry.id === id);
      assert.ok(!has(goal - 1) && has(goal), id);
      assert.ok(R.MILESTONES.some(entry => entry.goal === goal && entry.prize.includes(item.name)));
    }
    assert.equal(R.nextMilestone(at(1500, undefined, { articlesRead: 50 })), undefined);
  });

  await check("older and damaged saves load, and two devices merge", () => {
    const { articlesRead: _, readingDay: __, ...old } = at(1500, undefined, { coins: 777 });
    const loaded = reload(old);
    assert.equal(loaded.articlesRead, 0);
    assert.equal(loaded.coins, 777);
    assert.ok(R.doubleReady(loaded, NOW));
    const broken = reload({ ...at(2300, 28), articlesRead: "many", readingDay: 5, matchRun: { answers: [], firstWinBonus: 0, shortOnly: "yes", readingLp: 900 } });
    assert.equal(broken.articlesRead, 0);
    assert.ok(R.doubleReady(broken, NOW));
    assert.ok(!broken.matchRun.shortOnly && !broken.matchRun.readingLp);
    const a = at(1500, undefined, { articlesRead: 7, readingDay: "2026-12-28" }), b = at(1500, undefined, { articlesRead: 4, readingDay: "2026-12-9" });
    for (const merged of [mergeSaves(a, b), mergeSaves(b, a)]) {
      assert.equal(merged.articlesRead, 7);
      assert.equal(merged.readingDay, "2026-12-28");
      assert.ok(!R.doubleReady(merged, NOW));
    }
    assert.equal(reload(a).readingDay, "2026-12-28");
    // A text already on the screen when this version arrives is played to its end.
    const reading = serve(fresh(at(1500)), READING7_ITEMS.find(item => item.passage.questionCount === 2 && item.tier === 4).id);
    const kept = reload(reading);
    assert.equal(kept.round.question.id, reading.round.question.id);
    assert.equal(ITEM_BY_ID.get(e.enqueue(answer(kept, true)).round.question.id).passage.questionIndex, 2);
  });

  await check("the mixed practice keeps to short texts", () => {
    for (let i = 0; i < 400; i++) {
      const { passage } = ITEM_BY_ID.get(draw(0, [], false, 2300, undefined, undefined, at(2300)).id);
      assert.ok(!(passage?.kind === "reading" && (passage.long || passage.medium)));
    }
  });

  await check("the screens say what they do", () => {
    const html = element => renderToStaticMarkup(element);
    const noop = () => {};
    assert.match(html(createElement(SkipArticle, { onSkip: noop })), /多 4 喵力.*不扣分.*跳過文章/s);
    // The mode is entered from the main screen (chosen 2026-12-28).
    assert.match(html(createElement(BattleLobby, { progress: at(1300), at: NOW, onBrawl: noop, onReading: noop, onExam: noop })),
      /自由練習.*單字亂鬥.*閱讀模式.*模擬考/s);
    const shelves = html(createElement(Reading, { p: at(1300), at: NOW, onAnswer: noop, onFinish: noop, onLeave: noop, onAccent: noop, onStar: noop }));
    for (const shelf of R.SHELVES) assert.ok(shelves.includes(shelf.name) && shelves.includes(`+${shelf.gold}`));
  });
} finally {
  await server.close();
}
if (failures.length) {
  console.error(`\n${failures.length} checks failed: ${failures.join(", ")}`);
  process.exitCode = 1;
} else console.log("V2.27 checks passed");
