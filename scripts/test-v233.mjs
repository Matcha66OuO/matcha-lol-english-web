// V2.33: every mode has its own rewards, achievements are shown by mode, and
// badges and titles are only ever earned. Checks that no older save loses
// anything, gets what it already played for, and that nothing pays twice.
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
  const shop = await load("engine/shop.ts"), { goodOf } = shop;
  const pr = await load("engine/profile.ts");
  const { scoreDrill, makeQuestion, milestones } = await load("engine/adaptiveEngine.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { localDay } = await load("engine/activity.ts");
  const { WORDS } = await load("data/wordBank.ts");
  const { nextMilestone } = await load("engine/reading.ts");
  const { AchievementWall } = await load("components/AchievementWall.tsx");
  const { AvatarSkin } = await load("components/AvatarSkin.tsx");
  const { ProfileView } = await load("views/ProfileView.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const now = new Date(2026, 11, 30, 10).getTime();
  const fresh = initialProgress(now);
  const exam = (form, total, at, answered = [13, 12]) => ({ form, at, right: [6, 6], answered, parts: [1, 2, 3, 2, 2, 1, 1], total, listening: [200, 260], reading: [200, 260] });
  const brawl = (rounds, combo) => ({ best: 900, combo, rounds, paid: 50, day: "", today: 0, filed: 0, recent: [] });
  const owns = (p, id) => d.unlockedCollectibles(p).some(item => item.id === id);

  await check("badges and titles never come out of a chest or the shop", () => {
    const pool = d.chestPool(fresh);
    assert.ok(!pool.some(item => item.kind === "badge" || item.kind === "title"));
    assert.equal(pool.length, 51);
    const rich = { ...fresh, coins: 99999 };
    for (const item of d.COLLECTIBLES.filter(item => ["badge", "title"].includes(item.kind)))
      assert.ok(!goodOf(item.id) && shop.buy({ ...rich, shop: { day: "2099-1-1", items: [item.id], spent: 0 } }, item.id).coins === rich.coins, item.id);
  });

  await check("the ones already drawn from a chest stay owned and worn", () => {
    const moved = ["title-commuter", "title-meeting", "title-inbox", "title-deadline", "badge-grammar", "badge-vocab", "badge-reading", "badge-listening"];
    const old = { ...fresh, inventory: moved, equipped: { ...fresh.equipped, title: "title-deadline", badges: ["badge-vocab"] } };
    delete old.drillCorrect;
    const back = reload(old);
    for (const id of moved) assert.ok(owns(back, id), id);
    assert.equal(back.equipped.title, "title-deadline");
    assert.deepEqual(back.equipped.badges, ["badge-vocab"]);
    assert.equal(back.drillCorrect, 0);
  });

  await check("every achievement sits on one page, can be reached and keeps its pay", () => {
    const ids = d.ACHIEVEMENTS.map(([id]) => id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids.length, 77); // 66 here, the six hardest goals, and the five easier ones they were in V2.35
    // What each one paid in V2.32. A changed amount would move old players' coins.
    const paid = { "weak-1": 25, "weak-5": 50, "weak-20": 100, "double-1": 25, "double-5": 50, "double-10": 75, "talk-1": 25, "talk-10": 50, "talk-30": 75,
      "spell-5": 25, "spell-25": 50, "spell-100": 100, "duels-2": 25, "duels-3": 50, "duels-5": 75, "climb-1": 25, "climb-5": 50, "climb-10": 75,
      "read-5": 25, "read-20": 50, "read-50": 75, "correct-100": 50, "correct-1000": 100, diamond: 100, "final-990": 100, "grammar-80": 100, "streak-10": 50, "wins-10": 50, "matches-50": 50, "daily-7": 50, gold: 25, owl: 25 };
    for (const [id, gold] of Object.entries(paid)) assert.equal(pr.rewardFor(id), gold, id);
    for (const item of d.COLLECTIBLES) if (item.achievement) assert.ok(ids.includes(item.achievement), `${item.id} waits for ${item.achievement}`);
    for (const mode of Object.values(d.MODE_REWARDS)) for (const id of mode) assert.ok(ids.includes(id), id);
  });

  await check("an older save gets what it already played for, once", () => {
    const old = { ...fresh, articlesRead: 12, brawl: brawl(9, 34), exams: [exam("m15b", [560, 700], now - 5), exam("m15a", [440, 560], now - 9)],
      trophies: { overtime: { kills: 2, last: "2026-12-28" } }, coins: 10 };
    delete old.drillCorrect;
    const next = milestones(reload(old), reload(old), now);
    const got = ["read-1", "read-5", "read-10", "brawl-3", "chain-30", "exam-1", "king-1"];
    for (const id of got) assert.ok(next.achievements[id], id);
    for (const id of ["read-20", "brawl-50", "chain-50", "exam-3", "king-8", "drill-30"]) assert.ok(!next.achievements[id], id);
    for (const id of ["badge-reading", "avatar-otter", "badge-vocab", "title-quick", "badge-listening"]) assert.ok(owns(next, id), id);
    assert.equal(next.coins, 10, "coins wait to be claimed");
    assert.equal(milestones(next, next, now + 5), next);
    const paid = got.reduce(pr.claimReward, next);
    assert.ok(paid.coins > 10);
    assert.equal(got.reduce(pr.claimReward, paid), paid);
    assert.deepEqual(reload(next).achievements, next.achievements);
  });

  await check("自由練習 counts right answers in the mode itself, not the warm-up or a repeat", () => {
    const question = { ...makeQuestion(WORDS[0], "enZh"), practiceTurn: 0 };
    let p = scoreDrill(fresh, question, true, now, 1);
    assert.deepEqual([p.drillCorrect, p.quests.drills], [1, 1]);
    assert.equal(scoreDrill(p, question, true, now, 1), p, "the same question again is ignored");
    p = scoreDrill(p, { ...makeQuestion(WORDS[1], "enZh"), practiceTurn: p.practiceTurns }, false, now);
    p = scoreDrill(p, { ...makeQuestion(WORDS[2], "enZh"), practiceTurn: p.practiceTurns }, true, now, 1, true);
    assert.deepEqual([p.drillCorrect, p.quests.drills], [1, 1]);
    assert.equal(p.casualWins, 2);
    const at29 = { ...p, drillCorrect: 29 };
    const at30 = scoreDrill(at29, { ...makeQuestion(WORDS[3], "enZh"), practiceTurn: p.practiceTurns }, true, now, 1);
    assert.ok(at30.achievements["drill-30"] && owns(at30, "badge-grammar") && !owns(at29, "badge-grammar"));
    assert.deepEqual([reload(at30).drillCorrect, reload(at30).quests.drills], [30, 2]);
    const phone = { ...fresh, drillCorrect: 44, quests: { ...fresh.quests, date: localDay(now), drills: 7 } };
    const merged = reload(mergeSaves(at30, phone));
    assert.deepEqual([merged.drillCorrect, merged.quests.drills], [44, 7]);
  });

  await check("the mock exam rewards need a real try and a real gain", () => {
    const rise = exams => pr.achievementProgress({ ...fresh, exams }, "rise-100").value;
    assert.equal(rise(undefined), 0);
    assert.equal(rise([exam("m15a", [400, 500], 1)]), 0);
    assert.equal(rise([exam("m15b", [460, 560], 2), exam("m15a", [400, 500], 1)]), 60);
    assert.equal(rise([exam("m15b", [300, 400], 2), exam("m15a", [400, 500], 1)]), 0, "a worse try takes nothing away");
    assert.equal(rise([exam("m15b", [500, 600], 2), exam("m15a", [100, 120], 1, [0, 3])]), 0, "a blank first paper is no starting point");
    assert.equal(rise([exam("m30a", [830, 900], 1, [25, 25])]), 100, "already past 860");
    const five = ["m15a", "m15b", "m15c", "m30a", "m30b"].map((form, i) => exam(form, [400, 500], i, [30, 30]));
    assert.equal(pr.achievementProgress({ ...fresh, exams: five }, "papers-5").value, 5);
    assert.equal(pr.achievementProgress({ ...fresh, exams: five.map(e => ({ ...e, form: "m15a" })) }, "papers-5").value, 1);
  });

  await check("全能貓 needs all six modes", () => {
    const six = Object.values(d.MODE_REWARDS).map(ids => ids[0]);
    const won = ids => ({ ...fresh, achievements: Object.fromEntries(ids.map(id => [id, now])) });
    assert.equal(d.modesTried(won(six)).length, 6);
    assert.ok(owns(won(six), "title-allround") && owns(won(six), "frame-hex"));
    for (const id of six) assert.ok(!owns(won(six.filter(other => other !== id)), "frame-hex"), id);
    assert.equal(reload({ ...won(six), equipped: { ...fresh.equipped, frame: "frame-hex", title: "title-allround" } }).equipped.frame, "frame-hex");
  });

  await check("the next reward of a mode counts up and ends", () => {
    assert.deepEqual([pr.nextModeReward(fresh, "drill").name, pr.nextModeReward(fresh, "drill").goal], ["文法拆彈徽章", 30]);
    const all = { ...fresh, achievements: Object.fromEntries(d.ACHIEVEMENTS.map(([id]) => [id, now])) };
    for (const mode of Object.keys(d.MODE_REWARDS)) assert.equal(pr.nextModeReward(all, mode), null, mode);
    assert.deepEqual([0, 1, 5, 10, 20, 50].map(articlesRead => nextMilestone({ ...fresh, articlesRead })?.goal), [1, 5, 10, 20, 50, undefined]);
    const lobby = p => text(renderToStaticMarkup(createElement(BattleLobby, { progress: p, at: now, onBrawl() {}, onReading() {}, onExam() {} })).match(/<div class="lobby-modes".*?<\/div>/s)[0]);
    assert.match(lobby({ ...fresh, drillCorrect: 12 }), /自由練習徽章 12\/30 題單字亂鬥徽章 0\/3 場閱讀模式徽章 0\/1 篇模擬考徽章 0\/1 回/);
    assert.equal(lobby(all).match(/獎勵全拿到了/g).length, 4);
  });

  await check("a full save still fits, exports and keeps every item", async () => {
    const full = { ...fresh, inventory: d.COLLECTIBLES.map(item => item.id), achievements: Object.fromEntries(d.ACHIEVEMENTS.map(([id]) => [id, now])), claimed: d.ACHIEVEMENTS.map(([id]) => id) };
    const back = await decodeSaveCode(await encodeSaveCode(full));
    assert.equal(back.inventory.length, d.COLLECTIBLES.length);
    assert.equal(Object.keys(back.achievements).length, d.ACHIEVEMENTS.length);
    assert.equal(back.claimed.length, d.ACHIEVEMENTS.length);
  });

  await check("the new avatars and frames are drawn, and each looks different", () => {
    const items = d.COLLECTIBLES.filter(item => /^(avatar-(beaver|cheetah|otter|giraffe|hound)|frame-(dummy|spark|countdown|hex))$/.test(item.id));
    assert.equal(items.length, 9);
    const plain = html => html.replace(/_R_\w*_|«\w+»|:\w+:/g, "").replace(/aria-label="[^"]*"/, "");
    const art = items.map(item => plain(renderToStaticMarkup(createElement(AvatarSkin, item.kind === "avatar" ? { id: item.id } : { frame: item.id }))));
    const blank = plain(renderToStaticMarkup(createElement(AvatarSkin, {})));
    assert.equal(new Set([...art, blank]).size, 10);
    for (const html of art) assert.doesNotMatch(html, /undefined|NaN/);
  });

  await check("the pages show what they should and hold back a hidden result", () => {
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    const page = (n, p, extra = {}) => renderToStaticMarkup(createElement(ProfileView, { page: n, progress: p, at: now, saved: true, ...extra }));
    const won = { ...fresh, coins: 777, inventory: ["avatar-fox", "frame-star"], achievements: { "drill-30": now }, claimed: [] };
    assert.match(page(1, won), /霓虹小狐/);
    assert.match(page(1, won), /還沒拿到的頭像/);
    assert.doesNotMatch(text(page(1, won)), /練功河狸|開寶箱（/, "what is missing stays folded, and the chest lives in the shop");
    assert.match(page(3, won), /開寶箱（200 金幣）/);
    assert.match(page(2, won), /待領獎勵 1 項/);
    const hidden = { duelReveal: { key: "k", snapshot: { coins: 5, inventory: [], achievements: {} } } };
    for (const n of [1, 2]) assert.doesNotMatch(text(page(n, won, hidden)), /777|霓虹小狐|待領獎勵|領取 \+/, `page ${n}`);
    const shelf = text(page(3, { ...won, shop: { day: "2026-12-30", items: ["avatar-fox"], spent: 0 } }, hidden));
    assert.match(shelf, /🪙 5今日上架.*霓虹小狐.*收藏寶箱/, "the shop still offers what the snapshot does not own");
    assert.doesNotMatch(shelf, /已買到|777/);
    assert.match(page(3, won, hidden), /disabled=""[^>]*>結算揭曉後開寶箱/);
    for (const n of [1, 2, 3]) assert.doesNotMatch(text(page(n, won, { duelReveal: { key: "k" } })), /777|霓虹小狐|待領獎勵|徽章/, `page ${n} without a snapshot`);
    delete globalThis.window;
    const wall = renderToStaticMarkup(createElement(AchievementWall, { p: won, start: "drill" }));
    assert.match(text(wall), /領取 \+25 金幣/);
    assert.match(renderToStaticMarkup(createElement(AchievementWall, { p: won, start: "drill", locked: true })), /disabled[^>]*>領取/);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("V2.33 mode rewards, achievement pages and collection passed.");
