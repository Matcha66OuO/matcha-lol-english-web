// V2.46：週王和終極魔王。題目只出自己牌位的短題、傷害和掉心照規則、一週最多領三隻、
// 重開和改日期刷不出獎勵、舊存檔不受影響、牌位喵力和預測分完全不動。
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
  const { KINGS, INK, ALL_KINGS, kingItems } = await load("engine/kingList.ts");
  const f = await load("engine/kingFight.ts");
  const k = await load("engine/kings.ts");
  const power = await load("engine/power.ts");
  const { rankRange, itemMmr, questionChoices } = await load("engine/adaptiveEngine.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { weekKey } = await load("engine/weekly.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { unlockedCollectibles, COLLECTIBLES } = await load("engine/duel.ts");
  const { predictedScore, scoreRange } = await load("engine/predictedScore.ts");
  const { KingsPage, KingButton } = await load("components/Kings.tsx");
  const { KingFight } = await load("views/KingFight.tsx");
  const DAY = 86400000, monday = new Date(2027, 0, 4, 10).getTime();
  const at = (step, more = {}) => ({ ...initialProgress(monday), rank: { ...initialProgress(monday).rank, step, lp: 40 }, peakStep: step, coins: 100, ...more });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const play = (p, id, rate, { modes = 0, share = .6, seed = 7 } = {}) => {
    const random = seeded(seed);
    let fight = f.newFight(p, id, modes, random);
    const blows = [];
    while (!fight.over) {
      const right = typeof rate === "function" ? rate(fight.asked) : random() < rate;
      const step = f.strike(p, fight, right ? fight.q.answer : undefined, fight.q.limit * share, random);
      blows.push({ ...step.blow, charge: fight.q.charge });
      fight = step.fight;
    }
    return { fight, blows };
  };
  const win = (p, id, when, seed) => { const { fight } = play(p, id, 1, { seed }); const prize = k.prizeFor(p, id, when); return { p: k.settleFight(p, fight, when), prize, fight }; };

  await check("questions: own rank, short, four options, one right answer, none twice", () => {
    for (const step of [0, 2, 5, 9, 14, 17, 22, 26, 28, 29, 30]) {
      const p = at(step), { high } = rankRange(p);
      for (let seed = 1; seed <= 6; seed++) {
        const random = seeded(seed * 97), ids = [];
        let fight = f.newFight(p, INK.id, 0, random);
        for (let i = 0; i < 24; i++) {
          const { q } = fight, item = ITEM_BY_ID.get(q.id);
          assert.ok(itemMmr(item) <= high, `${q.id} is above rank step ${step}`);
          assert.equal(q.options.length, 4);
          assert.equal(new Set(q.options).size, 4);
          assert.equal(q.options.filter(option => option === q.answer).length, 1);
          assert.ok(questionChoices(item, q.mode).includes(q.answer));
          const prompt = item.grammar?.prompt ?? item.wordSkill?.prompt ?? item.paraphrase?.prompt ?? item.term;
          assert.ok(prompt.split(/\s+/).length <= f.SENTENCE_WORDS, prompt);
          assert.ok(!["reading", "listening"].includes(q.mode) && !item.archived);
          assert.ok(q.limit >= 5000 && q.limit <= 12000);
          ids.push(q.id);
          fight = { ...f.strike(p, { ...fight, hp: 1e6, hearts: 9 }, q.answer, 0, random).fight, over: undefined };
        }
        assert.equal(new Set(ids).size, ids.length, "a fight repeats a question");
      }
    }
  });

  await check("every painted boss has all its pictures", async () => {
    const { readdirSync } = await import("node:fs");
    const { painted, KingFigure } = await server.ssrLoadModule("/src/components/KingFigure.tsx");
    const folders = readdirSync(new URL("../src/assets/kings", import.meta.url)).filter(name => name !== "common");
    for (const id of folders) {
      assert.ok(ALL_KINGS.some(king => king.id === id), id);
      for (const piece of ["scene", "body", "sweat", "rage", "thumb", "avatar", "seal-intact", "seal-cracked", "seal-shattered"]) assert.ok(painted(id, piece), `${id} lacks ${piece}`);
      assert.equal(renderToStaticMarkup(createElement(KingFigure, { id, mood: "rage" })).split("left:").length, 3, `${id} has no face box`);
    }
  });

  await check("what a hit and a miss do", () => {
    const p = at(17);
    const { blows, fight } = play(p, "gargoyle", 1, { share: .9 });
    // The third in a row bursts the seal for one more hit; the fifth breaks the charge.
    assert.deepEqual(blows.slice(0, 6).map(b => b.damage), [100, 100, 200, 100, 200, 200]);
    assert.deepEqual(blows.slice(0, 6).map(b => b.burst), [false, false, true, false, false, true]);
    assert.ok(play(p, "gargoyle", n => n % 3 !== 2, { share: .9 }).blows.every(b => !b.burst), "a miss mends the seal");
    assert.ok(blows[4].broke && blows[4].charge && fight.over === "win" && fight.hp === 0);
    assert.equal(play(p, "gargoyle", 1, { share: .2 }).blows[0].damage, 150);
    assert.equal(play(p, "gargoyle", 1, { share: .9, modes: 3 }).blows[0].damage, 115);
    const lost = play(p, "gargoyle", n => n > 0 && n < 4).blows; // misses 1st and the charged 5th
    assert.deepEqual([lost[0].hearts, lost[4].hearts], [1, 2]);
    const beaten = play(p, "gargoyle", 0);
    assert.equal(beaten.fight.over, "lose");
    assert.equal(beaten.fight.hearts, 0);
    assert.equal(k.prizeFor(p, "gargoyle", monday) !== null, true);
    const swapped = f.reshuffle(p, fight.q ? f.newFight(p, "gargoyle") : fight);
    assert.ok(!swapped.seen.includes(swapped.q.id) && swapped.asked === 0);
  });

  await check("a boss opens with its rank and stays open after a fall", () => {
    const open = p => k.kingStatus(p, monday).list.filter(entry => entry.open).map(entry => entry.king.id);
    assert.deepEqual(open(at(0)), ["slime"]);
    assert.deepEqual(open(at(17)), KINGS.slice(0, 5).map(king => king.id));
    assert.deepEqual(open(at(27)), KINGS.map(king => king.id));
    assert.deepEqual(open(at(28)), ALL_KINGS.map(king => king.id));
    assert.deepEqual(open(at(3, { peakStep: 17 })), open(at(17)));
    assert.equal(k.prizeFor(at(0), "ghost", monday), null);
    assert.equal(k.prizeFor(at(27), INK.id, monday), null);
  });

  await check("three prizes a week, once per boss; the last boss is on top", () => {
    let p = at(28);
    for (const [i, id] of ["ghost", "vampire", "gargoyle"].entries()) {
      const next = win(p, id, monday, i + 3);
      assert.ok(next.prize);
      assert.equal(next.p.coins - p.coins, next.prize.coins);
      assert.equal(win(next.p, id, monday).prize, null, "paid twice in a week");
      p = next.p;
    }
    assert.equal(k.kingStatus(p, monday).left, 0);
    const fourth = win(p, "slime", monday);
    assert.equal(fourth.prize, null);
    assert.equal(fourth.p.coins, p.coins);
    assert.deepEqual(fourth.p.kings.marks, p.kings.marks);
    const ink = win(p, INK.id, monday);
    assert.ok(ink.prize.first && ink.prize.coins === INK.coins);
    assert.equal(win(reload(ink.p), INK.id, monday).prize, null);
    // Next Monday all are back, and the last boss pays scrolls from then on.
    const later = win(ink.p, INK.id, monday + 7 * DAY);
    assert.ok(!later.prize.first && later.prize.scrolls.length + later.prize.spare === 2);
    assert.equal(k.kingStatus(ink.p, monday + 7 * DAY).left, 3);
  });

  await check("a clock moved back, a reload or a rerun pays nothing more", () => {
    const { p } = win(at(9), "mummy", monday + 7 * DAY);
    assert.equal(k.prizeFor(p, "worm", monday), null, "an earlier week pays");
    assert.equal(k.kingsOf(p, monday).key, weekKey(monday + 7 * DAY));
    const save = at(9);
    assert.deepEqual(k.prizeFor(save, "mummy", monday), k.prizeFor(reload(save), "mummy", monday), "a reload rolls again");
    const run = play(save, "mummy", 0).fight;
    const lost = k.settleFight(save, run, monday);
    assert.equal(lost.coins, save.coins);
    assert.deepEqual(lost.kings.won, []);
    assert.equal(k.settleFight(save, { ...run, asked: 0 }, monday), save);
  });

  await check("marks keep counting after the seal, and an older save picks up where it was", () => {
    const id = "gargoyle", card = KINGS.find(king => king.id === id).marks;
    // A lucky seal after two marks: the count for the outfit starts at the seal, not at the full card.
    let p = { ...at(17), kings: { ...k.newKings(weekKey(monday)), marks: { [id]: 2 }, seals: { [id]: weekKey(monday - 7 * DAY) } } };
    for (let week = 0; week < 3; week++) p = win(p, id, monday + 7 * DAY * week).p;
    assert.deepEqual([p.kings.extra[id], p.kings.marks[id]], [3, 5]);
    assert.equal(win(p, id, monday + 14 * DAY).p.kings.extra[id], 3, "a second win in a week adds nothing");
    assert.equal(k.cleanKings(JSON.parse(JSON.stringify(p.kings))).extra[id], 3);
    const { extra: _, ...older } = { ...p.kings, marks: { [id]: card + 4 } };
    assert.equal(k.cleanKings(older).extra[id], 4);
    assert.deepEqual(k.cleanKings({ ...older, marks: { [id]: 2 } }).extra, {});
    assert.deepEqual(k.cleanKings({ ...older, seals: {} }).extra, {});
    assert.equal(k.mergeKings(p.kings, { ...p.kings, extra: { [id]: 1 } }).extra[id], 3);
    // The win that brings the seal does not count toward the outfit.
    let fresh = at(17), when = monday;
    while (!fresh.kings?.seals[id]) { fresh = win(fresh, id, when).p; when += 7 * DAY; }
    assert.equal(fresh.kings.extra[id] ?? 0, 0);
  });

  await check("marks fill up to a seal; the lucky one is about one in twenty", () => {
    for (const king of KINGS) {
      let p = at(27), weeks = 0;
      while (!p.kings?.seals[king.id]) { const next = win(p, king.id, monday + 7 * DAY * weeks++); p = next.p; assert.ok(weeks <= king.marks, `${king.id} took ${weeks}`); }
      assert.ok(unlockedCollectibles(p).some(item => item.id === `avatar-king-${king.id}`));
      const after = win(p, king.id, monday + 7 * DAY * weeks);
      assert.ok(!after.prize.mark && !after.prize.seal && after.prize.coins >= king.coins);
    }
    let lucky = 0, total = 0;
    const saved = at(27);
    for (let week = 0; week < 500; week++) for (const { id } of KINGS.slice(4)) {
      total++;
      lucky += k.prizeFor(saved, id, monday + 7 * DAY * week).seal === "lucky";
    }
    assert.ok(lucky / total > .025 && lucky / total < .085, `${lucky}/${total}`);
  });

  await check("scrolls stop at thirty and the rest turn into gold", () => {
    const base = k.newKings(weekKey(monday));
    const { p, prize } = win(at(17, { kings: { ...base, scrolls: { 100: 20, 60: 8, 10: 2 } } }), "gargoyle", monday);
    assert.deepEqual([prize.scrolls.length, prize.spare, prize.coins], [0, 2, 100 + 2 * k.SPARE_SCROLL]);
    assert.equal(k.scrollCount(p.kings), k.MAX_SCROLLS);
    const own = k.prizeFor(at(17), "gargoyle", monday), low = k.prizeFor(at(17), "slime", monday);
    assert.deepEqual([own.scrolls.length, low.scrolls.length], [2, 1]);
  });

  await check("rank, 喵力 and the predicted score never move; misses reach the reviews", () => {
    const p = at(17), run = play(p, "gargoyle", .5, { seed: 11 });
    const next = k.settleFight(p, run.fight, monday);
    for (const key of ["rank", "peakStep", "matchRun", "duelStats", "placements", "abilities"]) { assert.ok(key in p, key); assert.deepEqual(next[key], p[key], key); }
    assert.deepEqual(predictedScore(next.abilities), predictedScore(p.abilities));
    assert.deepEqual(scoreRange(next), scoreRange(p));
    assert.ok(run.fight.missed.length && run.fight.missed.every(id => next.weakPoints[id]));
    let day = p;
    for (let i = 0; i < 6; i++) day = k.settleFight(day, play(day, "gargoyle", 0, { seed: 20 + i }).fight, monday);
    assert.ok(Object.keys(day.weakPoints).length <= k.FILED_PER_DAY);
  });

  await check("other modes add power for the week they were played in", () => {
    const p = at(17), drilled = k.creditModes(p, { ...p, drillCorrect: (p.drillCorrect ?? 0) + 1 }, monday);
    assert.deepEqual(drilled.kings.modes, ["drill"]);
    assert.equal(k.creditModes(p, { ...p, coins: 999 }, monday).kings, undefined);
    assert.deepEqual(k.kingsOf(drilled, monday + 7 * DAY).modes, []);
  });

  await check("older saves gain nothing and lose nothing; bad data is repaired; merges never double", async () => {
    const old = at(17), plain = reload(old);
    assert.equal(plain.kings, undefined);
    const { p } = win(old, "gargoyle", monday), again = reload(p);
    assert.deepEqual(again.kings, p.kings);
    assert.deepEqual((await decodeSaveCode(await encodeSaveCode(p))).kings, p.kings);
    for (const bad of [5, "x", [], null]) assert.equal(reload({ ...old, kings: bad }).coins, old.coins);
    const mended = k.cleanKings({ ...p.kings, key: "9999-W99", scrolls: { 100: 900, 60: -3, 10: "a" }, marks: { slime: 2, nobody: 4, worm: 1.5 }, seals: { slime: "soon", yeti: weekKey(monday) } });
    assert.deepEqual([mended.key, mended.won, mended.scrolls, mended.marks, mended.seals], ["", [], { 100: 30, 60: 0, 10: 0 }, { slime: 2 }, { yeti: weekKey(monday) }]);
    const other = win(old, "slime", monday).p, both = k.mergeKings(p.kings, other.kings);
    assert.deepEqual([...both.won].sort(), ["gargoyle", "slime"]);
    assert.deepEqual(both.marks, { gargoyle: 1, slime: 1 });
    assert.deepEqual(k.mergeKings(p.kings, p.kings), p.kings);
    assert.deepEqual(k.mergeKings(undefined, p.kings), p.kings);
    assert.deepEqual(mergeSaves(p, plain).kings.won, ["gargoyle"]);
  });

  await check("prizes are limited: not in chests, listed once", () => {
    assert.equal(kingItems.length, KINGS.length + 2);
    for (const item of kingItems) { assert.ok(item.limited); assert.equal(COLLECTIBLES.filter(({ id }) => id === item.id).length, 1); }
    assert.ok(!unlockedCollectibles(at(28)).some(({ id }) => id.includes("-king-")));
  });

  await check("貓咪戰力 matches the battle game's own numbers", () => {
    // From the design's engine: a cat without job or gear, by level and seals.
    const table = { 1: [295, 309, 329], 10: [565, 592, 629], 30: [1231, 1290, 1369], 60: [2399, 2514, 2667], 120: [5347, 5601, 5939] };
    for (const [level, row] of Object.entries(table)) row.forEach((expected, i) => {
      const got = power.powerAt(Number(level), [0, 3, 7][i]);
      assert.ok(Math.abs(got - expected) <= Math.max(2, expected * .01), `Lv.${level} ${[0, 3, 7][i]} seals: ${got}, expected ${expected}`);
    });
    const { p } = win(at(17), "gargoyle", monday);
    assert.ok(power.catPower({ ...p, kings: { ...p.kings, seals: { slime: weekKey(monday) } } }) > power.catPower(at(17)));
  });

  await check("screens", () => {
    const none = () => {}, show = node => renderToStaticMarkup(node);
    const page = show(createElement(KingsPage, { p: at(17), at: monday, close: none, fight: none }));
    assert.equal(page.match(/class="king-go"/g).length, 5);
    assert.ok(page.includes("這週還能領 3 隻") && !page.includes(INK.name), "the last boss is named too early");
    assert.ok(show(createElement(KingsPage, { p: at(28), at: monday, close: none, fight: none })).includes(INK.name));
    assert.ok(show(createElement(KingButton, { p: at(0), at: monday, onClick: none })).includes("魔王對決"));
    for (const king of ALL_KINGS) {
      const html = show(createElement(KingFight, { p: at(28), at: monday, id: king.id, onSettle: () => null, onLeave: none }));
      assert.ok(html.includes(king.name) && html.match(/king-options/));
      assert.equal(html.match(/data-lost/g), null);
    }
  });
} finally { await server.close(); }
if (failures.length) { console.error(`\n${failures.length} failed`); process.exit(1); }
console.log("V2.46 kings: all checks passed");
