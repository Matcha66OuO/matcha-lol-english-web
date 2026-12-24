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
  function run(pattern, muted = false, escape = false) {
    let p = { ...initialProgress(), muted };
    p.active = engine.startPlacement(p);
    const modes = [], tiers = [];
    for (let i = 0; i < 10; i++) {
      if (escape && engine.requiresListening(p.active.question)) {
        p = engine.repairPlacementOverlap({ ...p, muted: true });
        assert.equal(p.active.answers.length, i);
      }
      p = parseProgress(JSON.stringify(p), false);
      const q = p.active.question;
      const item = ITEM_BY_ID.get(q.id);
      modes.push(q.mode);
      tiers.push(item.tier);
      assert.ok(!item.passage?.groupId);
      if (p.active.probe >= 1210 || item.tier >= 3) assert.ok(["B2","C1"].includes(item.cefr));
      const right = q.options.indexOf(q.answer);
      const pick = pattern ? (pattern[i] === "1" ? right : (right + 1) % 4) : Math.floor(Math.random()*4);
      p = engine.scorePlacement(p, pick, Date.now());
      p = engine.advancePlacement(p, Date.now());
    }
    assert.deepEqual(modes, ["enZh","grammar",p.muted ? "grammar" : "part2","wordSkill","reading7",
      "paraphrase","zhEn",p.muted ? "paraphrase" : "part34","cloze","reading7"]);
    const wins = p.placements[0].answers.filter(a => a.correct).length;
    assert.ok(p.rank.step <= 16);
    if (wins <= 7) assert.ok(p.rank.step < 12);
    if (wins === 10) {
      assert.equal(p.rank.step, 16);
      assert.deepEqual(tiers.slice(-2), [6,6]);
    }
    return { wins, rank: rankName(rankView(p.rank)), tiers: tiers.join(" ") };
  }
  console.table([null, "1010101010", "1101101101", "1111111111"].map(pattern => {
    const result = run(pattern);
    if (!pattern) assert.ok(result.wins <= 7);
    return result;
  }));
  for (const pattern of ["1111110000","0000111111","1111111111"]) {
    run(pattern, true);
    run(pattern, false, true);
  }
} finally {
  await server.close();
}
