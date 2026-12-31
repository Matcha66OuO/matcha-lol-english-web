// V2.48：12 隻週王和一隻月王。每隻難度固定、亂猜過不了、一週（月）一次機會、每週四重置、
// 中斷接著打、重開和改日期不能多打或多領、舊存檔不受影響、牌位喵力和預測分完全不動。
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
  const { KINGS, INK, INK_RANK, ALL_KINGS, KING_BY_ID, kingItems } = await load("engine/kingList.ts");
  const f = await load("engine/kingFight.ts");
  const k = await load("engine/kings.ts");
  const power = await load("engine/power.ts");
  const { itemMmr, questionChoices } = await load("engine/adaptiveEngine.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { weekKey } = await load("engine/weekly.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { unlockedCollectibles, COLLECTIBLES } = await load("engine/duel.ts");
  const { predictedScore, scoreRange } = await load("engine/predictedScore.ts");
  const { KingsPage, KingButton } = await load("components/Kings.tsx");
  const { KingFight, Prompt, Result } = await load("views/KingFight.tsx");
  const { KingBits } = await load("components/KingBits.tsx");
  const { painted, WHOLE } = await load("components/KingFigure.tsx");
  const { FAREWELL, hasStrike, KingStrike, KingStruck } = await load("components/KingStrike.tsx");
  const DAY = 86400000, WEEK = 7 * DAY;
  const friday = new Date(2027, 0, 8, 10).getTime(); // the week of Thursday 2027-01-07
  const at = (step, more = {}) => ({ ...initialProgress(friday), rank: { ...initialProgress(friday).rank, step, lp: 40 }, peakStep: step, coins: 100, ...more });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ready = KINGS.filter(king => king.ready).map(king => king.id);
  // Plays a fight through the same doors as the app: written down after every answer.
  const play = (p, id, rate, when = friday, seed = 7) => {
    const random = seeded(seed), blows = [], asked = [];
    let fight = k.enterFight(p, id, when);
    if (!fight) return { p, fight };
    p = k.recordFight(p, fight, when);
    while (!fight.over) {
      asked.push(fight.q);
      const right = typeof rate === "function" ? rate(fight.asked) : random() < rate, step = f.strike(p, fight, right ? fight.q.answer : undefined);
      blows.push(step.blow);
      fight = step.fight;
      p = k.recordFight(p, fight, when);
    }
    return { p, fight, blows, asked };
  };
  const win = (p, id, when = friday) => play(p, id, 1, when);

  await check("questions: inside the boss's band, short, four options, one right answer", () => {
    for (const king of ALL_KINGS) {
      const { word, line } = f.poolOf(king.id), short = king.band[0] < 600;
      assert.ok(word.length >= 150 && line.length >= 80, `${king.id}: ${word.length} words and ${line.length} sentences`);
      for (const { item, mode, rating, length } of [...word, ...line]) {
        assert.ok(rating === itemMmr(item) && rating >= king.band[0] && rating < king.band[1], `${item.id} is not at ${king.id}'s level`);
        assert.ok(!item.archived && length <= (short ? 12 : 20), item.id);
        const options = questionChoices(item, mode);
        assert.equal(new Set(options).size, 4, item.id);
        const limit = f.timeLimit(king, { item, mode, length });
        assert.ok(limit >= 6000 && limit <= 12000, `${item.id}: ${limit}`);
      }
      assert.ok(line.every(({ option }) => option <= (short ? 26 : 40)));
    }
    for (let i = 1; i < KINGS.length; i++) assert.ok(KINGS[i].band[1] > KINGS[i - 1].band[1] && KINGS[i].hits > KINGS[i - 1].hits, "each boss is harder than the one before");
  });

  await check("a boss is the same for everyone: rank, speed and other modes change nothing", () => {
    for (const id of ["slime", "vampire"]) {
      const [low, high] = [at(0), at(30, { drillCorrect: 500, brawl: { rounds: 40, best: 900, paid: 0 } })].map(p => play(p, id, n => n % 4 !== 3));
      assert.deepEqual(low.asked.map(q => q.id), high.asked.map(q => q.id));
      assert.deepEqual(low.blows, high.blows);
    }
  });

  await check("damage: one hit each, one more on the third in a row; a miss costs one heart, also when it charges", () => {
    const { blows, fight, asked } = play(at(9), "worm", n => ![4, 8].includes(n)), king = KING_BY_ID.get("worm");
    assert.deepEqual(blows.slice(0, 9).map(blow => blow.damage), [100, 100, 200, 100, 0, 100, 100, 200, 0]);
    assert.ok(asked[4].charge && asked[9].charge && !asked[3].charge && blows[9].broke && blows[9].damage === 100, "charging is only for show");
    assert.deepEqual([fight.over, fight.hearts, fight.most], ["win", king.hearts - 2, king.hearts]);
    assert.ok(asked.every((q, i) => q.mode === "enZh" || i % 3 === 2), "two words, then a sentence");
    const lost = play(at(9), "worm", 0);
    assert.deepEqual([lost.fight.over, lost.fight.asked], ["lose", king.hearts]);
  });

  await check("guessing never gets through, and there are enough questions", () => {
    const rate = (king, right, runs = 1500) => {
      const random = seeded(king.hits * 991);
      let wins = 0;
      for (let i = 0; i < runs; i++) {
        let { hits: hp, hearts } = king, combo = 0;
        while (hp > 0 && hearts > 0) if (random() < right) hp -= ++combo % f.SEAL_EVERY ? 1 : 2; else { combo = 0; hearts--; }
        wins += hp <= 0;
      }
      return wins / runs;
    };
    for (const king of ALL_KINGS) {
      assert.equal(rate(king, .25), 0, `${king.id} falls to guesses`);
      assert.ok(rate(king, .5) <= .04, `${king.id} falls to half right`);
      assert.ok(rate(king, .9) > .85, `${king.id} is too hard for its own level`);
      // The quickest win there is: nothing wrong.
      const { asked } = king.ready ? win(at(29), king.id) : { asked: { length: Math.ceil(king.hits * .75) } };
      assert.ok(asked.length >= 15, `${king.id} only asks ${asked.length}`);
    }
  });

  await check("one try a week, back on Thursday; the monthly one on the first", () => {
    const wednesday = new Date(2027, 0, 13, 23, 59).getTime(), thursday = new Date(2027, 0, 14, 0, 0).getTime();
    assert.equal(k.kingWeek(friday), k.kingWeek(wednesday));
    assert.equal(k.kingWeek(new Date(2027, 0, 7, 0, 0).getTime()), k.kingWeek(friday));
    assert.ok(k.kingWeek(thursday) > k.kingWeek(wednesday));
    let last = "";
    for (let day = 0; day < 800; day++) { const key = k.kingWeek(friday + day * DAY); assert.ok(key >= last, "weeks only go up, across the new year too"); last = key; }
    for (const rate of [0, 1]) {
      const { p } = play(at(9), "worm", rate);
      assert.equal(k.tryState(p, "worm", wednesday), rate ? "win" : "lose");
      assert.equal(k.enterFight(p, "worm", wednesday), null, "a second try in the same week");
      assert.equal(k.tryState(p, "worm", thursday), "new");
      assert.equal(k.tryState(p, "slime", friday), "new", "each boss has its own");
    }
    const { p } = play(at(29), "ink", 0);
    assert.equal(k.enterFight(p, "ink", friday + WEEK), null);
    assert.equal(k.tryState(p, "ink", new Date(2027, 0, 31, 23).getTime()), "lose");
    assert.equal(k.tryState(p, "ink", new Date(2027, 1, 1, 0).getTime()), "new");
    const status = when => { const { days, monthDays, left } = k.kingStatus(at(9), when); return [days, monthDays, left]; };
    assert.deepEqual([status(friday), status(wednesday), status(thursday)], [[6, 24, ready.length], [1, 19, ready.length], [7, 18, ready.length]]);
  });

  await check("who can be fought: every painted weekly boss for everyone, the monthly one from its rank on", () => {
    const open = p => k.kingStatus(p, friday).list.filter(entry => entry.open).map(entry => entry.king.id);
    assert.deepEqual(open(at(0)), ready);
    assert.deepEqual(open(at(INK_RANK * 4 - 1)), ready);
    assert.deepEqual(open(at(28)), [...ready, "ink"]);
    assert.deepEqual(open(at(3, { peakStep: 28 })), open(at(28)), "falling back does not close it");
    for (const king of KINGS.filter(entry => !entry.ready)) assert.equal(k.enterFight(at(29), king.id, friday), null, `${king.id} has no pictures yet`);
    assert.equal(k.enterFight(at(9), "ink", friday), null);
  });

  await check("closing the app: the same fight goes on, the question is swapped, and nothing is dealt again", () => {
    let p = at(17), fight = k.enterFight(p, "vampire", friday);
    p = k.recordFight(p, fight, friday);
    // Reloading before the first answer moves on to the next question every time, and always the same one.
    const [a, b] = [reload(p), reload(p)].map(save => k.enterFight(save, "vampire", friday));
    assert.equal(a.q.id, b.q.id);
    assert.notEqual(a.q.id, fight.q.id);
    assert.deepEqual([a.breaks, a.hearts, a.asked], [1, 8, 0]);
    const seen = new Set();
    for (let i = 0; i < 9; i++) { seen.add(fight.q.id); ({ fight } = f.strike(p, fight, i === 4 ? undefined : fight.q.answer)); p = k.recordFight(p, fight, friday); }
    const before = fight;
    for (let i = 1; i <= f.FREE_BREAKS; i++) {
      seen.add(fight.q.id);
      p = reload(p);
      assert.equal(k.tryState(p, "vampire", friday), "going");
      fight = k.enterFight(p, "vampire", friday);
      p = k.recordFight(p, fight, friday);
      assert.ok(!seen.has(fight.q.id), "a question came back");
      assert.deepEqual([fight.hp, fight.hearts, fight.asked, fight.combo, fight.breaks], [before.hp, before.hearts, before.asked, before.combo, i]);
    }
    const left = fight.q.id;
    fight = k.enterFight(reload(p), "vampire", friday);
    assert.deepEqual([fight.hp, fight.hearts, fight.asked, fight.combo], [before.hp, before.hearts - 1, before.asked + 1, 0], "from the fourth time on it is a miss");
    assert.ok(fight.missed.includes(left));
    // Leaving over and over ends the fight; it cannot be kept alive for ever.
    for (let i = 0; i < 20 && k.tryState(p, "vampire", friday) === "going"; i++) p = k.recordFight(reload(p), k.enterFight(p, "vampire", friday), friday);
    assert.equal(k.tryState(p, "vampire", friday), "lose");
    // The pause screen inside the app follows the same rule.
    let paused = k.enterFight(at(17), "vampire", friday);
    for (let i = 0; i < 4; i++) paused = f.comeBack(at(17), paused);
    assert.deepEqual([paused.breaks, paused.hearts], [4, 7]);
  });

  await check("a try started before the reset can still be finished, once", () => {
    const wednesday = new Date(2027, 0, 13, 23, 58).getTime(), after = wednesday + 5 * 60000;
    let p = at(17), fight = k.enterFight(p, "worm", wednesday);
    p = k.recordFight(p, fight, wednesday);
    while (!fight.over) { ({ fight } = f.strike(p, fight, fight.q.answer)); p = k.recordFight(p, fight, after); }
    assert.equal(p.kings.wins.worm, 1);
    assert.equal(k.recordFight(p, fight, after), p, "the same win twice");
    assert.equal(k.tryState(p, "worm", after), "new", "the new week has its own try");
    // Left open for a week, it is gone.
    const half = k.recordFight(at(17), k.enterFight(at(17), "worm", wednesday), wednesday), next = k.enterFight(half, "worm", after);
    assert.deepEqual([next.asked, next.breaks, next.key], [0, 0, k.kingWeek(after)]);
  });

  await check("no repeats for weeks, and practice stays clear of the real questions", () => {
    for (const id of ready) {
      let p = at(29);
      const seen = [];
      for (let week = 0; week < 8; week++) { const run = play(p, id, .85, friday + week * WEEK, week + 3); p = run.p; seen.push(...run.asked.map(q => q.id)); }
      assert.equal(new Set(seen).size, seen.length, `${id} repeats within eight weeks`);
      const next = new Set(play(p, id, .8, friday + 8 * WEEK, 5).asked.map(q => q.id));
      for (let turn = 0; turn < 3; turn++) {
        let fight = f.newFight(p, id);
        assert.ok(fight.practice);
        while (!fight.over) {
          assert.ok(!next.has(fight.q.id), `practice shows ${fight.q.id} before the real fight`);
          ({ fight } = f.strike(p, fight, fight.asked % 5 ? fight.q.answer : undefined));
        }
        assert.equal(new Set(fight.seen).size, fight.seen.length);
      }
    }
    // Two players do not share an order.
    const order = seed => play(at(9, { giftSeed: seed }), "worm", 1).asked.map(q => q.id).join();
    assert.notEqual(order(1), order(2));
  });

  await check("practice pays nothing and uses nothing up", () => {
    const p = at(9);
    let fight = f.newFight(p, "worm");
    while (!fight.over) ({ fight } = f.strike(p, fight, fight.asked === 2 ? undefined : fight.q.answer));
    assert.equal(fight.over, "win");
    const next = k.recordFight(p, fight, friday);
    assert.deepEqual([next.coins, next.kings.wins, next.kings.tries, next.kings.scrolls], [p.coins, {}, {}, { 100: 0, 60: 0, 10: 0 }]);
    assert.ok(next.weakPoints[fight.missed[0]], "its misses reach the reviews");
    assert.equal(k.recordFight(p, f.newFight(p, "worm"), friday), p);
  });

  await check("a win pays gold, a scroll and a mark, once; the monthly one pays more", () => {
    const p = at(29), prize = k.prizeFor(p, "worm", k.kingWeek(friday)), after = win(p, "worm").p;
    assert.deepEqual([after.coins - p.coins, k.scrollCount(after.kings), after.kings.wins], [KING_BY_ID.get("worm").coins, 1, { worm: 1 }]);
    assert.ok(prize.first && prize.scrolls.length === 1);
    assert.deepEqual(k.prizeFor(reload(p), "worm", k.kingWeek(friday)), prize, "a reload rolls again");
    const ink = win(after, "ink").p;
    assert.deepEqual([ink.coins - after.coins, k.scrollCount(ink.kings), ink.kings.wins.ink], [300, 3, 1]);
    for (const id of ["frame-king-ink", "title-king-ink"]) assert.ok(unlockedCollectibles(ink).some(item => item.id === id), id);
    const { p: lost } = play(p, "worm", 0);
    assert.deepEqual([lost.coins, lost.kings.wins, k.scrollCount(lost.kings)], [p.coins, {}, 0]);
    // What a boss gave can be worn after a reload.
    assert.equal(reload({ ...ink, equipped: { ...ink.equipped, frame: "frame-king-ink", title: "title-king-ink" } }).equipped.frame, "frame-king-ink");
  });

  await check("a clock moved back or forward gives no extra try", () => {
    const { p } = win(at(9), "worm", friday + WEEK);
    assert.equal(k.tryState(p, "worm", friday), "clock");
    assert.equal(k.enterFight(p, "worm", friday), null);
    assert.equal(k.enterFight(reload(p), "worm", friday + WEEK), null);
    assert.equal(k.tryState(p, "worm", friday + 2 * WEEK), "new");
  });

  await check("marks fill up to a seal; the lucky one is about one in twenty; wins keep counting", () => {
    for (const id of ready) {
      const king = KING_BY_ID.get(id);
      let p = at(27), weeks = 0;
      while (!p.kings?.seals[id]) { p = win(p, id, friday + WEEK * weeks++).p; assert.ok(weeks <= king.marks, `${id} took ${weeks}`); }
      assert.ok(unlockedCollectibles(p).some(item => item.id === `avatar-king-${id}`));
      const more = win(p, id, friday + WEEK * weeks).p;
      assert.equal(more.kings.wins[id], weeks + 1);
      assert.equal(more.kings.seals[id], p.kings.seals[id]);
      assert.equal(k.kingStatus(more, friday).list.find(entry => entry.king.id === id).marks, Math.min(king.marks, weeks + 1));
    }
    assert.deepEqual(KINGS.map(king => king.marks), [4, 5, 6, 8, 8, 8, 8, 10, 10, 10, 10, 10]);
    let lucky = 0, total = 0;
    const saved = at(27);
    for (let week = 0; week < 400; week++) for (const { id } of KINGS) { total++; lucky += k.prizeFor(saved, id, k.kingWeek(friday + WEEK * week)).seal === "lucky"; }
    assert.ok(lucky / total > .035 && lucky / total < .065, `${lucky}/${total}`);
  });

  await check("scrolls stop at thirty and the rest turn into gold", () => {
    const p = at(17, { kings: { ...k.newKings(), scrolls: { 100: 20, 60: 8, 10: 2 } } }), after = win(p, "worm").p;
    assert.equal(k.scrollCount(after.kings), k.MAX_SCROLLS);
    assert.equal(after.coins - p.coins, KING_BY_ID.get("worm").coins + k.SPARE_SCROLL);
  });

  await check("rank, 喵力 and the predicted score never move; misses reach the reviews", () => {
    const p = at(17), run = play(p, "vampire", .5, friday, 11);
    for (const key of ["rank", "peakStep", "matchRun", "duelStats", "placements", "abilities"]) { assert.ok(key in p, key); assert.deepEqual(run.p[key], p[key], key); }
    assert.deepEqual(predictedScore(run.p.abilities), predictedScore(p.abilities));
    assert.deepEqual(scoreRange(run.p), scoreRange(p));
    assert.ok(run.fight.missed.length && run.fight.missed.every(id => run.p.weakPoints[id]));
    let day = p;
    for (const id of ready) day = play(day, id, 0).p;
    assert.ok(Object.keys(day.weakPoints).length <= k.FILED_PER_DAY);
  });

  await check("older saves gain nothing and lose nothing; bad data is repaired; merges never double", async () => {
    const old = at(17), plain = reload(old);
    assert.equal(plain.kings, undefined);
    const { p } = win(old, "vampire"), half = k.recordFight(old, k.enterFight(old, "worm", friday), friday);
    for (const save of [p, half]) {
      assert.deepEqual(reload(save).kings, save.kings);
      assert.deepEqual((await decodeSaveCode(await encodeSaveCode(save))).kings, save.kings);
    }
    for (const bad of [5, "x", [], null]) assert.equal(reload({ ...old, kings: bad }).coins, old.coins);
    const week = k.kingWeek(friday), sound = half.kings.tries.worm;
    const mended = k.cleanKings({ tries: { worm: { ...sound, hp: 900, hearts: -2, word: "a", missed: [3, "x"] }, slime: { ...sound, key: "9999-W01" }, ink: { ...sound, key: "2027-13" }, nobody: sound, vampire: 7 },
      scrolls: { 100: 900, 60: -3, 10: "a" }, wins: { slime: 2, nobody: 4, worm: 1.5 }, seals: { slime: "soon", yeti: week }, day: 4 });
    assert.deepEqual(Object.keys(mended.tries), ["worm"]);
    assert.deepEqual([mended.tries.worm.hp, mended.tries.worm.over, mended.tries.worm.word, mended.tries.worm.missed], [24, "lose", -1, ["x"]], "damage is never a win or a new try");
    assert.deepEqual([mended.scrolls, mended.wins, mended.seals], [{ 100: 30, 60: 0, 10: 0 }, { slime: 2 }, { yeti: week }]);
    // Two devices.
    const other = play(old, "vampire", 0).p, both = k.mergeKings(p.kings, other.kings);
    assert.deepEqual([both.tries.vampire.over, both.wins], ["win", { vampire: 1 }]);
    assert.deepEqual(k.mergeKings(other.kings, p.kings).tries.vampire, both.tries.vampire);
    assert.equal(k.mergeKings(half.kings, play(old, "worm", 0).p.kings).tries.worm.over, "lose", "a try used on one device is used on both");
    assert.deepEqual(k.mergeKings(p.kings, p.kings), p.kings);
    assert.deepEqual(k.mergeKings(undefined, p.kings), p.kings);
    assert.deepEqual(mergeSaves(p, plain).kings.wins, { vampire: 1 });
  });

  await check("prizes are limited: not in chests, listed once, and only for bosses that can be beaten", () => {
    assert.equal(kingItems.length, ready.length + 2);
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
    const p = at(17, { kings: { ...k.newKings(), seals: { slime: weekKey(friday) } } });
    assert.ok(power.catPower(p) > power.catPower(at(17)));
  });

  await check("a question without a gap shows no gap", () => {
    const gaps = [...f.poolOf("mummy").line, ...f.poolOf("hydra").line].filter(({ mode }) => mode === "grammar" || mode === "wordSkill");
    const whole = gaps.filter(({ item }) => !(item.grammar ?? item.wordSkill).prompt.includes("_____"));
    assert.ok(whole.length && whole.length < gaps.length);
    for (const [entry, gap] of [[whole[0], false], [gaps.find(entry => !whole.includes(entry)), true]])
      assert.equal(renderToStaticMarkup(createElement(Prompt, { id: entry.item.id, mode: entry.mode })).includes("<u"), gap, entry.item.id);
    // The full stop after a gap may not wrap alone, and a marked word is marked to its end.
    const text = ({ item, mode }) => renderToStaticMarkup(createElement(Prompt, { id: item.id, mode })), all = ALL_KINGS.flatMap(king => f.poolOf(king.id).line);
    for (const entry of all) {
      if ((entry.item.grammar ?? entry.item.wordSkill)?.prompt.includes("_____")) assert.doesNotMatch(text(entry), /<\/u><\/span>[.,?!;:]/, entry.item.id);
      if (entry.mode === "paraphrase") assert.doesNotMatch(text(entry), /<\/mark>[a-z]/i, entry.item.id);
    }
  });

  await check("every boss that is open has its pictures", () => {
    for (const { id } of ALL_KINGS.filter(king => king.ready)) for (const piece of ["scene", "body", "sweat", "rage", "thumb", "seal-intact", "seal-cracked", "seal-shattered"]) assert.ok(painted(id, piece), `${id} has no ${piece}`);
  });

  await check("screens", () => {
    const none = () => {}, show = node => renderToStaticMarkup(node);
    const page = (p, more = {}) => show(createElement(KingsPage, { p, at: friday, close: none, fight: none, ...more }));
    const list = page(at(17));
    assert.equal(list.match(/class="king-go"/g).length, ready.length);
    assert.ok(list.includes(`這週還能挑戰 ${ready.length} 隻`) && !list.includes(INK.name), "the monthly boss is named too early");
    for (const king of KINGS.filter(entry => !entry.ready)) assert.ok(list.includes(`<span>${king.name}</span>`), `${king.name} is not announced`);
    assert.ok(page(at(28)).includes(INK.name));
    const { p: beaten } = win(at(17), "worm"), { p: lost } = play(at(17), "worm", 0), half = k.recordFight(at(17), k.enterFight(at(17), "worm", friday), friday);
    assert.match(page(at(17), { first: "worm" }), /這週只有一次機會.*開始挑戰.*練習場/s);
    assert.match(page(half, { first: "worm" }), /打到一半.*接著打/s);
    for (const [save, words] of [[beaten, "這週打贏了"], [lost, "這週的機會用完了"]]) { const html = page(save, { first: "worm" }); assert.ok(html.includes(words) && !html.includes("開始挑戰") && html.includes("練習場")); }
    // The stage follows the boss's health, and only a boss that is losing has things flying about.
    for (const [hp, stage] of [[24, undefined], [14, "sweat"], [6, "rage"]]) {
      const save = { ...half, kings: { ...half.kings, tries: { worm: { ...half.kings.tries.worm, hp } } } };
      const html = show(createElement(KingFight, { p: save, at: friday, id: "worm", practice: false, onRecord: () => null, onLeave: none, onPractice: none }));
      assert.equal(/king-fight"[^>]*data-stage="(\w+)"/.exec(html)?.[1], stage, `${hp}`);
    }
    for (const { id } of ALL_KINGS) assert.equal(show(createElement(KingBits, { id, wild: true })).match(/<svg/g).length, 12, id);
    // Bosses with their own art: every whole-picture mood is there, and their tricks name what the answer really cost.
    for (const [id, moods] of Object.entries(WHOLE)) for (const mood of moods) assert.ok(painted(id, mood), `${id} has no ${mood} picture`);
    for (const id of Object.keys(FAREWELL)) {
      const html = show(createElement(KingStrike, { id, lost: 1, late: false, charge: false, word: "receipt" }));
      assert.ok(KING_BY_ID.has(id) && html.includes('aria-hidden="true"') && !/undefined|src=""/.test(html), id);
      assert.ok(!/undefined/.test(show(createElement(KingStruck, { id, big: false, turn: 3 }))), id);
    }
    assert.match(show(createElement(KingStrike, { id: "mummy", lost: 1, late: true, charge: false, word: "" })), /發呆太久.*應付.*1 滴血/s);
    assert.ok(show(createElement(KingStrike, { id: "ghost", lost: 1, late: false, charge: false, word: "receipt" })).includes("receipt  receipt"));
    // The tricks of the five painted ones, and every picture they throw.
    for (const [id, says, late] of [["yeti", "16°C", "發呆容易著涼"], ["gargoyle", "退回重寫", "空白卷"], ["kraken", "答錯沖浪裏", "發呆沖浪裏"], ["lava", "《你又答錯了》", "《發呆的人》"], ["storm", "照價賠償", "看太久"],
      ["slime", "翻個身", "你也睡著了"], ["worm", "少一個字母", "整格空白"], ["vampire", "視同違約", "視同同意"], ["ink", "這題塗黑", "墨都乾了"]]) {
      const strike = slow => show(createElement(KingStrike, { id, lost: 2, late: slow, charge: false, word: "receipt" }));
      // The four drawn with code alone (slime, worm, vampire, ink) have no picture to throw.
      assert.ok((painted(id, "blow") || ["slime", "worm", "vampire", "ink"].includes(id)) && strike(false).includes(says) && strike(true).includes(late), id);
      const struck = [0, 1, 2].map(turn => show(createElement(KingStruck, { id, big: false, turn })));
      assert.equal(new Set(struck).size, 3, `${id} repeats itself`);
    }
    assert.ok([...ready, "ink"].every(hasStrike), "every boss has its own attack");
    assert.ok(show(createElement(KingButton, { p: at(0), at: friday, onClick: none })).includes("魔王對決"));
    assert.ok(show(createElement(KingButton, { p: half, at: friday, onClick: none })).includes("打到一半"));
    for (const id of [...ready, "ink"]) for (const practice of [false, true]) {
      const html = show(createElement(KingFight, { p: at(28), at: friday, id, practice, onRecord: () => null, onLeave: none, onPractice: none }));
      assert.ok(html.includes(KING_BY_ID.get(id).name) && html.match(/king-options/) && html.includes("<small>練習</small>") === practice);
      assert.equal(html.match(/data-lost/g), null);
    }
    // The result names what was really won: the frame belongs to the monthly boss alone.
    for (const id of [...ready, "ink"]) {
      const start = at(28), { p, fight } = win(start, id), prize = k.prizeFor(start, id, k.kingWeek(friday));
      const done = prize => show(createElement(Result, { p, at: friday, fight, prize, had: 0, again: none, leave: none }));
      const html = done(id === "ink" ? k.prizeFor(start, id, k.kingMonth(friday)) : prize);
      assert.ok(html.includes(`打倒${KING_BY_ID.get(id).name}`) && html.includes(`+${KING_BY_ID.get(id).coins}`), id);
      assert.equal(html.includes("墨染終章框"), id === "ink", `${id} shows a frame it does not give`);
      assert.ok(!done(null).includes("king-loot"), "practice shows no prize");
    }
  });
} finally { await server.close(); }
if (failures.length) { console.error(`\n${failures.length} failed`); process.exit(1); }
console.log("V2.48 kings: all checks passed");
