// V2.19: Matcha the cat is the account level. Checks the pace, that only real
// practice pays, that levels never drop, and that every old save gets its due.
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
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const { scorePractice, makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { reviewCard } = await load("engine/srsEngine.ts");
  const { mistakeMode } = await load("engine/practice.ts");
  const { WORDS } = await load("data/wordBank.ts");
  const { openDay } = await load("engine/daily.ts");
  const { earningsBetween } = await load("engine/profile.ts");
  const { COLLECTIBLES, chestPool, unlockedCollectibles } = await load("engine/duel.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { FORMS, GEAR, catItems } = await load("engine/cat.ts");
  const g = await load("engine/growth.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { MatchaCat } = await load("components/MatchaCat.tsx");
  const { AvatarSkin } = await load("components/AvatarSkin.tsx");
  const { MatchaPage, MatchaGain, LevelUp } = await load("components/Matcha.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const DAY = 86400000;
  const start = new Date(2027, 0, 11, 10).getTime();
  const fresh = () => ({ ...initialProgress(start), onboarded: true });
  const [one] = WORDS;
  const at = level => ({ ...fresh(), growth: { ...g.newGrowth(g.xpFor(level)), claimed: level } });
  // What App does around every change to the save.
  const play = (p, change, when) => g.creditGrowth(p, { ...p, ...change }, when);

  await check("levels and experience agree in both directions", () => {
    for (let level = 1; level <= 400; level++) {
      const xp = g.xpFor(level);
      assert.deepEqual([g.levelAt(xp).level, g.levelAt(xp).into], [level, 0]);
      if (level > 1) assert.equal(g.levelAt(xp - 1).level, level - 1);
      assert.ok(g.levelCost(level + 1) >= g.levelCost(level));
    }
    assert.ok(g.levelAt(Number.MAX_SAFE_INTEGER).level > 1e6, "and it never ends or hangs");
  });

  // One short daily visit, and three matches a day.
  const day = (p, matches, when) => {
    const right = matches * 5 + 4, stats = p.duelStats ?? { matches: 0, wins: 0 };
    p = play(p, { played: p.played + matches * 7, casualPlayed: p.casualPlayed + 5, wins: p.wins + right - 4, casualWins: p.casualWins + 4,
      weakSteps: p.weakSteps + 3, duelStats: { ...stats, matches: stats.matches + matches, wins: stats.wins + Math.round(matches / 2) } }, when);
    return play(p, { campaigns: (p.campaigns ?? 0) + 1 }, when);
  };
  await check("the pace: quick at first, then months, never a wall", () => {
    const reach = matches => {
      let p = fresh();
      const days = {};
      let gap = 0, last = 0;
      for (let i = 0; i < 420; i++) {
        p = day(p, matches, start + i * DAY);
        const { level } = g.levelAt(p.growth.xp);
        for (const goal of [2, 30, 60, 120, 200]) if (level >= goal) days[goal] ??= i + 1;
        if (level > (last.level ?? 1)) { gap = Math.max(gap, i - (last.day ?? 0)); last = { level, day: i }; }
      }
      return { days, gap };
    };
    const light = reach(1), keen = reach(3);
    console.log("每天短短一次：", light.days, "每天三場：", keen.days);
    assert.equal(light.days[2], 1, "the first level lands on day one");
    // V2.42 moved the forms to 30, 60, 120 and 200 and made the early levels cheaper.
    assert.ok(light.days[30] >= 8 && light.days[30] <= 14);
    assert.ok(light.days[60] >= 30 && light.days[120] >= 110 && light.days[200] >= 300 && light.days[200] <= 390);
    assert.ok(light.gap <= 4, "a short visit a day still levels within four days");
    assert.ok(keen.days[200] >= 200, "three matches a day cannot burn through it");
    assert.ok(keen.days[200] < light.days[200]);
  });

  await check("the daily limit pays a fifth past the line and ignores the clock", () => {
    let p = play(fresh(), { casualPlayed: g.DAILY_FULL }, start);
    assert.equal(p.growth.xp, g.DAILY_FULL);
    p = play(p, { casualPlayed: p.casualPlayed + 50 }, start + 1000);
    assert.equal(p.growth.xp, g.DAILY_FULL + 10);
    // One answer at a time adds up to the same.
    let slow = play(fresh(), { casualPlayed: g.DAILY_FULL }, start);
    for (let i = 0; i < 50; i++) slow = play(slow, { casualPlayed: slow.casualPlayed + 1 }, start + i);
    assert.equal(slow.growth.xp, p.growth.xp);
    const back = play(p, { casualPlayed: p.casualPlayed + 50 }, start - 3 * DAY);
    assert.equal(back.growth.xp, p.growth.xp + 10, "turning the clock back opens nothing");
    assert.equal(back.growth.day, p.growth.day);
    const next = play(p, { casualPlayed: p.casualPlayed + 50 }, start + DAY);
    assert.equal(next.growth.xp, p.growth.xp + 50);
    assert.equal(play(p, { masteredWeakPoints: 1 }, start).growth.xp, p.growth.xp + g.XP.mastery, "mastery is always whole");
  });

  await check("only practice pays", () => {
    const p = reload(day(fresh(), 1, start));
    for (const change of [{ coins: 9999 }, { equipped: { avatar: "avatar-fox" } }, { sound: false }, { tab: "cards" }, { inventory: ["avatar-fox"] },
      { rank: { ...p.rank, step: 20 } }, { claimed: ["first"] }, { playerName: "x" }])
      assert.equal(play(p, change, start + 5 * DAY).growth, p.growth);
    assert.equal(g.creditGrowth(p, openDay(p, start + DAY), start + DAY).growth.xp, p.growth.xp, "opening the app pays nothing");
    const real = scorePractice(p, makeQuestion(one, mistakeMode(one, p)), true, start + DAY);
    assert.equal(g.creditGrowth(p, real, start + DAY).growth.xp, p.growth.xp + 2);
    assert.equal(earningsBetween(p, g.creditGrowth(p, real, start + DAY)).xp, 2, "and the settlement shows the same number");
    const wrong = scorePractice(p, makeQuestion(one, mistakeMode(one, p)), false, start + DAY);
    assert.equal(g.creditGrowth(p, wrong, start + DAY).growth.xp, p.growth.xp + 1, "a miss still counts");
    const card = reviewCard(openDay(p, start + DAY), one.id, "good", start + DAY);
    const paid = g.creditGrowth(p, card, start + DAY).growth.xp - p.growth.xp;
    assert.ok(paid >= 1 && paid <= 1 + g.XP.step + g.XP.mastery, `one card paid ${paid}`);
  });

  await check("rewards are paid once and the new look waits for the ceremony", () => {
    let p = { ...fresh(), growth: g.newGrowth(g.xpFor(32)) };
    assert.equal(g.growthStatus(p).form, 0);
    assert.equal(g.waitingRewards(p).length, 31);
    p = g.claimLevels(p);
    assert.equal(p.coins, 28 * 20 + 3 * 200);
    assert.equal(g.growthStatus(p).form, 1);
    assert.equal(g.claimLevels(p), p, "a second tap changes nothing");
    assert.equal(g.claimLevels(reload(p)).coins, p.coins);
    // An old look chosen on purpose gives way once, when a new form arrives.
    p = g.dress(p, "form", 0);
    assert.equal(g.growthStatus(p).form, 0);
    p = g.claimLevels({ ...p, growth: { ...p.growth, xp: g.xpFor(33) } });
    assert.equal(g.growthStatus(p).form, 0);
    p = g.claimLevels({ ...p, growth: { ...p.growth, xp: g.xpFor(60) } });
    assert.equal(g.growthStatus(p).form, 2);
  });

  await check("only earned things can be worn", () => {
    const p = at(20);
    assert.equal(g.dress(p, "hat", "hat-headset").growth.wear.hat, "hat-headset");
    for (const [slot, choice] of [["hat", "hat-halo"], ["neck", "hat-headset"], ["fur", "nope"], ["form", 2], ["form", 99], ["hat", 1]])
      assert.equal(g.dress(p, slot, choice), p, `${slot} ${choice}`);
    const worn = g.dress(p, "hat", "hat-headset");
    assert.deepEqual(g.dress(worn, "hat").growth.wear, {});
    assert.deepEqual(reload(worn).growth, worn.growth);
  });

  await check("cat avatars and frames come from levels only", () => {
    for (const item of catItems) {
      assert.ok(COLLECTIBLES.some(entry => entry.id === item.id));
      assert.ok(!chestPool(fresh()).some(entry => entry.id === item.id), "never in a chest");
      assert.ok(!unlockedCollectibles(at(item.level - 1)).some(entry => entry.id === item.id));
      assert.ok(unlockedCollectibles(at(item.level)).some(entry => entry.id === item.id));
    }
    const p = reload({ ...at(60), equipped: { ...fresh().equipped, avatar: "avatar-cat-25", frame: "frame-cat-leaf" } });
    assert.deepEqual([p.equipped.avatar, p.equipped.frame], ["avatar-cat-25", "frame-cat-leaf"], "and survive a reload");
    const looks = catItems.map(item => renderToStaticMarkup(createElement(AvatarSkin, item.kind === "avatar" ? { id: item.id } : { frame: item.id })).replace(/_R_\w+_|«\w+»|:\w+:/g, ""));
    assert.equal(new Set(looks).size, catItems.length);
  });

  await check("an old save starts from what it already did", () => {
    const { growth: _none, ...old } = { ...fresh(), played: 700, wins: 500, casualPlayed: 300, casualWins: 200, weakSteps: 60, masteredWeakPoints: 8,
      campaigns: 10, coins: 77, duelStats: { ...fresh().duelStats, matches: 100, wins: 55 } };
    const p = reload(old);
    assert.equal(p.growth.xp, 1000 + 700 + 1000 + 275 + 400 + 300 + 200);
    assert.equal(p.growth.claimed, 1, "the levels are waiting to be opened");
    assert.equal(p.coins, 77, "and nothing is paid behind the player's back");
    assert.deepEqual(reload(p).growth, p.growth, "the backfill happens once");
    const more = g.creditGrowth(p, { ...p, casualPlayed: p.casualPlayed + 1 }, start);
    assert.equal(reload(more).growth.xp, p.growth.xp + 1);
  });

  await check("damage costs a hat at most, never the level", () => {
    const p = { ...at(30), played: 500, wins: 300 };
    for (const junk of [null, 7, "x", [], true]) assert.equal(reload({ ...p, growth: junk }).growth.xp, g.pastXp(p));
    for (const xp of [-1, 1.5, "9", null, 1e300]) assert.equal(reload({ ...p, growth: { ...p.growth, xp } }).growth.xp, g.pastXp(p));
    const odd = reload({ ...p, growth: { xp: p.growth.xp, claimed: 999, kept: 1, day: "soon", today: -4, wear: { hat: "hat-halo", neck: 3, form: 4, fur: "fur-hojicha" } } }).growth;
    assert.deepEqual(odd, { xp: p.growth.xp, claimed: 30, kept: 1, day: "", today: 0, wear: { fur: "fur-hojicha" } });
  });

  await check("two devices keep the further cat", () => {
    const phone = { ...g.dress(at(30), "hat", "hat-headset") }, tablet = at(26);
    phone.growth.claimed = 25;
    for (const merged of [mergeSaves(phone, tablet), mergeSaves(tablet, phone)]) {
      const { growth } = reload(merged);
      assert.equal(growth.xp, phone.growth.xp);
      assert.equal(growth.claimed, 26, "a level opened on either device is not paid again");
    }
  });

  await check("every look draws, and every level ahead has something", () => {
    const drawn = new Set(FORMS.map((_, form) => renderToStaticMarkup(createElement(MatchaCat, { form }))));
    // Rooms, outfits and what V2.47.3 added are pictures, not drawings (see test-v247).
    const drawings = GEAR.filter(item => !["scene", "outfit"].includes(item.slot) && item.level > 1);
    for (const { id, slot } of drawings) drawn.add(renderToStaticMarkup(createElement(MatchaCat, { form: 1, wear: { [slot]: id } })));
    assert.equal(drawn.size, FORMS.length + drawings.length);
    // The face has to change with the mood in every outfit, and a coat has to
    // show in every one of them, asleep or awake.
    const furs = [undefined, ...GEAR.filter(item => item.slot === "fur").map(item => item.id)];
    for (let form = 0; form < FORMS.length; form++) {
      const looks = ["calm", "happy", "asleep", "sad"].flatMap(mood => furs.map(fur => renderToStaticMarkup(createElement(MatchaCat, { form, mood, wear: { fur } }))));
      assert.equal(new Set(looks).size, looks.length, `form ${form} looks the same twice`);
      for (const html of looks) { assert.doesNotMatch(html, /NaN|undefined/); drawn.add(html); }
    }
    // A path with a number missing silently loses its last curve.
    const takes = { M: 2, L: 2, T: 2, H: 1, V: 1, Q: 4, S: 4, C: 6, A: 7, Z: 0 };
    for (const html of [...drawn, ...["avatar-cat-10", "avatar-cat-100"].map(id => renderToStaticMarkup(createElement(AvatarSkin, { id }))),
      ...["frame-cat-leaf", "frame-cat-paw", "frame-cat-king"].map(frame => renderToStaticMarkup(createElement(AvatarSkin, { frame })))])
      for (const [, d] of html.matchAll(/ d="([^"]+)"/g)) for (const [, command, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
        const count = rest.match(/-?(?:\d+\.?\d*|\.\d+)/g)?.length ?? 0, size = takes[command.toUpperCase()];
        assert.ok(size ? count && count % size === 0 : !count, `${command}${rest} in ${d}`);
      }
    for (let level = 1; level < 200; level++) assert.ok(g.nextTreat(level).level - level <= 20, `nothing new for a while after ${level}`);
    for (let level = 200; level < 500; level++) assert.ok(g.nextTreat(level).level - level <= 50);
  });

  const noop = () => {};
  const wrap = child => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop, openMatcha: noop, claimLevels: noop, dress: noop } }, child));
  const lobby = (p, when = start) => wrap(createElement(BattleLobby, { progress: openDay(p, when), at: when, onName: noop, onMode: noop, onReview: noop, onPlacement: noop, onWardrobe: noop }));
  // V2.21: the cat moved from a card on the home screen to its own tab.
  await check("Matcha has its own page from the first minute", () => {
    const page = (p, when = start) => text(wrap(createElement(MatchaPage, { p: openDay(p, when), at: when })));
    assert.match(page(fresh()), /今天還沒練習，來一題嗎？.*Lv\.1抹茶幼貓/);
    const awake = day({ ...at(30), played: 200 }, 1, start);
    assert.doesNotMatch(page(awake), /今天還沒練習/);
    assert.match(page(awake, start + DAY), /今天還沒練習/);
    assert.match(page({ ...fresh(), growth: g.newGrowth(g.xpFor(12)) }), /領取 11 級的獎勵/);
    assert.ok(!lobby(at(30)).includes("cat-strip"));
    assert.match(text(wrap(createElement(MatchaGain, { p: at(7), xp: 32 }))), /Matcha Lv\.7\+32 經驗/);
    assert.match(text(wrap(createElement(MatchaPage, { p: at(7), at: start }))), /抹茶幼貓/);
    const p = { ...fresh(), growth: g.newGrowth(g.xpFor(5)) };
    assert.match(text(wrap(createElement(LevelUp, { rewards: g.waitingRewards(p), p: g.claimLevels(p), close: noop, onWardrobe: noop }))), /Lv\.5.*\+80 金幣金鈴鐺/);
  });

  await check("the app is called 喵上王者 everywhere, at the same address", () => {
    const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const manifest = JSON.parse(read("public/manifest.webmanifest"));
    assert.deepEqual([manifest.short_name, manifest.id, manifest.start_url], ["喵上王者", "./", "./"], "installed copies keep their identity");
    for (const file of ["index.html", "src/main.tsx", "src/App.tsx", "src/offline-worker.js", "src/components/ErrorBoundary.tsx"]) {
      assert.ok(read(file).includes("喵上王者"), file);
      assert.ok(!/英文排位訓練機|>MATCHA</.test(read(file)), file);
    }
    assert.match(read("index.html"), /og:url" content="https:\/\/matcha66ouo\.github\.io\/matcha-lol-english-web\/"/);
    assert.match(read("src/engine/storage.ts"), /matcha_lol_english_web_v1/);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.19: Matcha grows at the planned pace, only from practice, and never shrinks");
