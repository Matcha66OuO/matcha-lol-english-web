// V2.20: one boss a week replaces the weekly goals. Checks the pace, that only
// real play hurts it, that a win pays exactly once, that nothing is lost when a
// week is missed, and that the twelve frames cannot be mistaken for each other.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  const { scorePractice, makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { ITEM_BY_ID, WORDS } = await load("data/wordBank.ts");
  const { openDay } = await load("engine/daily.ts");
  const { earningsBetween } = await load("engine/profile.ts");
  const { COLLECTIBLES, OPPONENTS, chestPool, unlockedCollectibles } = await load("engine/duel.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { weekKey, startWeek } = await load("engine/weekly.ts");
  const { localDay } = await load("engine/activity.ts");
  const { GEAR } = await load("engine/cat.ts");
  const { dress, gearOwned } = await load("engine/growth.ts");
  const { BOSSES, SEASON_START } = await load("engine/bosses.ts");
  const b = await load("engine/boss.ts");
  const { themeSet, THEME_SIZE } = await load("engine/bossDrill.ts");
  const { creditRival, rivalSays } = await load("engine/rivals.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { AvatarSkin, TrophyContext } = await load("components/AvatarSkin.tsx");
  const { BossArt } = await load("components/BossArt.tsx");
  const { BossStrip, BossPage, BossHit, BossDown } = await load("components/Boss.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const DAY = 86400000, WEEK = 7 * DAY;
  const [y, m, d] = SEASON_START.split("-").map(Number);
  const monday = new Date(y, m - 1, d, 10).getTime();
  const base = (at = monday) => {
    const p = { ...initialProgress(at), onboarded: true, played: 60, wins: 44, coins: 0 };
    delete p.weekly; delete p.boss;
    return b.startBoss(startWeek(p, at), at);
  };
  // What App does around every change to the save.
  const play = (p, change, at) => b.creditBoss(p, { ...p, ...change }, at);
  const quests = (p, at, extra = {}) => {
    const today = localDay(at), same = p.quests.date === today;
    return { ...p.quests, date: today, claimed: [], bestCombo: 0, duels: same ? p.quests.duels ?? 0 : 0, reviews: same ? p.quests.reviews : 0, ...extra };
  };
  const match = (p, at, right = 5) => {
    p = play(p, { played: p.played + 7, wins: p.wins + right, quests: quests(p, at) }, at);
    return play(p, { duelStats: { ...p.duelStats, matches: p.duelStats.matches + 1, wins: p.duelStats.wins + Number(right > 3) },
      quests: quests(p, at, { duels: (p.quests.duels ?? 0) + 1 }) }, at);
  };
  const campaign = (p, at) => play(p, { casualPlayed: p.casualPlayed + 5, casualWins: p.casualWins + 4, weakSteps: p.weakSteps + 3,
    campaigns: (p.campaigns ?? 0) + 1, quests: quests(p, at) }, at);
  const kill = (p, at) => { p = b.startBoss(p, at); for (let i = 0; i < 40 && p.boss.hurt < b.BOSS_HP; i++) p = match(p, at); return p; };

  // --- The pace ----------------------------------------------------------
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const correct = rate => Array.from({ length: 7 }, random).filter(roll => roll < rate).length;
  // The share of weeks the boss falls, and the usual day it falls on.
  const pace = (rate, plan) => {
    const fell = [];
    for (let run = 0; run < 400; run++) {
      let p = base(), done = 8;
      for (let day = 0; day < 7 && done > 7; day++) {
        const at = monday + day * DAY;
        plan(day, () => { p = match(p, at, correct(rate)); }, () => { p = campaign(p, at); });
        if (p.boss.hurt >= b.BOSS_HP) done = day + 1;
      }
      fell.push(done);
    }
    fell.sort((x, z) => x - z);
    return { won: fell.filter(day => day < 8).length / fell.length, day: fell[200] };
  };
  await check("the pace: five plain days, sooner with more, never in one sitting", () => {
    const one = (day, fight) => fight();
    const table = {
      "只打對戰，每天一場（答對 75%）": pace(.75, one),
      "只打對戰，每天一場（答對 50%）": pace(.5, one),
      "今日戰役加一場": pace(.75, (day, fight, warm) => { warm(); fight(); }),
      "每天三場": pace(.75, (day, fight) => { fight(); fight(); fight(); }),
      "一週缺兩天，每天一場": pace(.75, (day, fight) => { if (day !== 1 && day !== 4) fight(); }),
      "只有週末，每天三場": pace(.75, (day, fight) => { if (day > 4) for (let i = 0; i < 3; i++) fight(); }),
      "只有週末，每天六場": pace(.75, (day, fight) => { if (day > 4) for (let i = 0; i < 6; i++) fight(); }),
      "一天拚八場就不再來": pace(.75, (day, fight) => { if (!day) for (let i = 0; i < 8; i++) fight(); }),
    };
    console.table(table);
    const [plain, weak, both, three, gaps, light, weekend, binge] = Object.values(table);
    assert.ok(plain.won > .99 && plain.day >= 4 && plain.day <= 5);
    assert.ok(weak.won > .95 && weak.day <= 6, "a struggling player still gets there");
    assert.ok(both.won === 1 && both.day <= 4 && three.won === 1 && three.day <= 3);
    assert.ok(gaps.won > .9, "two missed days are fine");
    assert.ok(weekend.won > .5 && binge.won === 0 && light.won < .5);
  });

  // --- What hurts it ------------------------------------------------------
  await check("only real play hurts the boss, and wrong answers never heal it", () => {
    const p = base();
    assert.equal(play(p, { coins: 900, tab: "cards" }, monday).boss, p.boss);
    const right = play(p, { played: p.played + 1, wins: p.wins + 1 }, monday);
    assert.equal(right.boss.hurt, b.HIT.right);
    const wrong = play(right, { played: right.played + 1 }, monday);
    assert.equal(wrong.boss.hurt, right.boss.hurt);
    // A real answer on the week's theme bites harder than one off it.
    const topic = BOSSES[0].topic;
    const answer = word => {
      const q = { ...makeQuestion(word, "choice4"), practiceTurn: p.practiceTurns ?? 0 };
      return b.creditBoss(p, scorePractice(p, q, true, monday), monday).boss.hurt;
    };
    const on = answer(WORDS.find(word => word.topic === topic)), off = answer(WORDS.find(word => word.topic !== topic));
    assert.equal(on - off, b.HIT.theme);
    // The first match of the day opens hard; the next one does not.
    const first = match(p, monday, 0), second = match(first, monday + 1000, 0);
    assert.equal(first.boss.hurt, b.HIT.match + b.HIT.opener);
    assert.equal(second.boss.hurt - first.boss.hurt, b.HIT.match);
    assert.equal(earningsBetween(p, first).hit, first.boss.hurt);
    assert.equal(earningsBetween(p, play(p, { coins: 5 }, monday)).hit, undefined);
  });
  await check("a day hits in full up to a point, then for a third", () => {
    let p = base();
    for (let i = 0; i < 8; i++) p = match(p, monday + i * 1000);
    const raw = 8 * (5 * b.HIT.right + b.HIT.match) + b.HIT.opener;
    assert.ok(Math.abs(p.boss.hurt - (b.DAILY_FULL + (raw - b.DAILY_FULL) / 3)) <= 1);
    assert.ok(b.bossStatus(p, monday).tired && !b.bossStatus(p, monday + DAY).tired);
    const next = match(p, monday + DAY);
    assert.equal(next.boss.hurt - p.boss.hurt, 5 * b.HIT.right + b.HIT.match + b.HIT.opener);
    assert.equal(b.bossStatus(p, monday).left, b.BOSS_HP - p.boss.hurt);
  });
  await check("changing the date neither resets the day nor summons another boss", () => {
    let p = match(match(base(), monday), monday + DAY);
    const back = match(p, monday);
    assert.equal(back.boss.hurt, p.boss.hurt, "a day already seen gives nothing");
    p = b.startBoss(p, monday + WEEK);
    const id = p.boss.id;
    assert.notEqual(id, BOSSES[0].id);
    assert.equal(b.startBoss(p, monday), p);
    assert.equal(match(p, monday).boss.hurt, 0);
    assert.equal(b.bossStatus(p, monday).active, false);
  });

  // --- Winning -------------------------------------------------------------
  await check("a win pays once: half-way gold, the frame, the badge and a chest", () => {
    const start = base(), id = start.boss.id;
    assert.ok(!unlockedCollectibles(start).some(item => item.id.includes("-boss-")));
    const won = kill(start, monday);
    assert.equal(won.boss.hurt, b.BOSS_HP);
    assert.equal(won.coins, b.HALF_GOLD);
    assert.deepEqual(won.trophies, { [id]: { kills: 1, last: weekKey(monday) } });
    const owned = unlockedCollectibles(won).map(item => item.id);
    assert.ok(owned.includes(`frame-boss-${id}`) && owned.includes(`badge-boss-${id}`));
    const more = match(won, monday + DAY);
    assert.deepEqual([more.trophies, more.boss, more.coins], [won.trophies, won.boss, won.coins]);
    const opened = b.openBossChest(won, monday);
    assert.ok(opened.coins >= won.coins + b.BOSS_GOLD);
    const prize = COLLECTIBLES.find(item => opened.inventory?.includes(item.id) && !won.inventory?.includes(item.id));
    assert.ok(prize && prize.rarity !== "普通" && !prize.limited);
    assert.equal(b.openBossChest(opened, monday), opened);
    assert.deepEqual(b.openBossChest(reload(opened), monday).coins, opened.coins);
    const lines = [start, match(start, monday), won].map(p => b.bossStatus(p, monday).line);
    assert.equal(new Set(lines).size, 3);
  });
  await check("a chest left behind waits, and a boss that got away costs nothing", () => {
    const won = kill(base(), monday);
    const later = openDay(reload(won), monday + 3 * WEEK);
    assert.equal(b.bossStatus(later, monday + 3 * WEEK).chest.id, won.boss.id);
    const both = kill(later, monday + 3 * WEEK);
    assert.equal(both.boss.chests.length, 2);
    const one = b.openBossChest(both, monday + 3 * WEEK), two = b.openBossChest(one, monday + 3 * WEEK);
    assert.ok(two.coins > one.coins && one.coins > both.coins);
    assert.equal(b.bossStatus(two, monday + 3 * WEEK).chest, undefined);
    const tried = match(base(), monday), away = b.startBoss(tried, monday + WEEK);
    assert.equal(b.bossStatus(away, monday + WEEK).fled.id, tried.boss.id);
    assert.deepEqual([away.coins, away.rank, away.trophies], [tried.coins, tried.rank, tried.trophies]);
    assert.equal(b.bossStatus(b.startBoss(base(), monday + WEEK), monday + WEEK).fled, undefined, "one never fought did not flee");
  });
  await check("twelve weeks, then reruns: bronze, silver, gold", () => {
    let p = base();
    const seen = [];
    for (let week = 0; week < 48; week++) {
      const at = monday + week * WEEK + 3 * 3600000;
      p = b.startBoss(p, at);
      seen.push(p.boss.id);
      const due = b.nextVisit(p.boss.id, at);
      assert.equal(due.weeks, 12);
      // Storm is missed the first time round and simply comes back.
      if (week === 1) continue;
      p = b.openBossChest(kill(p, at), at);
    }
    assert.equal(new Set(seen.slice(0, 12)).size, 12);
    assert.deepEqual(seen.slice(12, 24), seen.slice(0, 12));
    assert.equal(p.trophies[seen[0]].kills, 4);
    assert.equal(p.trophies[seen[1]].kills, 3);
    for (const kills of [1, 2, 3, 9]) assert.equal(b.frameTier({ lava: { kills, last: "" } }, "frame-boss-lava"), Math.min(3, kills));
    for (const id of ["title-boss-office", "title-boss-arena", ...BOSSES.map(boss => `badge-boss-${boss.id}`)])
      assert.ok(unlockedCollectibles(p).some(item => item.id === id), id);
    for (const item of GEAR.filter(gear => gear.bosses)) {
      assert.ok(gearOwned(p, item.id) && !gearOwned(base(), item.id), item.id);
      assert.equal(reload(dress(p, item.slot, item.id)).growth.wear?.[item.slot] ?? reload(dress(p, item.slot, item.id)).growth[item.slot], item.id);
    }
    const worn = { ...p, equipped: { ...p.equipped, frame: "frame-boss-kraken" } };
    assert.equal(reload(worn).equipped.frame, "frame-boss-kraken");
    assert.notEqual(reload({ ...worn, trophies: {} }).equipped.frame, "frame-boss-kraken", "not without the win");
    assert.ok(!chestPool(base()).some(item => item.id.includes("-boss-")), "and never out of a chest");
  });

  // --- Saves ---------------------------------------------------------------
  await check("a V2.19 week in progress is worth almost half a boss, unless its chest already paid", () => {
    const { boss, trophies, rivals, ...old } = base();
    const thursday = monday + 3 * DAY;
    const busy = { ...old, wins: old.wins + 10, duelStats: { ...old.duelStats, matches: old.duelStats.matches + 2 }, campaigns: 1 };
    const carried = b.startBoss(busy, thursday);
    assert.equal(carried.boss.hurt, 10 * b.HIT.right + 2 * b.HIT.match + b.HIT.campaign);
    assert.equal(carried.coins, old.coins);
    const eager = { ...busy, wins: old.wins + 90 }, half = b.startBoss(eager, thursday);
    assert.equal(half.boss.hurt, b.CARRY);
    assert.equal(half.coins, old.coins, "opening the app pays nothing");
    const next = play(half, { played: half.played + 1, wins: half.wins + 1 }, thursday);
    assert.equal(next.coins, old.coins + b.HALF_GOLD, "the next right answer does");
    const paid = b.startBoss({ ...eager, weekly: { ...old.weekly, claimed: [0, 1, 2], chest: true } }, thursday);
    assert.deepEqual([paid.boss.hurt, paid.boss.opened, paid.coins], [0, old.weekly.key, old.coins]);
    assert.equal(b.startBoss({ ...busy, weekly: { ...old.weekly, key: "2026-W40" } }, monday).boss.hurt, 0);
    const now = reload(old);
    for (const key of ["coins", "rank", "abilities", "weakPoints", "inventory", "played", "wins", "growth"]) assert.deepEqual(now[key], old[key], key);
  });
  await check("arriving the day before the season starts meets the first boss, with days to spare", () => {
    const sunday = monday - DAY, p = base(sunday);
    const status = b.bossStatus(p, sunday);
    assert.deepEqual([status.boss.id, status.days, status.active], [BOSSES[0].id, 8, true]);
    const hit = match(p, sunday), next = match(openDay(hit, monday), monday);
    assert.equal(next.boss.key, p.boss.key);
    assert.equal(next.boss.hurt, 2 * hit.boss.hurt, "both days count against the same boss");
    assert.equal(b.bossStatus(next, monday).days, 7);
    assert.equal(b.nextVisit(BOSSES[1].id, sunday).label, b.nextVisit(BOSSES[1].id, monday).label);
    const won = kill(next, monday + DAY);
    assert.equal(won.trophies[BOSSES[0].id].kills, 1);
    assert.equal(b.startBoss(won, monday + 6 * DAY).boss, won.boss);
  });
  await check("reload, save code and damaged fields", async () => {
    const now = Date.now(), p = creditRival(base(now), match(base(now), now));
    const won = kill(p, now);
    for (const save of [p, won]) {
      assert.deepEqual(reload(save).boss, save.boss);
      assert.deepEqual(reload(save).trophies, save.trophies ?? {});
      assert.deepEqual((await decodeSaveCode(await encodeSaveCode(save))).boss, save.boss);
    }
    for (const junk of [7, "x", null, [], {}, { key: "9999-W01", id: "lava", hurt: 5 }, { key: "2026-W53", id: "nobody" }, { key: weekKey(now), id: "lava", hurt: -3, today: "x", chests: [null, 4, { key: "z" }], opened: 3 }]) {
      const safe = b.startBoss(reload({ ...won, boss: junk, trophies: junk, rivals: junk }), now);
      assert.ok(safe.boss.key >= weekKey(now));
      assert.ok(safe.boss.hurt >= 0 && Array.isArray(safe.boss.chests));
      assert.equal(safe.coins, won.coins);
    }
    const kept = reload({ ...won, trophies: { lava: { kills: 2, last: "9999-W01" }, nobody: { kills: 1, last: "" }, storm: { kills: 0 } } });
    assert.deepEqual(kept.trophies, { lava: { kills: 2, last: "" } });
  });
  await check("two devices: the harder hit counts, one win stays one win", () => {
    const start = base(), phone = kill(start, monday), tablet = match(start, monday + DAY);
    const opened = b.openBossChest(phone, monday);
    for (const [x, z] of [[phone, tablet], [tablet, phone], [opened, phone], [phone, opened], [opened, tablet]]) {
      const merged = mergeSaves(x, z);
      assert.equal(merged.boss.hurt, b.BOSS_HP);
      assert.equal(merged.trophies[start.boss.id].kills, 1);
      assert.equal(merged.boss.day, tablet === x || tablet === z ? tablet.boss.day : phone.boss.day);
      const again = match(merged, monday + 2 * DAY);
      assert.equal(again.trophies[start.boss.id].kills, 1);
      assert.equal(b.bossStatus(merged, monday).chest === undefined, x === opened || z === opened, "an opened chest stays opened");
    }
    // A restored backup from before the win can be fought again but not paid again.
    const redo = kill({ ...start, trophies: phone.trophies }, monday);
    assert.equal(redo.trophies[start.boss.id].kills, 1);
    assert.equal(b.bossStatus(redo, monday).chest, undefined);
    const next = b.startBoss(tablet, monday + WEEK);
    assert.equal(mergeSaves(phone, next).boss.key, next.boss.key);
    assert.equal(b.bossStatus(mergeSaves(next, phone), monday + WEEK).chest.id, start.boss.id, "a chest from another device is kept");
  });

  // --- Content --------------------------------------------------------------
  await check("every boss has its own lines, theme round and place in the calendar", () => {
    assert.equal(BOSSES.length, 12);
    assert.equal(BOSSES.filter(boss => boss.side === "office").length, 6);
    BOSSES.forEach((boss, i) => assert.ok(boss.topic !== BOSSES[(i + 1) % 12].topic, "themes change every week"));
    const lines = BOSSES.flatMap(boss => Object.values(boss.lines));
    assert.equal(lines.length, 72);
    assert.equal(new Set(lines).size, 72);
    for (const boss of BOSSES) for (const rating of [700, 1400, 2400]) {
      const p = { ...base(), abilities: Object.fromEntries(Object.entries(base().abilities).map(([key, ability]) => [key, { ...ability, rating }])) };
      const ids = themeSet(p, boss.id, random);
      assert.equal(new Set(ids).size, THEME_SIZE, `${boss.id} at ${rating}`);
      for (const id of ids) {
        const item = ITEM_BY_ID.get(id);
        assert.equal(item.topic, boss.topic);
        assert.ok(!item.passage && !id.startsWith("l:"), id);
      }
    }
  });
  await check("opponents remember the player", () => {
    const [foe] = OPPONENTS;
    let p = { ...base(), matchRun: { ...base().matchRun, opponentId: foe.id } };
    assert.equal(rivalSays(p, foe.id, true), null);
    const beat = (p, won) => creditRival(p, { ...p, duelStats: { ...p.duelStats, matches: p.duelStats.matches + 1, wins: p.duelStats.wins + Number(won) } });
    p = beat(p, true);
    const first = rivalSays(p, foe.id, true).line;
    p = beat(beat(p, false), true);
    assert.deepEqual(reload(p).rivals, { [foe.id]: { met: 3, won: 2 } });
    assert.notEqual(rivalSays(p, foe.id, true).line, first);
    assert.equal(creditRival(p, { ...p, coins: 3 }).rivals, p.rivals);
    for (const { id } of OPPONENTS) for (const won of [true, false]) assert.ok(rivalSays({ ...p, rivals: { [id]: { met: 1, won: Number(won) } } }, id, won), id);
    assert.equal(rivalSays({ ...p, rivals: { someone: { met: 1, won: 1 } } }, "someone", true), null, "an unknown opponent stays quiet");
  });
  await check("twelve frames, twelve shapes, twelve ways of moving", () => {
    const css = readFileSync("src/arena.css", "utf8");
    const draw = (id, tier) => renderToStaticMarkup(createElement(AvatarSkin, { id: "avatar-matcha", frame: `frame-boss-${id}`, tier }))
      .replaceAll(/_[A-Za-z0-9]+_/g, "").replaceAll(/«[^»]+»|:[A-Za-z0-9]+:/g, "");
    const art = new Set(), moves = new Map();
    for (const { id } of BOSSES) {
      const tiers = [1, 2, 3].map(tier => draw(id, tier));
      assert.equal(new Set(tiers).size, 3, `${id}: every tier looks different`);
      tiers.forEach(tier => art.add(tier));
      const own = [...new Set(tiers[0].match(/bf-[a-z]+/g))].filter(name => name !== "bf-blink" && name !== "bf-spin");
      moves.set(id, own);
      for (const name of new Set(tiers.join().match(/\bbf-[a-z]+/g))) assert.ok(css.includes(`.${name} {`), `${id}: ${name} has no animation`);
      assert.ok(renderToStaticMarkup(createElement(BossArt, { id, size: 90 })).length > 900, id);
    }
    assert.equal(art.size, 36);
    for (const [id, own] of moves) assert.ok(own.some(name => [...moves].every(([other, names]) => other === id || !names.includes(name))), `${id} moves like another frame: ${own}`);
    const worn = renderToStaticMarkup(createElement(TrophyContext, { value: { lava: { kills: 3, last: "" } } }, createElement(AvatarSkin, { frame: "frame-boss-lava" })));
    assert.ok(worn.includes("#ffc83d"), "the worn frame follows the player's wins");
  });

  // --- Screens ---------------------------------------------------------------
  await check("home, the boss page, results and the win ceremony", () => {
    const actions = { openGift() {}, openBoss() {}, themeDrill() {}, cards: [] };
    const render = (view, props) => renderToStaticMarkup(createElement(JourneyActions, { value: actions }, createElement(view, props)));
    const p = match(base(), monday), won = kill(p, monday + DAY), boss = BOSSES[0];
    const strip = text(render(BossStrip, { p, at: monday }));
    assert.match(strip, new RegExp(`${boss.name}.*剩 7 天.*血量`));
    assert.match(text(render(BossStrip, { p: won, at: monday + DAY })), /開每週寶箱/);
    assert.match(text(render(BossStrip, { p, at: monday + 6 * DAY })), /最後一天/);
    assert.match(text(render(BossHit, { p, at: monday, hit: 3000 })), /−3,000.*還剩/);
    assert.equal(render(BossHit, { p: b.openBossChest(won, monday + DAY), at: monday + DAY }), "", "nothing more to say once it is down");
    assert.match(text(render(BossPage, { p, at: monday, close() {} })), /銅.*100 金幣.*練本週主題「職場辦公」/s);
    assert.match(text(render(BossDown, { p: won, win: { id: boss.id, coins: 250 }, close() {}, onEquip() {} })), /最後一擊/);
    const lobby = progress => render(BattleLobby, { progress, at: monday, onBattle() {}, onPlacement() {}, onRevenge() {}, onWarmup() {}, onCasual() {}, onProfile() {}, onCards() {}, onNavigate() {} });
    assert.ok(lobby(p).includes("boss-strip"));
    assert.ok(!lobby({ ...p, played: 0, wins: 0, placements: [] }).includes("boss-strip"), "a newcomer is not shown a deadline");
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.20: the weekly boss, its rewards and its twelve frames hold");
