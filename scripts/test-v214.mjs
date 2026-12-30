// V2.14: daily campaign, placement rewards paid out by playing, chosen
// exchanges, a bank that stops repeating itself, and saves from V2.13.
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = file => server.ssrLoadModule("/src/" + file + ".ts");
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage");
  const engine = await load("engine/adaptiveEngine");
  const { campaign, creditCampaign, reviewSet, dueTomorrow, CAMPAIGN_GOLD, CAMPAIGN_REVIEWS } = await load("engine/campaign");
  const { scorePractice } = engine;
  const { mistakeMode } = await load("engine/practice");
  const { rankRewards, roadStep, nextReward, peakStep } = await load("engine/rankRewards");
  const { unlockedCollectibles, CHEST_COST } = await load("engine/duel");
  const { localDay } = await load("engine/activity");
  const { goodsLeft, buy, PRICE } = await load("engine/shop");
  const { testerReport } = await load("engine/testerReport");
  const { mergeSaves } = await load("services/saveMerge");
  const { ITEM_BY_ID, WORDS } = await load("data/wordBank");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const DAY = 86400000;
  let clock = new Date(2026, 11, 26, 20).getTime(), seed = 11;
  Date.now = () => clock;
  Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
  const right = q => q.options.indexOf(q.answer);
  const wrong = q => q.options.findIndex(o => o !== q.answer);
  function place(correct) {
    let p = initialProgress();
    p.active = engine.startPlacement(p);
    for (let i = 0; p.active; i++) {
      clock += 15000;
      const q = p.active.question;
      p = engine.advancePlacement(engine.scorePlacement(p, correct(i) ? right(q) : wrong(q), clock), clock);
    }
    return p;
  }
  function match(p, correct = () => true, seen) {
    p = engine.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    for (let i = 0; i < 7; i++) {
      if (i) p = engine.enqueue(p);
      const q = p.round.question;
      if (q.tag !== "review") seen?.push(q.id);
      clock += 15000;
      p = engine.startRankedClock(p, clock - 9000);
      p = engine.scoreRanked(p, correct(i) ? right(q) : wrong(q), clock);
    }
    return creditCampaign(engine.settleDuel(p), clock);
  }

  // --- Placement gives the rank; its rewards arrive by winning -----------
  let p = place(i => i % 4 !== 1);
  assert.ok(p.rank.step >= 8, `placed at ${p.rank.step}`);
  assert.equal(p.coins, CHEST_COST);
  const held = () => rankRewards.filter(r => r.test(p)).length;
  const start = held();
  const skipped = rankRewards.filter(r => r.step <= peakStep(p)).length;
  assert.ok(start < skipped);
  assert.equal(nextReward(p).owed, true);
  p = reload(p);
  const before = held();
  p = match(p);
  assert.equal(p.duelStats.wins, 1);
  assert.equal(held(), before + 1, "a win hands over exactly one owed tier");
  const lost = match(p, () => false);
  assert.equal(roadStep(lost), roadStep(p), "a loss hands over none");
  for (let i = 0; i < 12; i++) p = match(p);
  assert.equal(held(), rankRewards.filter(r => r.step <= peakStep(p)).length, "the backlog clears");

  // --- Saves written before V2.14 keep every reward they had -------------
  const old = { ...initialProgress(), played: 300, rank: { ...initialProgress().rank, step: 17 }, peakStep: 17 };
  delete old.roadStep;
  delete old.quests.duels;
  for (const save of [reload(old), await decodeSaveCode(await encodeSaveCode(old)), mergeSaves(initialProgress(), old), mergeSaves(old, initialProgress())])
    assert.equal(roadStep(save), 17);
  assert.equal(reload(p).roadStep, p.roadStep);

  // --- Campaign: review, then a match, paid once a day -------------------
  p = place(i => i % 2 === 0);
  assert.equal(campaign(p, clock).step, "battle", "nothing carried over: straight to the match");
  assert.ok(dueTomorrow(p, clock) > 0);
  clock += DAY;
  p = { ...p, matchRun: { answers: [], firstWinBonus: 0 } };
  const ids = reviewSet(p, clock);
  assert.equal(ids.length, CAMPAIGN_REVIEWS);
  assert.deepEqual([campaign(p, clock).step, campaign(p, clock).goal], ["review", 5]);
  for (const [i, id] of ids.entries()) {
    const item = ITEM_BY_ID.get(id);
    const q = engine.tagged(engine.makeQuestion(item, mistakeMode(item, p)), p);
    assert.equal(q.tag, "review");
    clock += 9000;
    p = creditCampaign(scorePractice(p, q, i % 2 === 0, clock, 0), clock);
    assert.equal(campaign(p, clock).reviews, i + 1, "a miss still counts as reviewed");
  }
  assert.deepEqual([campaign(p, clock).step, campaign(p, clock).credited], ["battle", false]);
  const unpaid = p.coins;
  p = match(p, i => i > 2);
  assert.deepEqual([campaign(p, clock).step, campaign(p, clock).credited], ["done", true]);
  assert.ok(p.coins >= unpaid + CAMPAIGN_GOLD);
  assert.equal(creditCampaign(p, clock), p, "paid once");
  p = reload(p);
  assert.equal(campaign(p, clock).credited, true);
  assert.equal(creditCampaign(mergeSaves(p, reload(p)), clock).coins, p.coins, "a sync does not pay again");
  // Misses made after the warm-up do not reopen it today.
  assert.equal(campaign(p, clock).step, "done");
  assert.notEqual(campaign(p, clock + DAY).step, "done");
  // Muted players are never sent to a listening question.
  assert.ok(reviewSet({ ...p, muted: true }, clock + DAY).every(id => {
    const item = ITEM_BY_ID.get(id);
    return !item.part2 && item.passage?.kind !== "listening";
  }));

  // --- Shop: V2.43 sells what is on the shelf; the exchange is gone ---------
  const target = goodsLeft(p).find(i => i.rarity === "稀有" && !i.fresh);
  const cost = PRICE[target.rarity];
  const shelf = { ...p, shop: { day: localDay(clock), items: [target.id], spent: 0 } };
  const poor = { ...shelf, coins: cost - 1 };
  assert.equal(buy(poor, target.id, clock), poor);
  const bought = buy({ ...shelf, coins: cost }, target.id, clock);
  assert.equal(bought.coins, 0);
  assert.ok(unlockedCollectibles(reload(bought)).some(i => i.id === target.id));
  assert.equal(buy(bought, target.id, clock), bought, "no second purchase");
  assert.ok(!goodsLeft(p).some(i => i.id === "avatar-rank-challenger"), "rank rewards cannot be bought");

  // --- Selection: a month of play barely repeats --------------------------
  for (const share of [.45, .75]) {
    p = place(() => Math.random() < share);
    const seen = [];
    for (let day = 0; day < 12; day++) {
      clock += DAY;
      for (let i = 0; i < 3; i++) p = match(p, () => Math.random() < share, seen);
    }
    const repeats = 1 - new Set(seen).size / seen.length;
    assert.ok(repeats < .08, `${share}: ${Math.round(repeats * 100)}% repeats`);
  }
  // Common words are easier than rare ones of the same level.
  const tier = WORDS.filter(w => w.tier === 3 && w.frequency);
  const rate = pool => pool.reduce((sum, w) => sum + engine.itemMmr(w), 0) / pool.length;
  tier.sort((a, b) => b.frequency - a.frequency);
  assert.ok(rate(tier.slice(0, 50)) < rate(tier.slice(-50)));

  // --- Tester report ------------------------------------------------------
  const report = testerReport(p, { feel: "剛剛好", realScore: 650, note: "ok" }, clock);
  assert.equal(report.realScore, 650);
  assert.equal(Object.keys(report.items).length, Object.values(p.items).filter(i => i.total).length);
  assert.ok(JSON.stringify(report).length < 60000);
  console.log("Campaign, reward pacing, shop, variety, old saves and tester report passed.");
} finally {
  await server.close();
}
