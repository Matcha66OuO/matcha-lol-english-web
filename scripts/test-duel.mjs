import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
  const { duelPoints, duelScores, COLLECTIBLES } = await server.ssrLoadModule("/src/engine/duel.ts");
  const { AvatarSkin } = await server.ssrLoadModule("/src/components/AvatarSkin.tsx");
  const avatars = COLLECTIBLES.filter(c => c.kind === "avatar");
  const gallery = renderToStaticMarkup([...avatars, avatars[0]].map(({ id }, i) =>
    createElement(AvatarSkin, { key: i, id, size: 112 })));
  const ids = [...gallery.matchAll(/Gradient id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= avatars.length + 1);
  const clips = [...gallery.matchAll(/<clipPath id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(clips.length, avatars.length + 1);
  assert.equal(new Set([...ids, ...clips]).size, ids.length + clips.length);
  for (const [, attr, ref] of gallery.matchAll(/([\w-]+)="url\(#([^)]+)\)"/g)) {
    assert.ok((attr === "clip-path" ? clips : ids).includes(ref), ref);
  }
  // Drawn as shapes, or since V2.45 as one picture. Every avatar has to match one of the two.
  const illustrations = [...gallery.matchAll(/(?:<g stroke="#10172e"[^>]+>|(?=<image href=))(.*?)<g fill="none" stroke="url/g)]
    .map(match => match[1].replaceAll(/url\(#[^)]+\)/g, "paint"));
  assert.equal(new Set(illustrations).size, avatars.length);
  console.log(avatars.length, "unique avatar illustrations and scoped gradients passed.");
  const reload = state => {
    const parsed = parseProgress(JSON.stringify(state), false);
    assert.ok(parsed);
    return parsed;
  };
  const { previewCards } = await server.ssrLoadModule("/src/engine/customCards.ts");
  const { draw } = await server.ssrLoadModule("/src/engine/practice.ts");
  const { requiresListening, repairPlacementOverlap, startPlacement } = await server.ssrLoadModule("/src/engine/adaptiveEngine.ts");
  const preview = previewCards('#separator:tab\nhello\t你好\tHi!\nHello，您好\n"tea","茶","Tea, please."\nword，單字\nbroken', []);
  assert.deepEqual([preview.added.length, preview.duplicates, preview.errors], [3,1,1]);
  assert.equal(preview.added[1].example, "Tea, please.");
  const practice = reload({ ...initialProgress(), playerName: "茶茶", customCards: preview.added });
  assert.deepEqual(practice.customCards, preview.added);
  assert.equal(practice.playerName, "茶茶");
  for (let source = 0; source <= 5; source++) {
    const question = draw(source, practice.customCards, true);
    assert.equal(requiresListening(question), false);
    assert.equal(new Set(question.options).size, 4);
    assert.ok(question.options.includes(question.answer));
  }
  assert.equal(draw(5, [], true), null);
  for (const mode of ["part2","part34"]) {
    const listening = enqueue(practice, { ...practice.queue, mode, difficulty: 4 });
    assert.equal(listening.round.question.mode, mode);
    const muted = repairPlacementOverlap({ ...listening, muted: true });
    for (const key of ["rank","mmr","streak","played","duelStats","matchRun","achievements"])
      assert.deepEqual(muted[key], listening[key]);
    assert.equal(requiresListening(muted.round.question), false);
    assert.equal(requiresListening(reload({ ...listening, muted: true }).round.question), false);
    assert.equal(requiresListening(enqueue(muted).round.question), false);
    assert.equal(requiresListening(startPlacement(muted).question), false);
  }
  const { radarStats, weakDrills, claimReward, rewardFor } = await server.ssrLoadModule("/src/engine/profile.ts");
  const bank = await server.ssrLoadModule("/src/data/wordBank.ts");
  const samples = [bank.WORDS, bank.GRAMMAR_ITEMS, bank.WORD_SKILL_ITEMS, bank.PART2_ITEMS,
    bank.LISTENING34_ITEMS, bank.READING7_ITEMS, bank.PARAPHRASE_ITEMS].map(pool=>pool[0]);
  {
    const { getDeck, deckOverview, reviewCard } = await server.ssrLoadModule("/src/engine/srsEngine.ts");
    const { LEGACY_ITEMS } = await server.ssrLoadModule("/src/data/legacyWordBank.ts");
    const legacy = LEGACY_ITEMS[0];
    const allowed = new Set([...bank.WORDS, legacy].map(item => item.id));
    const now = Date.now();
    let state = { ...practice, bookmarks: [legacy.id], customCards: [...practice.customCards,
      { word: "skip", meaning: "略過", example: "I ____." }] };
    for (const item of samples.slice(1)) state = reviewCard(state, item.id, 1, now);
    state = reload(state);
    for (const filter of ["auto", ...bank.TIERS]) {
      const deck = getDeck(state, filter, now);
      assert.ok(deck.length);
      for (const card of deck) {
        assert.ok(allowed.has(card.id) || (card.custom && practice.customCards.some(c => c.word === card.term)));
        assert.doesNotMatch([card.term, card.zh, card.exampleEn, card.exampleZh, card.tip].join(" "), /____/);
      }
    }
    const deck = getDeck(state, "auto", now);
    assert.ok(deck.some(item => item.id === legacy.id));
    const tea = deck.find(item => item.custom && item.term === "tea");
    assert.deepEqual([tea.zh, tea.exampleEn], ["茶", "Tea, please."]);
    state = reload(reviewCard(reviewCard(state, samples[1].id, 4, now), tea.id, 4, now));
    assert.ok(state.items[samples[1].id].srs.due > now);
    const overview = deckOverview(state, "auto", now);
    assert.equal(overview.scheduled, 1);
    assert.equal(overview.deck.length, deck.length - 1);
    assert.equal(getDeck(state, "auto", now + 86400000).find(c => c.id === tea.id).srs.reviews, 1);
    console.log("Vocabulary deck, legacy bookmarks and custom SRS round trip passed.");
  }
  const report = initialProgress();
  assert.ok(radarStats(report).every(a=>a.total===0));
  samples.forEach(({id},i)=>{report.items[id]={total:1,wins:Number(i!==1 && i!==6),run:0};});
  report.grammarCats[samples[1].zh]={wins:0,total:1};
  const axes=radarStats(report);
  assert.deepEqual(axes.map(a=>a.total),[1,2,2,1,1,0]);
  assert.deepEqual(axes.map(a=>a.score),[100,50,100,100,0,0]);
  const drills=weakDrills(report,axes);
  assert.deepEqual(drills.map(d=>d.source),[2,6]);
  for (const {source,cat} of drills) {
    const question=draw(source,[],false,1000,undefined,cat && `文法：${cat}`);
    if (source===2) assert.equal(bank.ITEM_BY_ID.get(question.id).zh,samples[1].zh);
    else assert.equal(question.mode,"paraphrase");
  }
  const old = initialProgress();
  delete old.claimed;
  delete old.playerName;
  delete old.customCards;
  delete old.muted;
  assert.equal(reload(old).playerName, "Matcha");
  assert.deepEqual(reload(old).customCards, []);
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
  assert.deepEqual(restored.claimed,["correct-100"]);
  assert.equal(claimReward(restored,"correct-100"),restored);
  assert.equal(claimReward(restored,"lightning"),restored);
  const earned=milestones(restored,{...restored,customCards:Array.from({length:10},(_,i)=>({word:"tea"+i,meaning:"茶"}))},12345);
  assert.equal(earned.coins,restored.coins);
  assert.equal(earned.achievements["deck-10"],12345);
  const claimed=reload(claimReward(reload(earned),"deck-10"));
  assert.equal(claimed.coins,restored.coins+rewardFor("deck-10"));
  assert.equal(claimReward(claimed,"deck-10"),claimed);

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
    assert.ok(victory.achievements["fast-answer"]);
    assert.equal(victory.achievements.lightning, undefined);
    assert.equal(radarStats(victory)[5].total,length);
    assert.equal(victory.history[0].responseMs,350);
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
    assert.equal(duelPoints(true, 0, length - 1, 1, "grammar", undefined, false, length), 216);
    assert.equal(duelPoints(true, 20000, length - 1, 1, "grammar", undefined, false, length), 200);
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
