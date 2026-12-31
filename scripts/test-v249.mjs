// V2.49: the reading mode keeps a level of its own. It follows how well the
// texts are read, the next visit goes on from there, and a text left half-way waits.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const e = await load("engine/adaptiveEngine.ts");
  const R = await load("engine/reading.ts");
  const { ITEM_BY_ID, PASSAGE_ITEMS, READING7_ITEMS, READS_ITEMS } = await load("data/wordBank.ts");
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { rankFromMmr } = await load("engine/rankSystem.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { draw } = await load("engine/practice.ts");
  const { Reading } = await load("views/Reading.tsx");
  const DAY = 86400000, NOW = new Date(2027, 0, 4, 10).getTime();
  let seed = 5, clock = NOW;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const reload = p => parseProgress(JSON.stringify(p), false);
  const at = (rating, extra = {}) => ({ ...initialProgress(), mmr: rating, abilities: e.seedAbilities(rating), rank: rankFromMmr(rating), ...extra });
  const level = (score, extra = {}) => at(1000, { reading: { level: score, run: 0, at: NOW }, ...extra });
  const texts = (shelf, count) => R.textsOn(shelf).filter(text => text.items.length === count).map(text => text.items);
  const read = (p, items, right, now = clock += 60_000) => {
    p = R.openText(p, items, now);
    items.forEach((item, i) => { p = R.scoreReading(p, R.readingQuestion(item), right(i), now); });
    return R.finishText(p, p.reading.open.answers, now);
  };
  const all = () => true, none = () => false;
  const three = texts("medium", 3), one = texts("short", 1);

  await check("two texts without a mistake make the next one harder, and then every one", () => {
    let p = level(600);
    const seen = three.slice(0, 4).map(items => R.readingLevel(p = read(p, items, all)));
    assert.deepEqual(seen, [600, 650, 700, 750]);
    // One mistake breaks the row without a step down.
    p = read(level(600), three[0], all);
    p = read(p, three[1], i => i > 0);
    assert.equal(R.readingLevel(p), 600);
    p = read(p, three[2], all);
    assert.equal(R.readingLevel(p), 600);
    assert.equal(R.readingLevel(read(p, three[3], all)), 650);
  });

  await check("more wrong than right makes the next one easier at once", () => {
    assert.equal(R.readingLevel(read(level(600), three[0], none)), 550);
    assert.equal(R.readingLevel(read(level(600), three[0], i => i === 0)), 550);
    assert.equal(R.readingLevel(read(level(600), texts("medium", 2)[0], i => i === 0)), 600);
    // The ends hold.
    assert.equal(R.readingLevel(read(level(100), three[0], none)), 100);
    let top = level(950);
    for (const items of three.slice(0, 4)) top = read(top, items, all);
    assert.equal(R.readingLevel(top), 950);
  });

  await check("a text with one question counts for less", () => {
    let p = level(600);
    const seen = one.slice(0, 9).map(items => R.readingLevel(p = read(p, items, all)));
    assert.deepEqual(seen, [600, 600, 600, 600, 600, 650, 650, 650, 700]);
    const once = read(level(600), one[0], none);
    assert.equal(R.readingLevel(once), 600);
    assert.equal(R.readingLevel(read(once, one[1], none)), 550);
  });

  await check("a text known by heart moves nothing", () => {
    let p = read(level(600), three[0], all);
    for (let i = 0; i < 5; i++) p = read(p, three[0], all);
    assert.equal(R.readingLevel(p), 600);
    assert.equal(R.readingLevel(read(p, three[0], none)), 600);
  });

  await check("the rank is only the first guess, and ranked matches never move the level", () => {
    for (const [rating, low, high] of [[120, 100, 150], [700, 450, 500], [1000, 600, 600], [1700, 800, 800], [2000, 850, 900], [2600, 950, 950]]) {
      const first = R.readingLevel(at(rating));
      assert.ok(first >= low && first <= high, `${rating}: ${first}`);
    }
    const p = read(at(1000), three[0], all);
    assert.equal(R.readingLevel({ ...p, rank: rankFromMmr(2500), mmr: 2500, abilities: e.seedAbilities(2500) }), R.readingLevel(p));
    // Someone who read here before this version starts from the reading ability.
    let old = at(2000);
    for (const items of three.slice(0, 3)) for (const item of items) old = R.scoreReading(old, R.readingQuestion(item), true, NOW);
    old = { ...old, abilities: { ...old.abilities, reading: e.seedAbilities(900).reading } };
    assert.equal(old.reading, undefined);
    assert.ok(R.readingLevel(old) < 600, String(R.readingLevel(old)));
  });

  await check("the next visit goes on from the same level, after an easier first text", () => {
    const p = reload(read(level(700), three[0], all, NOW));
    assert.equal(R.readingLevel(p), 700);
    assert.deepEqual([0, 1, 7, 8, 200].map(days => R.warmUp(p, NOW + days * DAY)), [0, 1, 1, 2, 2]);
    assert.equal(R.warmUp(p, NOW - 3 * DAY), 0, "a clock turned back is no new day");
    const mean = days => {
      const picks = Array.from({ length: 60 }, () => R.textLevel(R.pickText(p, "medium", undefined, Math.random, NOW + days * DAY)[0]));
      return picks.reduce((a, b) => a + b, 0) / picks.length;
    };
    assert.ok(mean(0) > mean(1) && mean(1) > mean(9), [mean(0), mean(1), mean(9)].join(" "));
    // Read well after a week away: straight back.
    assert.ok(R.readingLevel(read(p, three[1], all, NOW + 9 * DAY)) >= 700);
  });

  await check("texts match the level, and a new one far too hard waits", () => {
    for (const score of [450, 500, 550, 600, 650, 700, 750, 800, 850]) for (let i = 0; i < 10; i++) {
      const p = level(score), shelf = R.suggestedShelf(p), found = R.textLevel(R.pickText(p, shelf, undefined, Math.random, NOW)[0]);
      assert.ok(Math.abs(found - score) <= 75, `${score}: ${shelf} ${found}`);
    }
    for (const [score, shelf] of [[150, "short"], [350, "short"], [450, "medium"], [700, "medium"], [800, "long"], [900, "long"]]) assert.equal(R.suggestedShelf(level(score)), shelf);
    // Every medium text near 450 read: an old one again before one at 850.
    let p = level(450);
    for (const text of R.textsOn("medium").filter(text => text.level <= 600)) for (const item of text.items) p = R.scoreReading(p, R.readingQuestion(item), true, NOW);
    assert.equal(R.suited(p, "medium"), 0);
    assert.notEqual(R.suggestedShelf(p), "medium");
    for (let i = 0; i < 20; i++) assert.ok(R.textLevel(R.pickText(p, "medium", undefined, Math.random, NOW)[0]) <= 600);
  });

  await check("no level is short of texts of its own length", () => {
    for (const [i, { from, shelves }] of R.LENGTHS.entries()) {
      const end = R.LENGTHS[i + 1]?.from ?? 991;
      assert.ok(R.textsOn(shelves[0]).filter(text => text.level >= from && text.level < end).length >= 14, String(from));
    }
    assert.ok(R.textsOn("short").filter(text => text.level < 250).length >= 20);
  });

  await check("a text left half-way waits in the save and is paid once", () => {
    const items = three[0];
    let p = R.openText(level(600, { coins: 0 }), items, NOW);
    assert.deepEqual(R.openedText(reload(p)).answers, []);
    const first = R.readingQuestion(items[0]);
    p = reload(R.scoreReading(p, first, true, NOW, 1, first.answer));
    const left = R.openedText(p);
    assert.equal(left.items[0].id, items[0].id);
    assert.deepEqual(left.answers, [{ id: items[0].id, correct: true, gold: 12, picked: first.answer }]);
    assert.equal(p.coins, 0);
    for (const item of items.slice(1)) p = R.scoreReading(p, R.readingQuestion(item), true, NOW + DAY);
    const done = R.finishText(p, p.reading.open.answers, NOW + DAY);
    assert.equal(done.coins, 3 * 12 * 2);
    assert.equal(done.articlesRead, 1);
    assert.equal(R.openedText(done), undefined);
    // Another text instead: what was answered is paid, once, and giving up a hard one counts.
    const half = R.scoreReading(R.openText(level(600, { coins: 0 }), items, NOW), first, true, NOW);
    const other = R.openText(half, three[1], NOW);
    assert.equal(other.coins, 12);
    assert.equal(other.articlesRead, 0);
    assert.equal(R.openText(other, three[2], NOW).coins, 12);
    assert.equal(R.readingLevel(other), 600);
    let hard = R.openText(level(600), items, NOW);
    for (const item of items.slice(0, 2)) hard = R.scoreReading(hard, R.readingQuestion(item), false, NOW);
    assert.equal(R.readingLevel(R.openText(hard, three[1], NOW)), 550);
  });

  await check("older and damaged saves load, and two devices merge", () => {
    const { reading: _, ...old } = at(1300, { coins: 55 });
    assert.equal(reload(old).reading, undefined);
    assert.equal(reload(old).coins, 55);
    const id = three[0][0].id, answer = { id, correct: true, gold: 12 };
    for (const broken of [5, null, {}, { level: "600", run: 0, at: 0 }, { level: 5000, run: 0, at: 0 }]) assert.equal(reload({ ...old, reading: broken }).reading, undefined);
    const keep = open => reload({ ...old, reading: { level: 600, run: 2, at: 9, open } }).reading;
    const plain = { level: 600, run: 2, at: 9 };
    assert.deepEqual(keep(undefined), plain);
    for (const open of ["x", { id: "nope", answers: [] }, { id, answers: 3 }, { id, answers: [{ ...answer, gold: 9999 }] }, { id, answers: [{ ...answer, correct: false }] },
      { id, answers: [{ ...answer, id: three[0][1].id }] }, { id, answers: [null] }, { id, answers: Array(4).fill(answer) }]) assert.deepEqual(keep(open), plain, JSON.stringify(open));
    assert.deepEqual(keep({ id, answers: [{ ...answer, picked: "made up" }] }).open.answers, [answer]);
    assert.equal(reload({ ...old, reading: { level: 600, run: 99, at: -1 } }).reading.run, 0);
    const a = level(700), b = { ...level(500), reading: { level: 500, run: 0, at: NOW + 1 } };
    for (const merged of [mergeSaves(a, b), mergeSaves(b, a)]) assert.equal(merged.reading.level, 500);
    assert.equal(mergeSaves(a, at(1000)).reading.level, 700);
    assert.equal(mergeSaves(at(1000), a).reading.level, 700);
  });

  await check("the new texts stay in the reading mode", () => {
    const own = new Set(READS_ITEMS.map(item => item.id));
    assert.ok(own.size >= 141);
    for (const item of [...READING7_ITEMS, ...PASSAGE_ITEMS]) assert.ok(!own.has(item.id), item.id);
    for (const id of own) assert.ok(ITEM_BY_ID.has(id));
    for (let i = 0; i < 300; i++) assert.ok(!own.has(draw(3, [], false, 700, undefined, undefined, at(700)).id));
    for (const rating of [700, 2300]) for (let i = 0; i < 60; i++)
      assert.ok(!own.has(e.enqueue({ ...at(rating), recent: [] }, { ...e.DEFAULT_QUEUE, mode: "reading7" }).round.question.id));
  });

  await check("the screen names the level, never a rank", () => {
    const noop = () => {};
    const html = p => renderToStaticMarkup(createElement(Reading, { p, at: NOW, onOpen: noop, onAnswer: noop, onFinish: noop, onLeave: noop, onAccent: noop, onStar: noop }));
    const shelves = html(level(650));
    assert.match(shelves, /約 650 分的文章/);
    assert.doesNotMatch(shelves, /奶貓|街貓|獵貓|劍貓|騎士貓|將軍貓|傳奇貓|大師貓|貓神|喵上王者|接著讀上次/);
    const open = R.scoreReading(R.openText(level(650), three[0], NOW), R.readingQuestion(three[0][0]), true, NOW);
    assert.match(html(open), /接著讀上次那篇.*1 \/ 3 題/s);
    assert.match(html({ ...level(650), reading: { level: 650, run: 0, at: NOW - 9 * DAY } }), /好久不見/);
  });
} finally {
  await server.close();
}
if (failures.length) {
  console.error(`\n${failures.length} checks failed: ${failures.join(", ")}`);
  process.exitCode = 1;
} else console.log("V2.49 checks passed");
