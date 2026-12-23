import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { initialProgress, parseProgress } = await server.ssrLoadModule("/src/engine/storage.ts");
  const { enqueue, matchLength, scoreRanked, settleDuel, milestones } = await server.ssrLoadModule("/src/engine/adaptiveEngine.ts");
  const { duelPoints, duelScores } = await server.ssrLoadModule("/src/engine/duel.ts");
  const reload = state => {
    const parsed = parseProgress(JSON.stringify(state), false);
    assert.ok(parsed);
    return parsed;
  };
  const old = initialProgress();
  delete old.duelLength;
  delete old.preferredOpponent;
  delete old.matchRun.length;
  delete old.duelStats;
  old.achievements = { "correct-100": 1234 };
  const restored = reload(old);
  assert.equal(matchLength(restored), 7);
  assert.equal(restored.preferredOpponent, "");
  assert.equal(restored.achievements["correct-100"], 1234);
  assert.equal(restored.duelStats.matches, 0);

  const rank = { step: 11, lp: 50, zeroLosses: 0, promo: null };
  function play(length, correct) {
    let p = enqueue({ ...initialProgress(), rank, duelLength: length, preferredOpponent: "final-990" });
    for (let index = 0; index < length; index++) {
      const q = p.round.question;
      const now = Date.now();
      p.round.startedAt = now - 350;
      p = reload(scoreRanked(p, q.options.findIndex(option => (option === q.answer) === correct), now));
      assert.deepEqual(p.rank, rank);
      assert.equal(p.matchRun.answers.length, index + 1);
      assert.equal(matchLength(p), length);
      assert.equal(p.matchRun.opponentId, "final-990");
      if (index + 1 < length)
        p = enqueue({ ...p, preferredOpponent: "coffee", duelLength: length === 5 ? 7 : 5 });
    }
    assert.ok(p.matchRun.pendingLp);
    assert.equal(p.duelStats.matches, 1);
    return p;
  }
  for (const length of [5, 7]) {
    const victory = play(length, true);
    const defeat = play(length, false);
    // Keep the loss fixture deterministic even if all AI rolls missed.
    for (let i = 0; duelScores(defeat).ai === 0; i++) defeat.matchRun.nonce = String(i);
    const draw = { ...defeat, matchRun: { ...defeat.matchRun, opponentId: "lost-minion" } };
    for (let i = 0; i < 5000 && duelScores(draw).ai !== 0; i++) draw.matchRun.nonce = String(i);
    assert.equal(duelScores(draw).ai, 0);
    assert.deepEqual(settleDuel(draw).rank, rank);
    const won = reload(settleDuel(victory));
    assert.ok(won.rank.lp > rank.lp);
    assert.ok(won.achievements["five-streak"]);
    assert.ok(won.duelStats.bossWins.includes("final-990"));
    assert.equal(settleDuel(won), won);
    assert.equal(duelPoints(true, 0, length - 1, 1, "grammar", undefined, false, length), 400);
    const lost = settleDuel({ ...defeat, pendingDailyLp: 15 });
    assert.ok(lost.rank.lp < rank.lp);
    assert.equal(lost.pendingDailyLp, 15);
    // A legacy run banked +19 LP before updating to the new engine.
    const legacy = structuredClone(defeat);
    legacy.rank.lp += 19;
    legacy.matchRun.answers[0].delta = 19;
    assert.deepEqual(settleDuel(reload(legacy)).rank, lost.rank);
    assert.equal(lost.matchRun.answers.reduce((sum, a) => sum + a.delta, 0), lost.rank.lp - rank.lp);
    const protectedLoss = settleDuel({ ...defeat, rank: { ...rank, lp: 0, zeroLosses: 1 }, demotionShield: 1 });
    assert.equal(protectedLoss.rank.step, rank.step);
    assert.equal(protectedLoss.demotionShield, 0);
    assert.equal(protectedLoss.pendingDailyLp, 0);
    let series = settleDuel({ ...victory, rank: { ...rank, lp: 95 } }).rank;
    assert.ok(series.promo);
    series = reload(settleDuel({ ...defeat, rank: series })).rank;
    series = reload(settleDuel({ ...victory, rank: series })).rank;
    const promoted = settleDuel({ ...victory, rank: series });
    assert.equal(promoted.rank.step, 12);
    assert.ok(promoted.achievements["promo-comeback"]);
  }
  const mastered = { ...restored, rank: { ...rank, step: 24 }, mistakes: {},
    grammarCats: Object.fromEntries(Object.keys(restored.grammarCats).map(cat => [cat, { wins: 4, total: 5 }])) };
  const updated = milestones({ ...restored, mistakes: { g621: 1 } }, mastered, 5678);
  for (const id of ["clear-book", "grammar-80", "gold", "platinum", "diamond"])
    assert.equal(updated.achievements[id], 5678);
  console.log("Duel settlement, saved progress and achievements passed.");
} finally {
  await server.close();
}
