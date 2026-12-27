// V2.17: today's gains on the settlement, a calmer lobby, rank versus score,
// and a second way to finish the weekly answer goal.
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
  const { scorePractice, makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { mistakeMode } = await load("engine/practice.ts");
  const { ITEM_BY_ID, WORDS } = await load("data/wordBank.ts");
  const { harvest } = await load("engine/harvest.ts");
  const { creditCampaign, CAMPAIGN_CLAIM } = await load("engine/campaign.ts");
  const { openDay } = await load("engine/daily.ts");
  const { weeklyStatus, claimWeekly, chestGold } = await load("engine/weekly.ts");
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { scoreGoal, scoreRange } = await load("engine/predictedScore.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { Harvest } = await load("components/Harvest.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const { ScoreEstimate } = await load("components/StudyTools.tsx");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const DAY = 86400000;
  // A Monday, so five days fit inside one week.
  const monday = new Date(2027, 0, 11, 10).getTime();
  assert.equal(new Date(monday).getDay(), 1);
  const [one, two, three] = WORDS.slice(0, 3);
  const answer = (p, item, correct, at, tag = "review") => scorePractice(p, { ...makeQuestion(item, mistakeMode(item, p)), tag }, correct, at);
  const fresh = () => ({ ...initialProgress(monday), onboarded: true });
  const show = (p, at, props = {}) => text(renderToStaticMarkup(createElement(Harvest, { p, at, ...props })));

  await check("gains follow one item over three days", () => {
    let p = answer(fresh(), one, false, monday);
    assert.deepEqual(harvest(p, monday), [], "a miss is not a gain");
    p = answer(p, two, true, monday + 1000);
    assert.deepEqual(harvest(p, monday), [], "nor is a word that was never weak");
    p = reload(answer(p, one, true, monday + DAY));
    const [gain] = harvest(p, monday + DAY);
    assert.deepEqual([gain.label, gain.box, gain.left, gain.missed], [one.term, 1, 2, true]);
    assert.match(show(p, monday + DAY), new RegExp(`${one.term} 今天答對了\\s*之前你答錯過，再對 2 天就攻克`));
    p = answer(p, one, true, monday + DAY + 3600000);
    assert.equal(harvest(p, monday + DAY)[0].box, 1, "a second hit the same day adds nothing");
    assert.equal(harvest(p, monday + DAY).length, 1);
    assert.deepEqual(harvest(p, monday + 2 * DAY), [], "tomorrow starts empty");
    p = answer(p, one, true, monday + 3 * DAY);
    assert.equal(harvest(p, monday + 3 * DAY)[0].left, 1);
    assert.doesNotMatch(show(p, monday + 3 * DAY), /攻克了/);
    p = answer(p, one, true, monday + 7 * DAY);
    assert.match(show(p, monday + 7 * DAY), /攻克了！\s*三個不同的日子都答對/);
    assert.equal(p.masteredWeakPoints, 1, "and it agrees with the mastery counter");
    p = answer(p, one, true, monday + 30 * DAY);
    assert.deepEqual(harvest(p, monday + 30 * DAY), [], "an old mastery is not announced twice");
  });

  await check("a miss takes today's gain back, and the closest one leads", () => {
    let p = fresh();
    for (const item of [one, two, three]) p = answer(p, item, false, monday);
    p = { ...p, weakPoints: { ...p.weakPoints, [two.id]: { box: 1, due: monday + DAY } } };
    const at = monday + DAY + 60000;
    for (const item of [one, two, three]) p = answer(p, item, true, at);
    assert.deepEqual(harvest(p, at).map(gain => gain.id), [two.id, three.id, one.id]);
    assert.match(show(p, at), /另外 2 個弱點也前進一步/);
    p = answer(p, two, false, at + 1000);
    assert.deepEqual(harvest(p, at).map(gain => gain.id), [three.id, one.id]);
  });

  await check("without a gain the card is still true", () => {
    assert.match(show(fresh(), monday, { missed: 3 }), /答錯的 3 題已排入複習/);
    assert.match(show(fresh(), monday), /全部答對，沒有新的弱點/);
    const starred = { ...fresh(), weakPoints: { [one.id]: { box: 0, due: 0 } } };
    const p = answer({ ...starred, lastStudyId: two.id }, one, true, monday);
    assert.equal(harvest(p, monday)[0].missed, false, "a starred word was never missed");
    assert.doesNotMatch(show(p, monday), /答錯過/);
  });

  await check("every question type has a short name", () => {
    const at = monday, base = fresh(), names = [...ITEM_BY_ID.keys()].map(id => {
      const p = { ...base, weakPoints: { [id]: { box: 1, due: at } }, gains: { day: "2027-1-11", ids: [id] } };
      const [gain] = harvest(p, at);
      assert.ok(gain?.label && !gain.label.includes("undefined") && !gain.label.includes("____"), id);
      return gain.label;
    });
    assert.ok(Math.max(...names.map(name => name.length)) <= 60);
    const custom = { ...fresh(), weakPoints: { "custom:layoff": { box: 1, due: at } }, gains: { day: "2027-1-11", ids: ["custom:layoff", "no-such-id"] } };
    assert.deepEqual(harvest(custom, at).map(gain => gain.label), ["layoff"]);
  });

  // What App does when the day's last step lands.
  const finishDay = (p, at) => {
    p = openDay(p, at);
    return creditCampaign({ ...p, quests: { ...p.quests, duels: 1 } }, at);
  };
  await check("#19 five campaign days finish the weekly answer goal", () => {
    let p = openDay(fresh(), monday);
    for (let day = 0; day < 5; day++) {
      const at = monday + day * DAY;
      assert.equal(weeklyStatus(p, at).goals[0].ready, false, `day ${day}`);
      p = finishDay(p, at);
      p = reload(finishDay(p, at + 60000));
      assert.equal(weeklyStatus(p, at).goals[0].paths[1].value, day + 1, "once per day");
    }
    const friday = monday + 4 * DAY;
    assert.equal(weeklyStatus(p, friday).goals[0].paths[0].value, 0);
    const paid = claimWeekly(p, p.weekly.key, 0, friday);
    assert.equal(paid.coins - p.coins, 60, "the pay is unchanged");
    assert.equal(claimWeekly(paid, p.weekly.key, 0, friday), paid, "and paid once");
    assert.equal(weeklyStatus({ ...p, casualWins: p.casualWins + 50 }, friday).goals[0].gold, 60);
    assert.equal(chestGold, 150);
    const back = openDay(p, monday);
    assert.equal(finishDay(back, monday).campaigns, p.campaigns, "turning the clock back earns no day");
    const next = openDay(reload(paid), monday + 7 * DAY);
    assert.equal(weeklyStatus(next, monday + 7 * DAY).goals[0].paths[1].value, 0, "a new week starts at zero");
  });

  await check("old saves, damaged fields and two devices", () => {
    let p = finishDay(answer(answer(fresh(), one, false, monday), one, true, monday + DAY), monday + DAY);
    const { gains, campaigns, ...old } = p;
    const { campaigns: _, ...week } = old.weekly;
    const upgraded = reload({ ...old, weekly: week });
    assert.equal(upgraded.campaigns, 0);
    assert.equal(upgraded.weekly.campaigns, 0);
    assert.deepEqual(harvest(upgraded, monday + DAY), []);
    for (const key of ["coins", "rank", "weakPoints", "inventory", "quests", "masteredIds"])
      assert.deepEqual(upgraded[key], reload(p)[key], key);
    assert.deepEqual(reload(p).gains, gains);
    for (const junk of [7, "x", null, [], { day: "nope", ids: 3 }, { day: "2027-1-12", ids: [4, "no-such-id", null] }]) {
      const safe = reload({ ...p, gains: junk, campaigns: "many" });
      assert.deepEqual(harvest(safe, monday + DAY), []);
      assert.equal(safe.campaigns, 0);
      assert.equal(safe.coins, p.coins);
    }
    const at = monday + DAY;
    const phone = answer(answer(p, two, false, at), three, false, at);
    const tablet = { ...phone, gains: { ...phone.gains, ids: [three.id] }, weakPoints: { ...phone.weakPoints, [three.id]: { box: 1, due: at + 2 * DAY } } };
    for (const merged of [mergeSaves(phone, tablet), mergeSaves(tablet, phone)])
      assert.deepEqual(harvest(reload(merged), at).map(gain => gain.id).sort(), [one.id, three.id].sort());
    const { campaigns: gone, ...early } = phone;
    const mixed = mergeSaves({ ...early, weekly: week }, phone);
    assert.equal(mixed.campaigns, campaigns);
    assert.equal(mixed.weekly.campaigns, 0, "never NaN");
  });

  const placed = (rating, answered = 400, extra = {}) => ({ ...fresh(), played: answered,
    placements: [{ date: monday, mmr: rating, rank: fresh().rank, answers: [], answered: 0 }],
    abilities: Object.fromEntries(["vocab", "grammar", "reading", "listening", "paraphrase"].map(k => [k, { rating, toeic: "", cefr: "" }])), ...extra });
  await check("#16 the next goal is always within reach", () => {
    for (let rating = 400; rating <= 2800; rating += 20) for (const targetScore of [550, 700, 860, 990]) {
      const p = placed(rating, 400, { targetScore }), { low, high } = scoreRange(p), goal = scoreGoal(p);
      assert.doesNotMatch(goal, /距目標/);
      if (high >= targetScore) { assert.match(goal, /目標/); continue; }
      const next = Number(goal.match(/(\d+) 分$/)[1]);
      assert.ok(next <= targetScore && (low <= 5 ? next === high : next > low && next - low <= 50), `${rating}: ${goal}`);
    }
  });

  const noop = () => {};
  const lobby = (p, at = monday) => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop } },
    createElement(BattleLobby, { progress: openDay(p, at), at, onName: noop, onMode: noop, onReview: noop, onPlacement: noop, onWardrobe: noop })));
  await check("#16 a new player sees one thing to do", () => {
    const html = lobby(fresh());
    assert.match(html, /開始定級/);
    for (const hidden of ["每日任務", "獎勵之路", "預測多益", "/ 100 LP"]) assert.ok(!text(html).includes(hidden), hidden);
    assert.ok(!html.includes("reward-road"));
    const owed = openDay(fresh(), monday);
    assert.match(lobby({ ...owed, quests: { ...owed.quests, bestCombo: 3 } }), /每日任務/, "a waiting reward is never hidden");
    const veteran = lobby(placed(1000));
    for (const shown of ["每日任務", "預測多益", "下一個小目標", "和段位差在哪"]) assert.ok(veteran.includes(shown), shown);
    // V2.19: Matcha takes this place. The road stays in the settlement and the collection.
    assert.ok(!veteran.includes("reward-road") && veteran.includes("cat-strip"));
    assert.ok(!/聽力 |距目標/.test(text(veteran)));
    assert.match(renderToStaticMarkup(createElement(ScoreEstimate, { p: placed(1000) })), /聽力 /, "the split stays on the stats page");
  });

  await check("the lobby repeats today's gains", () => {
    let p = answer({ ...placed(1000), weakPoints: { [one.id]: { box: 0, due: 0 } }, lastStudyId: two.id }, one, true, monday);
    assert.match(text(lobby(p)), /今天有 1 個弱點前進一步/);
    p = creditCampaign({ ...p, quests: { ...p.quests, duels: 1 } }, monday);
    assert.ok(p.quests.claimed.includes(CAMPAIGN_CLAIM));
    assert.match(text(lobby(p)), /今天有 1 個弱點前進一步/);
  });
} finally {
  await server.close();
}
if (failures.length) { console.error(`\n${failures.length} 項沒過：${failures.join("、")}`); process.exit(1); }
console.log("v2.17: today's gains, the calmer lobby, the next goal and the campaign route hold");
