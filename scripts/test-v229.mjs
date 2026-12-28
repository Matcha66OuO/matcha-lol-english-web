// V2.29: a true beginner's rank, cat names, and one table that ties every
// question to a rank and a TOEIC range. Checks that the three agree, that
// nobody meets a sudden jump, that picture and sound questions have one right
// answer, that stars pay once, and that saves from V2.27 keep what they had.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { RANK_DOC, rankTable } from "./rank-table.mjs";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage.ts");
  const e = await load("engine/adaptiveEngine.ts");
  const { ITEM_BY_ID, WORDS, isStarter } = await load("data/wordBank.ts");
  const { predictedScore } = await load("engine/predictedScore.ts");
  const { MASTER_STEP, RANKS, rankFromMmr, rankOfRating, rankView } = await load("engine/rankSystem.ts");
  const r = await load("engine/route.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { RouteGain, RouteStrip } = await load("components/Route.tsx");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const NOW = new Date(2027, 0, 11, 10).getTime();
  let seed = 29, clock = NOW;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const newcomer = () => e.enterVillage({ ...initialProgress(NOW), onboarded: true }, NOW);
  const at = (mmr, extra = {}) => ({ ...newcomer(), mmr, abilities: e.seedAbilities(mmr), rank: rankFromMmr(mmr), matchRun: { answers: [], firstWinBonus: 0 }, round: null, ...extra });
  const answer = (p, right) => {
    const { question } = p.round;
    p = e.startRankedClock({ ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson && { lessonDone: true }) } }, clock);
    return e.scoreRanked(p, question.options.findIndex(option => (option === question.answer) === right), clock += 5000);
  };
  // One whole match; `asked` lists what was served.
  const match = (p, right) => {
    p = e.enqueue({ ...p, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
    const asked = [];
    for (let i = 0; i < 7; i++) {
      if (i) p = e.enqueue(p);
      asked.push(p.round.question);
      p = answer(p, right(i));
    }
    return { asked, end: e.settleDuel(p) };
  };
  const live = [...ITEM_BY_ID.values()].filter(item => !item.archived);

  await check("ranks cover 100 to 990 without a gap and agree with the predicted score", () => {
    const ranges = RANKS.map(rank => rank.toeic.split("–").map(Number));
    assert.deepEqual([ranges[0][0], ranges.at(-1)[1]], [100, 990]);
    for (const [i, rank] of RANKS.entries()) {
      if (i) assert.equal(ranges[i][0], ranges[i - 1][1] + 1, rank.zh);
      const { total } = predictedScore(e.seedAbilities(rank.mmr));
      assert.ok(Math.abs(total - ranges[i][0]) <= 5, `${rank.zh}: starts at ${ranges[i][0]}, predicted ${total}`);
      assert.equal(rankView(rankFromMmr(rank.mmr)).info, rank);
    }
    assert.equal(rankOfRating(0), RANKS[0]);
  });

  await check("every question has a rank, every rank has questions, and the table says so", async () => {
    const counts = new Map(RANKS.map(rank => [rank, 0]));
    for (const item of live) counts.set(e.itemRank(item), counts.get(e.itemRank(item)) + 1);
    assert.ok(live.length > 9500);
    for (const [rank, count] of counts) assert.ok(count >= 450, `${rank.zh}: ${count}`);
    assert.equal(readFileSync(RANK_DOC, "utf8"), await rankTable(load), "run node scripts/rank-table.mjs --write");
  });

  await check("a match asks for the player's own rank or the next one over", () => {
    for (const [i, rank] of RANKS.entries()) {
      const mid = Math.round((rank.mmr + (RANKS[i + 1]?.mmr ?? 2600)) / 2);
      let p = at(mid, { played: 200 }), near = 0, all = 0;
      for (let round = 0; round < 12; round++) {
        const { asked, end } = match(p, n => n % 4 !== 1);
        for (const question of asked) { all += 1; near += Math.abs(RANKS.indexOf(e.itemRank(ITEM_BY_ID.get(question.id))) - i) <= 1; }
        p = { ...end, mmr: mid, abilities: e.seedAbilities(mid), rank: at(mid).rank };
      }
      assert.ok(near / all >= .8, `${rank.zh}: ${near}/${all}`);
    }
  });

  await check("questions get harder in small steps from zero to 600", () => {
    let last = 0;
    for (let mmr = 150; mmr <= 1000; mmr += 85) {
      let p = at(mmr, { played: 200 }), sum = 0, all = 0;
      for (let round = 0; round < 14; round++) {
        const { asked, end } = match(p, n => n % 4 !== 1);
        for (const question of asked) { sum += e.itemMmr(ITEM_BY_ID.get(question.id)); all += 1; }
        p = { ...end, mmr, abilities: e.seedAbilities(mmr), rank: at(mmr).rank };
      }
      const mean = sum / all;
      assert.ok(mean >= last - 25 && (!last || mean - last <= 140), `${mmr}: ${Math.round(last)} to ${Math.round(mean)}`);
      assert.ok(mean <= Math.max(300, mmr), `${mmr}: ${Math.round(mean)}`);
      last = mean;
    }
  });

  await check("a picture question has four different pictures and one right answer", () => {
    assert.ok(r.CLEAR_WORDS.length >= 150);
    for (const item of r.CLEAR_WORDS) {
      const question = e.makeQuestion(item, "enZh", "picture");
      const pictures = r.pictureOptions(question, item);
      assert.equal(new Set(question.options).size, 4, item.term);
      assert.equal(pictures?.length, 4, item.term);
      assert.equal(pictures[question.options.indexOf(question.answer)], r.pictureOf(item.id));
      assert.equal(question.answer, item.zh);
    }
    // No clear picture: the plain question, never an empty grid.
    const plain = WORDS.find(item => !r.hasClearPicture(item));
    assert.equal(e.makeQuestion(plain, "enZh", "picture").view, undefined);
  });

  await check("the very first match already asks with pictures", () => {
    for (let run = 0; run < 20; run++) assert.ok(match(newcomer(), () => true).asked.some(question => question.view === "picture"));
  });

  await check("a heard word does not show itself, and look-alike sounds are never asked that way", () => {
    const item = WORDS.find(word => isStarter(word) && r.canBeHeard(word));
    const question = e.makeQuestion(item, "enZh", "sound");
    assert.equal(question.view, "sound");
    const card = () => renderToStaticMarkup(createElement(QuestionCard, { question, picked: null, accent: "US", marked: false }));
    // A browser that cannot speak shows the word instead of an unanswerable question.
    assert.ok(card().includes(`>${item.term}<`));
    globalThis.window = { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), speechSynthesis: { getVoices: () => [], addEventListener() {}, removeEventListener() {} }, SpeechSynthesisUtterance: class {} };
    try { const html = card(); assert.ok(!html.includes(`>${item.term}<`) && html.includes("播放單字")); }
    finally { delete globalThis.window; }
    for (const term of ["son", "sun", "two", "write", "meat"]) if (ITEM_BY_ID.has(`v:${term}`))
      assert.equal(e.makeQuestion(ITEM_BY_ID.get(`v:${term}`), "enZh", "sound").view, undefined, term);
  });

  await check("themes list real beginner words, and stars pay once", () => {
    assert.equal(r.THEMES.length, 12);
    for (const theme of r.THEMES) {
      assert.ok(theme.words.length >= r.STAR_WORDS.at(-1), theme.name);
      for (const id of theme.words) assert.ok(ITEM_BY_ID.get(id)?.exampleZh, id);
    }
    const all = r.THEMES.flatMap(theme => theme.words);
    assert.equal(new Set(all).size, all.length);
    let p = newcomer(), stars = 0, gold = 0;
    const theme = r.themeOf(p.matchRun.theme);
    assert.equal(theme, r.THEMES[0]);
    for (let round = 0; round < 8 && !stars; round++) {
      const { end } = match(p, () => true);
      stars = end.matchRun.stars ?? 0;
      if (stars) {
        gold = r.payStars({ ...end, route: undefined }).coins;
        assert.equal(r.payStars(end).coins, 0, "paid twice");
        assert.equal(end.route[theme.id], stars);
        assert.match(text(renderToStaticMarkup(createElement(RouteGain, { progress: end, match: end.matchRun }))), /拿到 1 顆星/);
        assert.equal(reload(end).route[theme.id], stars);
        assert.equal(reload(end).matchRun.stars, stars);
      }
      p = end;
    }
    assert.equal(stars, 1, "no star in eight perfect matches");
    assert.equal(gold, r.STAR_GOLD[0]);
    assert.notEqual(r.currentTheme(p), theme, "one star everywhere first");
    assert.match(text(renderToStaticMarkup(createElement(RouteStrip, { progress: p }))), /生活關卡 2 \/ 12/);
  });

  await check("the new fields survive a reload, a save code and a merge; damaged ones are dropped", async () => {
    let p = newcomer();
    for (let i = 0; i < 2; i++) p = e.enqueue(answer(p, true));
    p = { ...p, route: { [r.THEMES[0].id]: 2, [r.THEMES[1].id]: 1 }, queue: { ...p.queue, difficulty: "bronze" } };
    for (const saved of [reload(p), await decodeSaveCode(await encodeSaveCode(p))]) {
      assert.equal(saved.round.question.view, "picture");
      assert.equal(saved.matchRun.theme, p.matchRun.theme);
      assert.deepEqual(saved.route, p.route);
      assert.equal(saved.queue.difficulty, "bronze");
    }
    const merged = mergeSaves(p, { ...p, route: { [r.THEMES[0].id]: 1, [r.THEMES[2].id]: 3 } });
    assert.deepEqual(merged.route, { [r.THEMES[0].id]: 2, [r.THEMES[1].id]: 1, [r.THEMES[2].id]: 3 });
    const broken = reload({ ...p, route: { nope: 1, [r.THEMES[0].id]: 9 }, matchRun: { ...p.matchRun, theme: "nope", stars: 7 }, queue: { ...p.queue, difficulty: "gold-ish" } });
    assert.ok(!broken.route && !broken.matchRun.theme && !broken.matchRun.stars);
    assert.equal(broken.queue.difficulty, "auto");
    assert.equal(broken.mmr, p.mmr);
  });

  await check("a save from V2.27 keeps its rank, points, coins and collection", () => {
    for (const [mmr, step] of [[430, 2], [700, 5], [1000, 9], [1500, 17], [2050, 25], [2600, 29]]) {
      const { route: _, ...old } = { ...at(mmr), rank: { step, lp: 63, zeroLosses: 0, promo: null }, peakStep: step + 1 > 30 ? 30 : step + 1,
        coins: 777, inventory: ["avatar-rank-bronze"], achievements: { owl: 5 }, version: 3 };
      old.queue = { ...old.queue, difficulty: 2 };
      const now = reload(old);
      for (const field of ["mmr", "rank", "peakStep", "coins", "inventory", "achievements", "queue"]) assert.deepEqual(now[field], old[field], `${mmr} ${field}`);
      // The next match moves the points by a match, never by a relabelling.
      const { end } = match(now, i => i % 2 === 0);
      assert.ok(Math.abs(end.rank.step * 100 + end.rank.lp - step * 100 - 63) <= 60, `${mmr}`);
    }
  });

  await check("choosing a rank serves only that rank", () => {
    for (const id of ["iron", "bronze", "platinum"]) {
      let p = at(id === "platinum" ? 1100 : 450, { queue: { ...e.DEFAULT_QUEUE, difficulty: id, mode: "enZh" } });
      for (let i = 0; i < 6; i++) {
        p = e.enqueue(p);
        assert.equal(e.itemRank(ITEM_BY_ID.get(p.round.question.id)).id, id);
        p = answer(p, true);
      }
    }
  });

  await check("articles still start at the rank worth 860", () => {
    assert.equal(rankView({ step: MASTER_STEP, lp: 0, zeroLosses: 0, promo: null }).info.toeic, "860–914");
  });

  await check("no old rank name or LP is left on screen", () => {
    const files = dir => readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? entry.name === "data" ? [] : files(`${dir}${entry.name}/`) : /\.tsx?$/.test(entry.name) ? [`${dir}${entry.name}`] : []);
    const old = /鐵牌|銅牌|銀牌|(?<!冠軍)金牌|白金|翡翠級|鐵／銅|宗師|菁英|\d LP|LP[^a-zA-Z_0-9 ]*[\u4e00-\u9fff]|[\u4e00-\u9fff] ?LP(?![a-zA-Z])/;
    const left = files("../src/").flatMap(file => readFileSync(new URL(file, import.meta.url), "utf8").split("\n")
      .flatMap((line, i) => old.test(line.replace(/(^|\s)\/\/.*$/, "").replace(/^\s*\*.*$/, "")) ? [`${file}:${i + 1} ${line.trim().slice(0, 90)}`] : []));
    assert.deepEqual(left, []);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("Ranks, question bands, themes and old saves passed.");
