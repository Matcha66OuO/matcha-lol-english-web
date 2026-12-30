import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { initialProgress, parseProgress } = await server.ssrLoadModule("/src/engine/storage.ts");
  const engine = await server.ssrLoadModule("/src/engine/adaptiveEngine.ts");
  const { rankView, rankName } = await server.ssrLoadModule("/src/engine/rankSystem.ts");
  const { ITEM_BY_ID } = await server.ssrLoadModule("/src/data/wordBank.ts");
  if (process.argv[2]) {
    const raw = readFileSync(process.argv[2], "utf8");
    const saved = parseProgress(raw, false);
    assert.deepEqual(saved?.rank, JSON.parse(raw).rank);
    assert.equal(saved.mmr, JSON.parse(raw).mmr);
    console.log("Old save OK", saved.rank, saved.mmr);
  }
  let seed = 12345;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const { WORDS } = await server.ssrLoadModule("/src/data/wordBank.ts");
  const { reviewWeakPoint } = await server.ssrLoadModule("/src/engine/srsEngine.ts");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const word = WORDS.find(w => w.tier === 1);
  const id = word.id;
  const legacy = { ...initialProgress(), coins: 234, inventory: ["avatar-owl"], mmr: 1520 };
  delete legacy.abilities;
  delete legacy.weakPoints;
  delete legacy.masteredWeakPoints;
  legacy.rank.step = 15;
  legacy.items[id] = { wins: 1, total: 2, run: 0, srs: { due: 9000, interval: 1, ease: 2.5, reps: 1, reviews: 2 } };
  legacy.mistakes[id] = 0;
  const migrated = reload(legacy);
  for (const field of ["rank", "coins", "inventory", "items", "mistakes"]) assert.deepEqual(migrated[field], legacy[field]);
  assert.equal(migrated.weakPoints[id].due, 0);
  assert.deepEqual(Object.keys(migrated.abilities), ["vocab", "grammar", "reading", "listening", "paraphrase"]);
  for (const skill of Object.values(migrated.abilities)) {
    assert.equal(skill.rating, legacy.mmr);
    assert.equal(skill.cefr, "B1+");
    assert.equal(skill.toeic, "700–784");
  }

  let state = initialProgress();
  const q = engine.makeQuestion(word, "enZh");
  state = reload(engine.scorePractice(state, q, false, 1000));
  assert.ok(state.abilities.vocab.rating < 1000);
  assert.equal(state.abilities.grammar.rating, 1000);
  assert.equal(state.played, 0);
  let streak = initialProgress();
  for (let i = 0; i < 5; i++) {
    const before = streak.abilities.vocab.rating;
    streak = engine.scorePractice(streak, q, false, 1000 + i);
    assert.ok(before - streak.abilities.vocab.rating <= 42);
  }
  assert.deepEqual(state.weakPoints[id], { box: 0, due: 601000 });
  const review = (ok, at) => { state = reload({ ...state, ...reviewWeakPoint(state, id, ok, at) }); };
  for (const [box, days] of [[1, 1], [2, 3], [3, 30], [3, 90]]) {
    const before = state.weakPoints[id];
    review(true, before.due - 1);
    assert.deepEqual(state.weakPoints[id], before);
    review(true, before.due);
    const point = state.weakPoints[id];
    assert.equal(point.box, box);
    assert.ok(point.due > before.due + (days - 1) * 86400000 && point.due <= before.due + days * 86400000);
    assert.notEqual(new Date(point.due).toDateString(), new Date(before.due).toDateString());
    assert.equal(state.masteredWeakPoints, Number(box === 3));
  }
  const resetAt = state.weakPoints[id].due - 123;
  review(false, resetAt);
  assert.deepEqual(state.weakPoints[id], { box: 0, due: resetAt + 600000 });
  assert.equal(state.masteredWeakPoints, 1);

  const sample = [word, ...[1,2,3,6].map(t => WORDS.find(w => w.tier === t && w.id !== id))];
  const profile = { ...initialProgress(), weakPoints: { [id]: { due: 0, box: 0 } } };
  const select = (roll, form = 0, pool = sample) => engine.adaptivePool(pool, profile, "enZh", form, 100, roll).candidates[0];
  const mix = [0,0,0];
  for (let i=0; i<100; i++) {
    const item = select((i+.5)/100);
    mix[item.id === id ? 2 : item.tier - 1]++;
  }
  assert.deepEqual(mix, [75,10,15]);
  assert.equal(select(.1, 0, sample.slice(1)).tier, 1);
  assert.equal(select(.6, -2).tier, 1);
  assert.equal(select(.6, 3).tier, 2);
  assert.equal(select(.2, 0, [sample[2]]).tier, 2);
  profile.abilities.vocab = engine.seedAbilities(2700).vocab;
  assert.equal(select(.2).tier, 6);
  // Since V2.31 the rank decides what a ranked match asks, so give this one the rank to match.
  const ranked = engine.enqueue({ ...profile, rank: { step: 30, lp: 50, zeroLosses: 0, promo: null } }, { ...engine.DEFAULT_QUEUE, mode: "enZh" });
  const rankedQ = ranked.round.question;
  assert.equal(ITEM_BY_ID.get(rankedQ.id).tier, 6);
  const scored = reload(engine.scoreRanked(ranked, rankedQ.options.indexOf(rankedQ.answer), Date.now()));
  assert.ok(scored.abilities.vocab.rating > 2700);
  assert.equal(scored.abilities.reading.rating, 1000);
  console.log("Migration, independent Elo, adaptive mix and due-only SRS passed.");

  // Independently integrate the skill likelihood, including item difficulty.
  // The old ±100 rule cannot distinguish equally accurate answers at different levels.
  function skillEstimate(rows, overall) {
    let total = 0, weighted = 0;
    for (let theta=-200; theta<=3300; theta+=10) {
      let weight = Math.exp(-.5*((theta-overall)/620)**2);
      for (const row of rows) {
        const difficulty = engine.itemMmr(ITEM_BY_ID.get(row.id));
        const probability = .25+.73/(1+Math.exp((difficulty-theta)/185));
        weight *= row.correct ? probability : 1-probability;
      }
      total += weight;
      weighted += weight*theta;
    }
    const estimate = Math.max(100,Math.min(2800,Math.round(weighted/total)));
    return Math.round((2*overall + rows.length*estimate)/(2+rows.length));
  }

  function run(pattern, muted = false, escape = false) {
    let p = { ...initialProgress(), muted };
    p.active = engine.startPlacement(p);
    const modes = [], tiers = [];
    for (let i = 0; i < engine.PLACEMENT_LENGTH; i++) {
      if (escape && engine.requiresListening(p.active.question)) {
        p = engine.repairPlacementOverlap({ ...p, muted: true });
        assert.equal(p.active.answers.length, i);
      }
      p = parseProgress(JSON.stringify(p), false);
      const q = p.active.question;
      const item = ITEM_BY_ID.get(q.id);
      if (!i) assert.equal(item.tier, 1);
      modes.push(q.mode);
      tiers.push(item.tier);
      assert.ok(!item.passage?.groupId);
      if (p.active.probe >= 1210 || item.tier >= 3) assert.ok(["B2","C1"].includes(item.cefr));
      const right = q.options.indexOf(q.answer);
      const pick = pattern ? (pattern[i % pattern.length] === "1" ? right : (right + 1) % q.options.length) : Math.floor(Math.random()*q.options.length);
      p = engine.scorePlacement(p, pick, Date.now());
      p = engine.advancePlacement(p, Date.now());
    }
    assert.deepEqual(modes, engine.PLACEMENT_MODES.map(m => !p.muted ? m
      : m === "part2" ? "grammar" : m === "part34" ? "paraphrase" : m));
    assert.equal(engine.PLACEMENT_LENGTH, 10);
    if (!p.muted) for (const key of engine.abilities)
      assert.ok(modes.some(m => engine.abilityFor(m) === key));
    assert.ok(Object.values(p.abilities).every(skill => skill.toeic && skill.cefr && Number.isFinite(skill.rating)));
    const wins = p.placements[0].answers.filter(a => a.correct).length;
    for (const [key, skill] of Object.entries(p.abilities)) {
      const evidence = p.placements[0].answers.filter(a => engine.abilityFor(a.mode) === key);
      assert.ok(skill.rating >= 100 && skill.rating <= 2800);
      if (wins > 0 && wins < 10) assert.equal(skill.rating, skillEstimate(evidence,p.mmr));
      assert.deepEqual(reload(p).abilities[key], skill);
      if (!wins) assert.equal(skill.rating, 100);
      if (wins === 10 && evidence.length) assert.equal(skill.rating, 2800);
    }
    assert.deepEqual(reload(p).placements, p.placements);
    if (wins === 10) {
      assert.equal(p.rank.step, 30);
      assert.deepEqual(tiers.slice(-2), [6,6]);
    }
    return { wins, rank: rankName(rankView(p.rank)), tiers: tiers.join(" ") };
  }
  console.table([null, "1010101010", "1101101101", "1111111111"].map(pattern => {
    const result = run(pattern);
    if (!pattern) assert.ok(result.wins <= 5);
    return result;
  }));
  run("0000000000");
  run("1110001100");
  for (const pattern of ["1111110000","0000111111","1111111111"]) {
    run(pattern, true);
    run(pattern, false, true);
  }
} finally {
  await server.close();
}
