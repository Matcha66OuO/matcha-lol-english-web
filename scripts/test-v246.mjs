// V2.46: festivals. They start and end by the calendar, one token a day has to
// be earned by answering, nothing earned is ever lost, and old saves are safe.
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
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { chestPool, COLLECTIBLES, collectionOf, unlockedCollectibles } = await load("engine/duel.ts");
  const { GOODS } = await load("engine/shop.ts");
  const { sourceOf } = await load("engine/profile.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { newActivity } = await load("engine/activity.ts");
  const { FESTIVALS } = await load("data/festivals.ts");
  const f = await load("engine/festival.ts");
  const { FestivalStrip, FestivalPage } = await load("components/Festival.tsx");
  const day = (month, date, hour = 10, year = 2027) => new Date(year, month - 1, date, hour).getTime();
  const player = (more = {}) => ({ ...initialProgress(day(1, 1)), onboarded: true, coins: 100, ...more });
  const reload = p => parseProgress(JSON.stringify(p), false);
  const spring = FESTIVALS.find(entry => entry.id === "spring"), words = f.wordsOf(spring);
  const answer = (p, at, right = 1, field = "casualWins") => f.creditFestival(p, { ...p, ...newActivity(p, at), [field]: (p[field] ?? 0) + right }, at);
  const learn = (p, term, at) => f.creditFestival(p, f.learnFestivalWord(p, term, at), at);
  const owns = (p, id) => unlockedCollectibles(p).some(item => item.id === id);

  await check("spring runs from 2/1 to 2/14, local time, and no other day", () => {
    assert.equal(f.festivalOn(day(1, 31, 23)), undefined);
    assert.equal(f.festivalOn(day(2, 1, 0))?.id, "spring");
    assert.equal(f.festivalOn(day(2, 14, 23))?.id, "spring");
    assert.equal(f.festivalOn(day(2, 15, 0)), undefined);
    assert.equal(f.festivalOn(day(2, 5, 10, 2026)), undefined);
    assert.equal(f.festivalStatus(player(), day(2, 1)).left, 14);
    assert.equal(f.festivalStatus(player(), day(2, 14)).left, 1);
  });

  await check("every festival: valid data, dates never overlap, rewards exist and are limited", () => {
    const taken = new Set();
    for (const festival of FESTIVALS) {
      for (const [year, [from, to]] of Object.entries(festival.dates)) for (let at = new Date(...from.split("-").map((n, i) => i === 1 ? n - 1 : +n)).getTime(), n = 0; ; at += 86400000, n++) {
        const date = new Date(at + 7200000), key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
        assert.ok(key.startsWith(year) && n < 31 && !taken.has(key), key);
        taken.add(key);
        if (key === to) { assert.ok(n + 1 > f.FRAME_AT, "days to spare"); break; }
      }
      for (const id of Object.values(festival.rewards)) {
        const item = COLLECTIBLES.find(entry => entry.id === id);
        assert.ok(item?.limited && !item.sale, id);
        assert.equal(sourceOf(item), "節日");
        assert.ok(!GOODS.some(good => good.id === id) && !chestPool(player()).some(good => good.id === id));
      }
      const all = f.wordsOf(festival);
      assert.equal(all.length, 20);
      for (const key of ["term", "zh"]) assert.equal(new Set(all.map(word => word[key])).size, 20, `${key} repeats`);
      for (const word of all) {
        for (const value of Object.values(word)) assert.ok(value);
        for (let round = 0; round < 8; round++) {
          const choices = f.festivalChoices(festival, word.term, round);
          assert.equal(new Set(choices).size, 4);
          assert.equal(choices.filter(zh => zh === word.zh).length, 1);
        }
      }
      const slots = new Set(all.map(word => f.festivalChoices(festival, word.term).indexOf(word.zh)));
      assert.equal(slots.size, 4, "the answer moves around");
    }
  });

  await check("five right answers in any mode make one token a day, and nothing else does", () => {
    for (const field of ["wins", "casualWins"]) {
      let p = player();
      for (let i = 1; i <= 4; i++) p = answer(p, day(2, 3), 1, field);
      assert.equal(f.tokensOf(p, "spring"), 0);
      p = answer(p, day(2, 3), 1, field);
      assert.equal(f.tokensOf(p, "spring"), 1);
      assert.equal(p.coins, 100 + f.TOKEN_GOLD);
      p = answer(p, day(2, 3), 30, field);
      assert.equal(f.tokensOf(p, "spring"), 1, "one a day");
      assert.equal(p.coins, 100 + f.TOKEN_GOLD);
    }
    const p = player();
    const brawl = f.creditFestival(p, { ...p, brawl: { ...p.brawl, paid: 6 } }, day(2, 3));
    assert.equal(f.tokensOf(brawl, "spring"), 1, "word brawl counts");
    const idle = { ...p, coins: 9000, played: p.played + 9, casualPlayed: 9 };
    assert.equal(f.creditFestival(p, idle, day(2, 3)), idle, "misses, claims and spending earn nothing");
    assert.equal(answer(p, day(3, 3), 9).festivals, undefined, "outside the festival nothing is stored");
  });

  await check("the count starts over each day; four tokens give the avatar and ten the frame", () => {
    let p = player();
    p = answer(p, day(2, 1), 4);
    p = answer(p, day(2, 2), 1);
    assert.equal(f.tokensOf(p, "spring"), 0, "yesterday's four do not carry over");
    for (let date = 2; date <= 11; date++) {
      p = reload(answer(p, day(2, date), 5));
      const tokens = date - 1;
      assert.equal(f.tokensOf(p, "spring"), tokens);
      assert.equal(owns(p, spring.rewards.avatar), tokens >= 4);
      assert.equal(owns(p, spring.rewards.frame), tokens >= 10);
    }
    assert.equal(owns(p, spring.rewards.title), false);
  });

  await check("turning the clock back never earns a day again or a missed one", () => {
    let p = player();
    for (const date of [3, 6]) p = answer(p, day(2, date), 5);
    for (const date of [6, 5, 4, 3]) p = answer(p, day(2, date), 5);
    assert.deepEqual(p.festivals.spring.days, ["2027-2-3", "2027-2-6"]);
    assert.equal(p.coins, 100 + 2 * f.TOKEN_GOLD);
    assert.equal(f.festivalStatus(p, day(2, 4)).open, false);
  });

  await check("words: learned once, counted once, all twenty give the title", () => {
    let p = player();
    words.slice(0, 5).forEach((word, i) => { p = learn(p, word.term, day(2, 2)); assert.equal(f.tokensOf(p, "spring"), i === 4 ? 1 : 0); });
    const again = learn(p, words[0].term, day(2, 3));
    assert.equal(again, p, "a known word is worth nothing the next day");
    assert.equal(learn(p, "v:eat", day(2, 3)), p);
    assert.equal(learn(p, words[6].term, day(5, 3)), p, "only while it is on");
    for (const word of words.slice(5)) p = learn(p, word.term, day(2, 3));
    assert.ok(owns(reload(p), spring.rewards.title));
    assert.equal(Object.keys(p.items).length, Object.keys(player().items).length, "ranked word records are untouched");
  });

  await check("next year goes on from what is there, and rewards stay", () => {
    let p = player({ festivals: { spring: { days: ["2027-2-1", "2027-2-2", "2027-2-3"], words: [words[0].term] } } });
    spring.dates[2028] = ["2028-1-20", "2028-2-2"];
    try {
      p = answer(p, day(1, 21, 10, 2028), 5);
      assert.equal(f.tokensOf(p, "spring"), 4);
      p = reload(p);
      assert.equal(f.tokensOf(p, "spring"), 4);
    } finally { delete spring.dates[2028]; }
    assert.ok(owns(p, spring.rewards.avatar));
  });

  await check("the collection hides a festival reward until it can be had, and never again once owned", () => {
    const shown = (p, at) => collectionOf(p, at).filter(item => item.festival).map(item => item.id);
    assert.deepEqual(shown(player(), day(1, 8)), []);
    assert.equal(shown(player(), day(2, 1)).length, 3);
    let p = player();
    for (let date = 1; date <= 4; date++) p = answer(p, day(2, date), 5);
    assert.deepEqual(shown(p, day(6, 1)), [spring.rewards.avatar]);
  });

  await check("old, broken and merged saves", () => {
    assert.equal(reload(player()).festivals, undefined);
    const broken = player({ festivals: { ghost: { days: ["2027-2-1"], words: [] }, spring: { days: ["2027-2-1", "2027-2-1", "2027-2-30", "2027-02-05", "2027-3-1", 5], words: [words[0].term, "nope", words[0].term], day: "2027-2-4", right: 999 } } });
    assert.deepEqual(reload(broken).festivals, { spring: { days: ["2027-2-1"], words: [words[0].term], day: "2027-2-4", right: 5 } });
    for (const junk of [5, [], "x", null, { spring: 3 }, { spring: { days: 1, words: {} } }]) assert.equal(reload(player({ festivals: junk })).festivals, undefined);
    const a = player({ festivals: { spring: { days: ["2027-2-1", "2027-2-3"], words: [words[0].term], day: "2027-2-4", right: 3 } } });
    const b = player({ festivals: { spring: { days: ["2027-2-1", "2027-2-2"], words: [words[1].term], day: "2027-2-4", right: 4 } } });
    for (const merged of [mergeSaves(a, b), mergeSaves(b, a)]) {
      assert.deepEqual(merged.festivals.spring.days, ["2027-2-1", "2027-2-2", "2027-2-3"]);
      assert.equal(merged.festivals.spring.words.length, 2);
      assert.equal(merged.festivals.spring.right, 4);
    }
    assert.deepEqual(mergeSaves(a, player()).festivals, a.festivals);
  });

  await check("the strip shows only during the festival and says what to do", () => {
    const strip = (p, at) => renderToStaticMarkup(createElement(FestivalStrip, { p, at }));
    assert.equal(strip(player(), day(1, 31)), "");
    assert.match(strip(player(), day(2, 1)), /答對 0 \/ 5 題，拿今天的紅包/);
    assert.match(strip(answer(player(), day(2, 1), 5), day(2, 1)), /再 3 個換「醒獅貓」/);
    const page = renderToStaticMarkup(createElement(FestivalPage, { p: player(), at: day(2, 1), close() {} }));
    for (const text of ["剩 14 天", "醒獅貓", "燈籠鞭炮框", "年獸剋星", "吃團圓飯"]) assert.ok(page.includes(text), text);
    assert.match(renderToStaticMarkup(createElement(FestivalPage, { p: player(), at: day(2, 15), close() {} })), /活動結束了/);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`\n${failures.length} check(s) failed`); process.exit(1); }
console.log("V2.46 festivals: all checks passed");
