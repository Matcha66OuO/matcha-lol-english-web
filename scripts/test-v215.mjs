// V2.15: gentler difficulty, ten-question placement, exam-length sets,
// free chests, animated frames and collection sets.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}.ts`);
try {
  const e = await load("engine/adaptiveEngine");
  const { initialProgress, parseProgress } = await load("engine/storage");
  const { ITEM_BY_ID, READS_ITEMS } = await load("data/wordBank");
  const { rankFromMmr } = await load("engine/rankSystem");
  const { predictedScore } = await load("engine/predictedScore");
  const { draw } = await load("engine/practice");
  const { COLLECTIBLES, chestPool, unlockedCollectibles } = await load("engine/duel");
  const { buy } = await load("engine/shop");
  const { SETS, setDone, newSets } = await load("engine/sets");
  const { dailyChest, openDailyChest, DAILY_CHEST_CLAIM } = await load("engine/gifts");
  const { creditCampaign, CAMPAIGN_GOLD } = await load("engine/campaign");
  const { weekKey } = await load("engine/weekly");
  const { BOSS_GOLD, BOSS_HP, openBossChest, startBoss } = await load("engine/boss");
  const { localDay } = await load("engine/activity");
  const { mergeSaves } = await load("services/saveMerge");
  const reload = p => parseProgress(JSON.stringify(p), false);
  let seed = 7, clock = new Date(2026, 11, 28, 10).getTime();
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  Date.now = () => clock;
  const mean = values => values.reduce((a, b) => a + Number(b), 0) / values.length;
  const choose = (theta, q) => {
    const ok = Math.random() < .25 + .73 / (1 + Math.exp((e.itemMmr(ITEM_BY_ID.get(q.id)) - theta) / 185));
    return [ok, q.options.findIndex(option => (option === q.answer) === ok)];
  };
  const at = rating => ({ ...initialProgress(), mmr: rating, rank: rankFromMmr(rating), abilities: e.seedAbilities(rating) });
  function play(p, theta, matches, seen = () => {}) {
    const results = [];
    for (let m = 0; m < matches; m++) {
      p = e.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
      const row = [];
      for (let i = 0; i < 7; i++) {
        if (i) p = e.enqueue(p);
        seen(p.round.question, p, i);
        const [ok, option] = choose(theta, p.round.question);
        p = e.scoreRanked(e.startRankedClock(p, clock), option, clock += 15000);
        row.push(ok);
      }
      p = e.settleDuel(p);
      results.push(row);
    }
    return [p, results];
  }

  // --- Placement ---------------------------------------------------------
  assert.equal(e.PLACEMENT_LENGTH, 10);
  assert.ok(["enZh", "grammar", "enZh"].every((mode, i) => e.PLACEMENT_MODES[i] === mode), "short items open the run");
  for (const prior of [undefined, ...e.SELF_LEVELS.map(level => level.rating)]) {
    const run = e.startPlacement(initialProgress(), prior);
    assert.ok(e.itemMmr(ITEM_BY_ID.get(run.question.id)) <= Math.max(900, (prior ?? 0) + 40), "the first question sits below the stated level");
    assert.deepEqual(reload({ ...initialProgress(), active: run }).active, run);
  }
  // A wrong self-report must not decide the result.
  for (const [theta, prior] of [[700, 1500], [1500, 950], [1900, 950]]) {
    const errors = [];
    for (let i = 0; i < 40; i++) {
      let p = initialProgress();
      p.active = e.startPlacement(p, prior);
      while (p.active) p = e.advancePlacement(e.scorePlacement(p, choose(theta, p.active.question)[1], clock += 9000), clock);
      errors.push(p.mmr - theta);
    }
    assert.ok(Math.abs(mean(errors)) < Math.abs(prior - theta) * .6, `${theta} said ${prior}: off by ${Math.round(mean(errors))}`);
  }
  // Saves from the fifteen-question placement, finished or half way, survive.
  let old = initialProgress();
  old.active = e.startPlacement(old);
  while (old.active) old = e.advancePlacement(e.scorePlacement(old, 0, clock += 9000), clock);
  const extra = [...ITEM_BY_ID.values()].filter(item => item.tier === 2 && !item.part && !item.passage && !item.part2 && !item.paraphrase && !item.wordSkill)
    .slice(0, 5).map(item => ({ ...old.placements[0].answers[0], id: item.id, mode: "zhEn" }));
  const fifteen = { ...old, placements: [{ ...old.placements[0], answers: [...old.placements[0].answers, ...extra] }] };
  assert.equal(reload(fifteen).placements[0].answers.length, 15);
  const running = e.startPlacement(initialProgress());
  const midway = { ...initialProgress(), active: { ...running, answers: fifteen.placements[0].answers.slice(0, 12).filter(a => a.id !== running.question.id) } };
  assert.ok(reload(midway).active, "a run past ten answers is kept");
  const finished = e.advancePlacement(e.scorePlacement(reload(midway), 0, clock += 9000), clock);
  assert.equal(finished.active, null);
  assert.equal(finished.placements.length, 1);
  assert.ok(reload(finished).placements.length === 1);

  // --- Difficulty --------------------------------------------------------
  assert.ok(e.cushion(1200, -2) > e.cushion(1200, 0) && e.cushion(1200, -3) > e.cushion(1200, -2));
  assert.ok(e.cushion(1200, 3) < e.cushion(1200, 0));
  for (const [theta, believed] of [[800, 1400], [1400, 2000]]) {
    const late = [];
    for (let i = 0; i < 14; i++) late.push(...play(at(believed), theta, 7)[1].slice(3).flat());
    const rate = mean(late);
    assert.ok(rate > .58 && rate < .88, `${theta} believed ${believed}: ${Math.round(rate * 100)}% in matches 4-7`);
  }
  // Since V2.31 someone placed too low keeps the questions of the rank shown,
  // answers nearly all of them and climbs, instead of being served harder ones.
  {
    const runs = Array.from({ length: 14 }, () => play(at(1100), 1700, 7));
    assert.ok(mean(runs.flatMap(([, rows]) => rows.slice(3).flat())) > .88);
    const { rank: { step, lp } } = at(1100);
    const climbed = mean(runs.map(([p]) => p.rank.step + p.rank.lp / 100)) - step - lp / 100;
    assert.ok(climbed > 1.8, `seven matches climbed ${climbed.toFixed(1)} divisions`);
  }
  // Two misses in a row, even across matches, bring an easier question.
  {
    const gaps = { before: [], after: [] };
    for (let i = 0; i < 60; i++) {
      let p = play(at(1400), 1400, 1)[0];
      p = e.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
      gaps.before.push(e.itemMmr(ITEM_BY_ID.get(p.round.question.id)));
      const missed = p.history.map((entry, index) => index < 3 ? { ...entry, correct: false } : entry);
      p = e.enqueue({ ...p, history: missed, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
      gaps.after.push(e.itemMmr(ITEM_BY_ID.get(p.round.question.id)));
    }
    assert.ok(mean(gaps.after) < mean(gaps.before) - 120, "a losing streak eases the next question");
  }

  // --- Exam-length sets ---------------------------------------------------
  const long = [...ITEM_BY_ID.values()].filter(item => item.passage?.long && !READS_ITEMS.includes(item));
  assert.equal(long.length, 60);
  assert.equal(e.longUnlocked(at(1700)), predictedScore(at(1700).abilities).total >= 850);
  for (const [rating, expected] of [[1000, false], [1600, false], [2100, true], [2500, true]]) {
    let sets = 0, matches = 0;
    for (let i = 0; i < 6; i++) {
      let run = [];
      play(at(rating), rating, 10, (q, p, slot) => {
        const passage = ITEM_BY_ID.get(q.id).passage;
        if (!passage?.long) { assert.ok(!run.length || run.length === 3, "a long set is never interrupted"); run = []; return; }
        if (passage.questionIndex === 1) { sets++; run = []; assert.ok(slot <= 4, "a long set always fits in the match"); }
        run.push(q.id);
        assert.equal(run.length, passage.questionIndex);
      });
      matches += 10;
    }
    assert.equal(sets > 0, expected, `${rating}: ${sets} long sets`);
    if (expected) assert.ok(sets / matches > .15 && sets / matches < .5, `${sets} sets in ${matches} matches`);
  }
  for (let i = 0; i < 300; i++) {
    assert.ok(!ITEM_BY_ID.get(draw(i % 2 ? 3 : 4, [], false, 1000, undefined, undefined, at(1000)).id).passage?.long);
  }
  const reading = long.find(item => item.passage.kind === "reading" && item.passage.questionIndex === 1);
  assert.ok(e.rankTimeLimit(e.makeQuestion(reading, "reading7")) >= 105_000);
  // Every question of the set defers its verdict until the last one.
  {
    let p = at(2300);
    p = e.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    p = { ...p, recent: [reading.id, ...p.recent.slice(1)], round: { ...p.round, question: e.makeQuestion(reading, "reading7") } };
    for (let index = 1; index <= 3; index++) {
      assert.equal(ITEM_BY_ID.get(p.round.question.id).passage.questionIndex, index);
      assert.equal(e.setVerdictPending(p), index > 1);
      p = reload(e.scoreRanked(p, 0, clock += 9000));
      assert.equal(e.setVerdictPending(p), index < 3);
      p = e.enqueue(p);
    }
  }

  // --- Free chests ---------------------------------------------------------
  const today = localDay(clock);
  const ready = p => creditCampaign({ ...p, quests: { date: today, bestCombo: 0, reviews: 0, claimed: [], duels: 1 } }, clock);
  const base = { ...initialProgress(), coins: 0 };
  assert.equal(openDailyChest(base, clock), base, "nothing to open before the campaign");
  const credited = ready(base);
  assert.equal(credited.coins, CAMPAIGN_GOLD);
  assert.ok(dailyChest(credited, clock).ready);
  const opened = openDailyChest(credited, clock);
  assert.ok(opened.coins > credited.coins || opened.inventory.length > (credited.inventory ?? []).length);
  assert.equal(openDailyChest(opened, clock), opened, "once a day");
  assert.deepEqual(reload(opened).quests.claimed, opened.quests.claimed);
  assert.ok(opened.quests.claimed.includes(DAILY_CHEST_CLAIM));
  assert.deepEqual(openDailyChest(reload(credited), clock).inventory ?? [], opened.inventory ?? [], "a reload cannot reroll");
  const merged = mergeSaves(opened, credited);
  assert.equal(openDailyChest(merged, clock), merged, "a synced device cannot open it again");
  let items = 0, coins = 0;
  for (let i = 0; i < 2000; i++) {
    const p = { ...credited, placements: [], giftSeed: i, inventory: [] };
    const next = openDailyChest(p, clock);
    items += next.inventory.length;
    coins += next.coins - p.coins;
  }
  assert.ok(items / 2000 > .12 && items / 2000 < .18, `item rate ${items / 2000}`);
  assert.ok(coins / 2000 > 35 && coins / 2000 < 52, `coins ${coins / 2000}`);
  {
    const week = e.enqueue({ ...base, weekly: undefined });
    const key = weekKey(clock);
    // V2.20: the weekly chest now comes from beating the weekly boss.
    const started = startBoss({ ...week, boss: undefined }, clock);
    const full = { ...started, boss: { ...started.boss, hurt: BOSS_HP, chests: [{ key, id: started.boss.id }] } };
    const prize = openBossChest(full, clock);
    assert.equal(prize.coins - full.coins, BOSS_GOLD);
    const won = COLLECTIBLES.find(item => prize.inventory.includes(item.id) && !(full.inventory ?? []).includes(item.id));
    assert.ok(won && won.rarity !== "普通" && !won.limited);
    assert.equal(openBossChest(prize, clock), prize);
    const collector = { ...full, inventory: COLLECTIBLES.filter(item => !item.limited).map(item => item.id) };
    assert.ok(openBossChest(collector, clock).coins - collector.coins > BOSS_GOLD, "a full collection still gets paid");
  }

  // --- Frames and sets ------------------------------------------------------
  const chestItems = new Set(chestPool(initialProgress()).map(item => item.id));
  for (const set of SETS) {
    assert.ok(set.items.every(id => chestItems.has(id)), `${set.id}: every piece must be obtainable from a chest`);
    assert.ok(COLLECTIBLES.some(item => item.id === set.frame && item.limited && item.kind === "frame"));
    const last = COLLECTIBLES.find(item => item.id === set.items.at(-1));
    const almost = { ...initialProgress(), coins: 5000, inventory: set.items.slice(0, -1), shop: { day: "2099-1-1", items: [last.id], spent: 0 } };
    assert.ok(!setDone(almost, set.frame));
    const done = buy(almost, last.id);
    assert.deepEqual(newSets(almost, done).map(entry => entry.id), [set.id]);
    assert.ok(unlockedCollectibles(done).some(item => item.id === set.frame));
    const worn = { ...done, equipped: { ...done.equipped, title: "title-rookie", frame: set.frame, badges: [] } };
    assert.equal(reload(worn).equipped.frame, set.frame);
  }
  assert.equal(COLLECTIBLES.filter(item => item.kind === "frame").length, 54, "28, three from Matcha's levels (V2.19), twelve from the weekly bosses (V2.20), one from the reading mode (V2.27) four from the modes (V2.33), one for the hardest goals (V2.35), four from the daily shop (V2.43) and one from the last boss (V2.48)");

  // The lobby shows what the player wears, not only the rank.
  const { BattleLobby } = await server.ssrLoadModule("/src/views/BattleLobby.tsx");
  const dressed = { ...initialProgress(), playerName: "Tester", played: 20 };
  dressed.equipped = { ...dressed.equipped, avatar: "avatar-fox", frame: "frame-set-forest" };
  const lobby = renderToStaticMarkup(createElement(BattleLobby, { progress: dressed, at: Date.now() }));
  const hero = lobby.slice(lobby.indexOf('class="today-rank"'), lobby.indexOf("today-crest"));
  assert.match(hero, /data-frame="frame-set-forest"/);
  assert.ok(hero.includes(COLLECTIBLES.find(item => item.id === "avatar-fox").name) && hero.includes("Tester"));
  console.log("V2.15 difficulty, placement, long sets, chests, frames and sets passed.");
} finally { await server.close(); }
