// V2.41: 232 more short passages for 騎士貓 and up, and speaker labels that
// follow a closing quote ("... contribution." Woman: ...) are no longer read aloud.
// A text with several questions comes back one missed question at a time, and a
// word's wrong options are never a second right answer (trail: 小徑 beside 路徑).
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
  const { chunks } = await load("engine/speech");
  const { ITEM_BY_ID, WORDS } = await load("data/wordBank");
  const e = await load("engine/adaptiveEngine");
  const { itemRank } = e;
  const { initialProgress } = await load("engine/storage");
  const { draw } = await load("engine/practice");
  const { reviewSet } = await load("engine/campaign");
  const v = await load("data/vocabChoices");
  const brawl = await load("engine/brawl");
  const brawlSets = await server.ssrLoadModule("/src/data/brawlSets.json");
  const items = [...ITEM_BY_ID.values()];

  await check("the device voice never reads a speaker label aloud", () => {
    const said = chunks('Man: They called it "spirited." Woman: Is that good? Man: No.');
    assert.deepEqual(said.map(part => part.pitch), [.92, 1.08, .92]);
    let heard = 0;
    for (const item of items) if (item.passage?.kind === "listening") {
      heard++;
      for (const part of chunks(item.passage.passage)) assert.doesNotMatch(part.text, /\b(Woman|Man|Speaker|Announcement):/, item.id);
    }
    assert.ok(heard > 400, `only ${heard} listening passages checked`);
  });

  await check("every rank from 騎士貓 up has enough short passages", () => {
    const count = {};
    for (const item of items) if (item.passage && !item.passage.groupId) {
      const key = `${itemRank(item).id} ${item.passage.kind}`;
      count[key] = (count[key] ?? 0) + 1;
    }
    if (process.env.SHOW) console.log(count);
    for (const rank of ["platinum", "emerald", "diamond", "master", "grandmaster", "challenger"])
      for (const kind of ["listening", "reading"]) assert.ok(count[`${rank} ${kind}`] >= 20, `${rank} ${kind}: ${count[`${rank} ${kind}`]}`);
  });

  await check("a text already read never comes back whole in a match or mixed practice", () => {
    const now = new Date(2027, 0, 11, 10).getTime();
    Date.now = () => now;
    const known = Object.fromEntries(items.filter(item => item.passage?.groupId).map(item => [item.id, { correct: 1, total: 1, last: now - 86400000 }]));
    const sets = items.filter(item => item.passage?.groupId && item.passage.questionIndex === 1);
    // Every set is read and every one of its questions is due again.
    const weakPoints = Object.fromEntries(items.filter(item => item.passage?.groupId).map(item => [item.id, { box: 1, due: now - 1 }]));
    for (const mmr of [1500, 2300]) {
      const p = { ...initialProgress(now), onboarded: true, played: 900, mmr, rank: { step: mmr > 2000 ? 30 : 17, lp: 40, zeroLosses: 0, promo: null },
        abilities: e.seedAbilities(mmr), items: known, weakPoints, placements: [{ date: 1, mmr, rank: { step: 17, lp: 0, zeroLosses: 0, promo: null }, answers: [], answered: 0 }] };
      const starts = new Set(sets.map(item => item.id));
      for (let i = 0; i < 60; i++) {
        assert.ok(!starts.has(draw(0, [], false, mmr, undefined, undefined, p, 0).id));
        const next = e.enqueue({ ...p, mixedIndex: i % 9, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
        assert.ok(!starts.has(next.round.question.id), next.round.question.id);
      }
      // The misses are still there, one by one, in the daily review.
      assert.ok(reviewSet(p, now).some(id => ITEM_BY_ID.get(id).passage?.groupId));
    }
  });

  await check("no word is offered a second right answer", () => {
    const trail = ITEM_BY_ID.get("v:trail");
    for (let i = 0; i < 2000; i++) assert.ok(!v.vocabChoices(trail, "enZh").some(zh => zh !== trail.zh && /徑|步道|小路/.test(zh)));
    for (const [a, b] of [["小徑", "路徑"], ["擴大", "擴充"], ["路徑", "途徑"]]) assert.ok(v.sensesClose(a, b), `${a} ${b}`);
    assert.ok(!v.sensesClose("正式", "非正式") && !v.sensesClose("步道", "鐵橋"));
    for (const item of WORDS) for (const mode of ["enZh", "zhEn"]) assert.equal(new Set(v.vocabChoices(item, mode)).size, 4, item.term);
  });

  await check("單字亂鬥 keeps look-alikes apart and still has three close options", () => {
    const { default: sets } = brawlSets;
    let pairs = 0;
    for (const set of sets) for (const [a, b] of set.apart ?? []) {
      pairs++;
      assert.ok(set.words[a] && set.words[b], `${a} ${b}`);
      assert.ok(!brawl.nearOptions(brawl.BRAWL_BY_ID.get(`v:${a}`)).includes(set.words[b]));
      assert.ok(!brawl.nearOptions(brawl.BRAWL_BY_ID.get(`v:${b}`)).includes(set.words[a]));
    }
    assert.ok(pairs >= 30);
    for (const word of brawl.BRAWL_WORDS) assert.ok(brawl.nearOptions(word).length >= 3, word.term);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`V2.41: ${failures.length} failed`); process.exit(1); }
console.log("V2.41 checks passed");
