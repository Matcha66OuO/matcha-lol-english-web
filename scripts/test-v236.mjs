// V2.36: half a year of play without meeting the same questions over and over.
// A mastered item used to come back every week, which alone was a third of what
// a daily player saw, and a format that had run out kept getting its turns.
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
  const { initialProgress, parseProgress } = await load("engine/storage");
  const { reviewWeakPoint } = await load("engine/srsEngine");
  const { draw } = await load("engine/practice");
  const e = await load("engine/adaptiveEngine");
  const { ITEM_BY_ID, WORDS, PART2_ITEMS, WORD_SKILL_ITEMS } = await load("data/wordBank");
  const more = (await server.ssrLoadModule("/src/data/toeicMore.json")).default;
  const DAY = 86400000, ITEMS = [...ITEM_BY_ID.values()], [first, second] = WORDS.map(item => item.id);
  let clock = new Date(2027, 0, 11, 10).getTime(), seed = 236;
  Date.now = () => clock;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const placed = step => ({ step, lp: 13, zeroLosses: 0, promo: null });
  const player = (mmr, step, extra = {}) => ({ ...initialProgress(clock), onboarded: true, played: 300, mmr, rank: placed(step), abilities: e.seedAbilities(mmr),
    placements: [{ date: 1, mmr, rank: placed(step), answers: [], answered: 0 }], ...extra });
  const known = items => Object.fromEntries(items.map(item => [item.id, { correct: 1, total: 1, last: clock - DAY }]));

  await check("a mastered item rests a month, then three; a miss still brings it back at once", () => {
    const id = first;
    let p = { ...initialProgress(clock), weakPoints: { [id]: { box: 2, due: clock } } };
    const answer = (ok, days) => {
      const at = p.weakPoints[id].due;
      p = { ...p, ...reviewWeakPoint(p, id, ok, at) };
      const gap = (p.weakPoints[id].due - at) / DAY;
      assert.ok(gap > days - 1 && gap <= days, `${gap} days, not ${days}`);
    };
    answer(true, 30); answer(true, 90); answer(true, 90);
    p = { ...p, ...reviewWeakPoint(p, id, false, p.weakPoints[id].due) };
    assert.equal(p.weakPoints[id].box, 0);
  });

  await check("a save from before keeps its review dates and mastered items", () => {
    const old = { ...initialProgress(clock), masteredIds: [first], masteredWeakPoints: 1, coins: 321,
      weakPoints: { [first]: { box: 3, due: clock + 5 * DAY }, [second]: { box: 1, due: clock + DAY } } };
    const p = parseProgress(JSON.stringify(old));
    assert.deepEqual(p.weakPoints, old.weakPoints);
    assert.deepEqual([p.masteredIds, p.masteredWeakPoints, p.coins], [[first], 1, 321]);
  });

  await check("every new question sits in the rank it was written for", () => {
    const rows = Object.values(more).flat();
    assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
    for (const row of rows) {
      const item = ITEM_BY_ID.get(row.id);
      assert.ok(item, `${row.id} is not in the bank`);
      assert.equal(e.itemRank(item).id, row.rank, row.id);
    }
  });

  await check("a format with nothing new hands its turn over, and listening only to listening", () => {
    const any = () => true;
    const p = player(620, 5);
    assert.equal(e.restocked("part2", p, any), "part2");
    const heard = { ...p, items: known(PART2_ITEMS) };
    const skilled = { ...p, items: known(WORD_SKILL_ITEMS) };
    for (let i = 0; i < 60; i++) {
      assert.equal(e.restocked("part2", heard, any), "part34");
      assert.ok(!["wordSkill", "part2", "part34", "reading7"].includes(e.restocked("wordSkill", skilled, any)));
    }
    // A miss that is due counts as something to ask.
    const due = { ...heard, weakPoints: { [PART2_ITEMS[0].id]: { box: 0, due: clock - 1 } } };
    assert.equal(e.restocked("part2", due, any), "part2");
    // Nothing new anywhere: the turn stays where it was.
    assert.equal(e.restocked("grammar", { ...p, items: known(ITEMS) }, any), "grammar");
  });

  await check("mixed practice passes over a type that has run out", () => {
    const p = player(620, 5, { items: known(ITEMS.filter(item => item.part2 || item.passage)) });
    for (let i = 0; i < 80; i++) {
      const question = draw(0, [], false, p.mmr, undefined, undefined, p);
      assert.ok(!["part2", "part34", "reading7"].includes(question.mode), question.mode);
    }
  });

  await check("three matches a day for sixty days at one rank: under 3% of questions are repeats", () => {
    for (const [mmr, step] of [[620, 5], [760, 9]]) {
      let p = player(mmr, step), served = 0, repeats = 0;
      for (let day = 0; day < 60; day++) {
        for (let game = 0; game < 3; game++) {
          p = e.enqueue({ ...p, mmr, rank: placed(step), abilities: e.seedAbilities(mmr), round: null, matchRun: { answers: [], firstWinBonus: 0 } });
          for (let i = 0; i < 7; i++) {
            if (i) p = e.enqueue(p);
            const { question } = p.round;
            served++;
            // A miss coming back is the point of reviewing. One already mastered is a repeat.
            repeats += Number(!!p.items[question.id]?.total && (p.weakPoints[question.id]?.box ?? 3) === 3);
            const ok = Math.random() < .72;
            p = e.scoreRanked(e.startRankedClock(p, clock), question.options.findIndex(option => (option === question.answer) === ok), clock += 9000);
          }
          p = e.settleDuel(p);
        }
        clock += DAY;
      }
      assert.ok(repeats / served < .03, `${mmr}: ${repeats} of ${served}`);
      console.log(`  ${mmr}: ${repeats} of ${served} repeats`);
    }
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1); }
console.log("V2.36 checks passed");
