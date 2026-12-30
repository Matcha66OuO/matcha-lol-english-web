// V2.35: the hardest goal of each mode is one outstanding try. Checks that each
// record counts only what it says, that it survives reloads, save codes and
// merges, that older saves lose nothing, and that the goals sit where simulated
// players can reach them without getting them for free.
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
  const d = await load("engine/duel.ts");
  const pr = await load("engine/profile.ts");
  const boss = await load("engine/boss.ts");
  const brawl = await load("engine/brawl.ts");
  const { scoreDrill, makeQuestion, milestones, itemMmr } = await load("engine/adaptiveEngine.ts");
  const { scoreReading, readingQuestion, textsOn } = await load("engine/reading.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { WORDS } = await load("data/wordBank.ts");
  const { AchievementWall } = await load("components/AchievementWall.tsx");
  const { AvatarSkin, SummitContext } = await load("components/AvatarSkin.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const DAY = 86400000, monday = new Date(2027, 0, 4, 10).getTime();
  const fresh = initialProgress(monday);
  const owns = (p, id) => d.unlockedCollectibles(p).some(item => item.id === id);
  const has = (p, id) => Object.hasOwn(p.achievements ?? {}, id);

  await check("one goal and one title for each mode, on that mode's page", () => {
    for (const [mode, { id, name }] of Object.entries(d.SUMMITS)) {
      const page = d.ACHIEVEMENT_PAGES.find(entry => entry.id === mode);
      assert.deepEqual(page.series.at(-1).steps, [[id, name]]);
      const prizes = d.COLLECTIBLES.filter(item => item.achievement === id);
      assert.deepEqual(prizes.map(item => [item.kind, item.rarity, item.limited]), [["title", "傳說", true]], mode);
      assert.equal(pr.rewardFor(id), 200);
      assert.equal(pr.tierFor(id), "傳說");
    }
  });

  // --- 自由練習 ---------------------------------------------------------------
  const drill = (p, i, right, combo, at = monday + i * 20000, ...rest) =>
    scoreDrill(p, { ...makeQuestion(WORDS[i], "enZh"), practiceTurn: p.practiceTurns ?? 0 }, right, at, combo, ...rest);
  await check("自由練習: fifteen in a row in one sitting", () => {
    let p = fresh;
    for (let i = 0; i < 14; i++) p = drill(p, i, true, i + 1);
    assert.deepEqual([p.records.drill, has(p, "flow-15")], [14, false]);
    const done = drill(p, 14, true, 15);
    assert.ok(has(done, "flow-15") && owns(done, "title-flow") && owns(done, "frame-summit"));
    const missed = drill(p, 14, false, 0);
    assert.deepEqual([missed.records.drill, missed.records.drillRun], [14, 0]);
    // Coming back later starts at one again, whatever the save remembers.
    assert.equal(drill(p, 14, true, 1).records.drillRun, 1);
  });
  await check("自由練習: warm-ups, set lists, own cards and repeats add nothing", () => {
    let p = drill(drill(fresh, 0, true, 1), 1, true, 2);
    assert.equal(p.records.drill, 2);
    assert.deepEqual(drill(p, 2, true, 3, monday + 60000, true).records, p.records, "the campaign warm-up");
    assert.equal(drill(p, 2, true, 3, monday + 60000, false, true).records.drill, 2, "a set list");
    const card = scoreDrill(p, { id: "own", mode: "enZh", answer: "a", options: ["a"], card: { word: "own", meaning: "a" } }, true, monday + 60000, 3);
    assert.equal(card.records.drill, 2, "an own card");
    assert.equal(drill(p, 1, true, 3, monday + 90000).records.drill, 2, "a question from a minute ago");
    assert.equal(drill(p, 1, true, 3, monday + 3600000).records.drill, 3, "and an hour later it counts");
  });

  // --- 閱讀 -------------------------------------------------------------------
  await check("閱讀: twelve in a row over several days, first readings only", () => {
    const items = textsOn("short").flatMap(entry => entry.items).slice(0, 14);
    const read = (p, item, right, at) => scoreReading(p, readingQuestion(item), right, at);
    let p = fresh;
    items.slice(0, 11).forEach((item, i) => { p = reload(read(p, item, true, monday + i * DAY / 3)); });
    assert.deepEqual([p.records.read, p.records.readRun, has(p, "insight-12")], [11, 11, false]);
    const again = read(p, items[0], true, monday + 5 * DAY);
    assert.equal(again.records.read, 11, "a text read before adds nothing");
    assert.equal(read(p, items[0], false, monday + 5 * DAY).records.readRun, 11, "and ends nothing");
    assert.ok(has(read(p, items[11], true, monday + 5 * DAY), "insight-12"));
    const missed = read(p, items[11], false, monday + 5 * DAY);
    assert.deepEqual([missed.records.read, missed.records.readRun], [11, 0]);
  });

  // --- 模擬考 -----------------------------------------------------------------
  await check("模擬考: 860 counts, a paper sat again within a month does not", () => {
    const exam = (form, total, at, answered = [13, 12]) => ({ form, at, right: [6, 6], answered, parts: [1, 2, 3, 2, 2, 1, 1], total, listening: [200, 260], reading: [200, 260] });
    const best = exams => d.bestScore({ ...fresh, exams });
    assert.equal(best(undefined), 0);
    assert.equal(best([exam("m15a", [790, 900], monday)]), 845);
    assert.equal(best([exam("m15a", [830, 890], monday)]), 860);
    const first = exam("m15a", [600, 700], monday);
    assert.equal(best([exam("m15a", [850, 950], monday + 3 * DAY), first]), 650);
    assert.equal(best([exam("m15a", [850, 950], monday + 31 * DAY), first]), 900);
    assert.equal(best([exam("m15b", [850, 950], monday + 3 * DAY), first]), 900);
    assert.equal(best([exam("m15a", [850, 950], monday, [2, 12])]), 0, "a blank half gives no score");
    const p = milestones({ ...fresh }, { ...fresh, exams: [exam("m15a", [830, 890], monday)] }, monday);
    assert.ok(has(p, "cert-860") && owns(p, "title-honours"));
  });

  // --- 魔王 -------------------------------------------------------------------
  // One day of play worth `raw` points, through the same door as the app.
  const hit = (p, raw, at) => {
    const after = boss.creditBoss(p, { ...p, wins: p.wins + raw / boss.HIT.right, played: p.played + raw / boss.HIT.right }, at);
    return milestones(p, after, at);
  };
  await check("魔王: counts the days it was hurt, not the days in between", () => {
    const start = boss.startBoss(fresh, monday);
    let p = hit(start, 14000, monday);
    assert.deepEqual([p.boss.days, p.records?.hunt], [1, undefined]);
    p = hit(p, 200, monday + 3600000);
    assert.equal(p.boss.days, 1, "the same day once");
    const won = hit(reload(p), 14000, monday + 4 * DAY);
    assert.deepEqual([won.boss.days, won.records.hunt], [2, 2]);
    assert.ok(has(won, "swift-1") && owns(won, "title-swift"));
    let slow = start;
    for (let day = 0; day < 5; day++) slow = hit(slow, 3200, monday + day * DAY);
    assert.deepEqual([slow.records.hunt, has(slow, "swift-1")], [5, false]);
    // Next week is a new try, and a slower win never spoils the record.
    let next = hit(won, 3200, monday + 7 * DAY);
    assert.equal(next.boss.days, 1);
    for (let day = 8; day < 13; day++) next = hit(next, 3200, monday + day * DAY);
    assert.equal(next.records.hunt, 2);
  });
  await check("魔王: a week half fought before the update sets no record", () => {
    const { days: _, ...run } = boss.startBoss(fresh, monday).boss;
    const old = reload({ ...fresh, boss: { ...run, hurt: 9000, day: "2027-1-4", today: 9000 } });
    const won = hit(old, 14000, monday + DAY);
    assert.ok(won.trophies.overtime && !won.records?.hunt && !has(won, "swift-1"));
    const untouched = reload({ ...fresh, boss: run });
    assert.equal(hit(untouched, 3200, monday).boss.days, 1, "one not hurt yet starts counting");
  });

  // --- saves ------------------------------------------------------------------
  await check("records survive reloads, save codes and merges; broken ones are dropped", async () => {
    const p = { ...fresh, records: { drill: 12, drillRun: 4, read: 9, readRun: 9, hunt: 3 } };
    assert.deepEqual(reload(p).records, p.records);
    assert.deepEqual((await decodeSaveCode(await encodeSaveCode(p))).records, p.records);
    const phone = { ...fresh, records: { drill: 7, read: 11, readRun: 2, hunt: 2 } };
    const merged = reload(mergeSaves(p, phone)).records;
    assert.deepEqual([merged.drill, merged.read, merged.hunt], [12, 11, 2]);
    assert.deepEqual(reload(mergeSaves(fresh, phone)).records, phone.records);
    assert.equal(reload(fresh).records, undefined, "an old save gains nothing by itself");
    for (const junk of [5, [], "x", { drill: -1, hunt: 0 }, { drill: "9", read: NaN, hunt: 99 }]) assert.equal(reload({ ...fresh, records: junk }).records, undefined);
    assert.equal(reload({ ...fresh, records: { drill: 3, drillRun: 900 } }).records.drillRun, 3);
  });
  await check("an older save is paid for what it already did, once", () => {
    const old = { ...fresh, coins: 10, bestDuelStreak: 11, brawl: { best: 1240, combo: 33, rounds: 9, paid: 50, day: "", today: 0, filed: 0, recent: [] } };
    const next = milestones(reload(old), reload(old), monday);
    assert.ok(has(next, "duels-10") && has(next, "points-1000"));
    assert.equal(d.summitGems(next), "101000");
    assert.equal(next.coins, 10);
    const paid = ["duels-10", "points-1000"].reduce(pr.claimReward, next);
    assert.equal(paid.coins, 410);
    assert.equal(pr.claimReward(paid, "duels-10"), paid);
    assert.equal(reload({ ...next, equipped: { ...fresh.equipped, frame: "frame-summit", title: "title-thousand" } }).equipped.frame, "frame-summit");
    assert.notEqual(reload({ ...fresh, equipped: { ...fresh.equipped, frame: "frame-summit" } }).equipped.frame, "frame-summit");
  });

  // --- how hard ---------------------------------------------------------------
  await check("單字亂鬥: 1,000 points is rare for a quick player and out of reach by guessing", () => {
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const share = (skill, ms, knows) => {
      let high = 0;
      for (let i = 0; i < 60; i++) {
        let round = brawl.newRound({ ...fresh, abilities: { ...fresh.abilities, vocab: { ...fresh.abilities.vocab, rating: 1200 } } }, random), left = brawl.ROUND_MS;
        while (left > 0) {
          left -= ms * (.7 + random() * .7);
          const right = knows && random() < 1 / (1 + 10 ** ((round.q.word.rating - skill) / 400)) ? random() > .03 : random() < .33;
          const step = brawl.answerBrawl(round, right ? round.q.word.zh : round.q.options.find(zh => zh !== round.q.word.zh), random);
          round = step.round; left = Math.min(brawl.ROUND_MS, left + step.verdict.time);
        }
        high += round.score >= 1000;
      }
      return high / 60;
    };
    assert.equal(share(1200, 500, false), 0, "guessing");
    const quick = share(1550, 1200, true);
    assert.ok(quick > .08 && quick < .75, String(quick));
    assert.ok(itemMmr(WORDS[0]) > 0);
  });

  // --- on screen --------------------------------------------------------------
  await check("each page shows the goal, the best try and one claim button", () => {
    const wall = (p, start, extra = {}) => renderToStaticMarkup(createElement(AchievementWall, { p, start, ...extra }));
    const p = { ...fresh, bestDuelStreak: 7, brawl: { best: 840, combo: 21, rounds: 9, paid: 50, day: "", today: 0, filed: 0, recent: [] }, records: { drill: 9, read: 5, readRun: 2, hunt: 3 } };
    const say = { ranked: "7 連勝", drill: "連對 9 題", brawl: "840 分", read: "連對 5 題", exam: "還沒有紀錄", king: "3 天" };
    for (const [mode, best] of Object.entries(say)) {
      const html = text(wall(p, mode));
      assert.ok(html.includes(`我的最佳紀錄${best}`), mode);
      assert.equal(html.split(d.SUMMITS[mode].name).length, 2, `${mode} is listed once`);
    }
    assert.match(text(wall(p, "all")), /最高挑戰 0 \/ 6/);
    assert.doesNotMatch(text(wall(p, "ranked", { locked: true })), /7 連勝/, "a hidden result is not given away");
    assert.doesNotMatch(text(wall(p, "all", { locked: true })), /最佳：7 連勝/);
    const won = { ...p, achievements: { "points-1000": monday }, brawl: { ...p.brawl, best: 1310 } };
    assert.match(text(wall(won, "brawl")), /已完成.*1,310 分.*領取 \+200 金幣/s);
    assert.doesNotMatch(text(wall({ ...won, claimed: ["points-1000"] }, "brawl")), /領取 \+200/);
  });
  await check("the frame lights one gem per goal", () => {
    const art = gems => renderToStaticMarkup(createElement(SummitContext, { value: gems }, createElement(AvatarSkin, { frame: "frame-summit" })));
    const dark = html => html.split("#26324c").length - 1;
    assert.deepEqual(["", "100000", "110100", "111111"].map(gems => dark(art(gems))), [6, 5, 3, 0]);
    assert.ok(art("111111").includes("fx-orbit") && !art("111110").includes("fx-orbit"));
    for (const gems of ["", "111111"]) assert.doesNotMatch(art(gems), /undefined|NaN/);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("V2.35 每個模式的最高挑戰：全部通過");
