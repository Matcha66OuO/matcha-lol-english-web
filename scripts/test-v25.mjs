import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode, loadProgress, saveProgress, STORAGE_KEY } = await server.ssrLoadModule("/src/engine/storage.ts");
  const { openDay, creditStreak, streakStatus, STREAK_ANSWERS, dailyQuests, claimDaily, addReport, exportReports, bonus } = await server.ssrLoadModule("/src/engine/daily.ts");
  const { scorePractice, startPlacement, scoreRanked } = await server.ssrLoadModule("/src/engine/adaptiveEngine.ts");
  const { newActivity } = await server.ssrLoadModule("/src/engine/activity.ts");
  const { reviewCard } = await server.ssrLoadModule("/src/engine/srsEngine.ts");
  const at = n => new Date(2026, 11, 25 + n, 0, 0, 0).getTime();
  const reload = p => parseProgress(JSON.stringify(p), false);
  const fresh = initialProgress(at(0));
  assert.equal(reload(fresh).onboarded, false);
  // Opening the app never earns a streak day; five answers do.
  assert.equal(openDay(fresh, at(3)).currentStreak, 0);
  const study = (p, t, n = STREAK_ANSWERS) => {
    p = openDay(p, t);
    for (let i = 0; i < n; i++) p = creditStreak({ ...p, ...newActivity(p, t) }, t);
    return p;
  };
  const four = study(fresh, at(0), STREAK_ANSWERS - 1);
  assert.deepEqual([four.currentStreak, streakStatus(four, at(0)).left], [0, 1]);
  const earned = study(fresh, at(0));
  assert.equal(earned.currentStreak, 1);
  assert.equal(creditStreak(earned, at(1)-1), earned);
  assert.equal(openDay(earned, at(1)-1), earned);
  assert.equal(study(earned, at(1)).currentStreak, 2);
  assert.equal(study(earned, at(2)).currentStreak, 1);
  assert.equal(openDay(earned, at(-10)), earned);
  let p = earned;
  for (let day = 1; day <= 6; day++) p = study(reload(p), at(day));
  assert.equal(p.currentStreak, 7);
  assert.equal(p.streakShield, true);
  assert.equal(p.coins, bonus);
  assert.equal(study(reload(p), at(6)).coins, bonus);
  // A missed day keeps showing the streak while the shield can still save it.
  assert.deepEqual([7, 8, 9].map(day => streakStatus(p, at(day)).days), [7, 7, 0]);
  const protectedDay = study(p, at(8));
  assert.equal(protectedDay.currentStreak, 8);
  assert.equal(protectedDay.streakShield, false);
  assert.equal(study(protectedDay, at(10)).currentStreak, 1);
  for (const n of [9, 3000]) {
    const reset = study(p, at(n));
    assert.equal(reset.currentStreak, 1);
    assert.equal(reset.longestStreak, 7);
  }
  const first = openDay(fresh, at(0));

  const tasks = dailyQuests(first, at(0));
  assert.equal(tasks.length, 3);
  assert.deepEqual(tasks, dailyQuests(reload(first), at(1)-1));
  assert.notDeepEqual(tasks, dailyQuests(first, at(1)));
  assert.equal(claimDaily(first, first.day, at(0)), first);
  for (const goal of [10, 15, 20, 30]) {
    const p = { ...first, goal, daily: goal - 1 };
    const [task] = dailyQuests(p, at(0));
    assert.equal(task.title, "完成每日目標");
    assert.equal(task.goal, goal);
    assert.equal(task.ready, false);
    const done = { ...p, daily: goal };
    assert.ok(dailyQuests(done, at(0))[0].ready);
    const paid = claimDaily(done, first.day, at(0));
    assert.equal(paid.coins, task.gold);
    assert.equal(claimDaily({ ...paid, goal: 10 }, first.day, at(0)).coins, task.gold);
  }
  let trained = first;
  const question = fresh.round.question;
  for (let i = 0; i < first.goal / 2; i++) {
    trained = scorePractice(trained, question, true, at(0), i+1);
    trained = reviewCard(trained, question.id, 4, at(0));
  }
  // The third task asks for a different mode each day (V2.33), so it is played here.
  const inMode = (p, now) => {
    p = openDay(p, now);
    const { title, goal } = dailyQuests(p, now)[2], day = p.quests.date;
    return title.startsWith("自由練習") ? { ...p, quests: { ...p.quests, drills: goal } }
      : title.startsWith("單字亂鬥") ? { ...p, brawl: { best: 1, combo: 1, rounds: 1, paid: goal, day, today: goal, filed: 0, recent: [] } }
      : { ...p, readingDay: day };
  };
  assert.equal(new Set([0, 1, 2].map(n => dailyQuests(openDay(fresh, at(n)), at(n))[2].title)).size, 3);
  for (const n of [0, 1, 2]) {
    const before = openDay(fresh, at(n));
    assert.ok(!dailyQuests(before, at(n))[2].ready);
    assert.ok(dailyQuests(reload(inMode(before, at(n))), at(n))[2].ready, "day " + n);
    assert.ok(!dailyQuests(openDay(inMode(before, at(n)), at(n + 3)), at(n + 3))[2].ready, "yesterday's play never counts");
  }
  trained = inMode(trained, at(0));
  assert.ok(dailyQuests(reload(trained), at(0)).every(t => t.ready));
  const claimed = claimDaily(trained, first.day, at(1)-1);
  assert.equal(claimed.coins, tasks.reduce((sum,t) => sum+t.gold, 0));
  assert.equal(claimDaily(claimed, first.day, at(0)), claimed);
  assert.equal(claimDaily(reload(claimed), first.day, at(0)).coins, claimed.coins);
  assert.equal(claimDaily(trained, first.day, at(1)).coins, 0);
  const tomorrow = openDay(claimed, at(1));
  assert.ok(dailyQuests(tomorrow, at(1)).every(t => !t.claimed && !t.value && !t.ready));
  assert.equal(claimDaily(tomorrow, first.day, at(0)).coins, claimed.coins);

  const old = {...fresh, goal:15};
  for (const key of ["onboarded","targetScore","currentStreak","longestStreak","lastActiveDate","streakShield","reports","quests"]) delete old[key];
  assert.equal(reload(old).onboarded, false);
  const ranked = scoreRanked(first, 0, at(0));
  const answers = Array(10).fill({ id: question.id, mode: question.mode, correct: true });
  const placements = [{date:at(0), rank:first.rank, mmr:first.mmr, answers}];
  assert.equal(reload({...old,placements}).onboarded, true);
  assert.deepEqual(reload({...old,placements}).placements, placements);
  const {draw} = await server.ssrLoadModule("/src/engine/practice.ts");
  const casual = draw(1, [], false, first.mmr, undefined, undefined, first);
  const credited = reload(scorePractice(first, casual, true, at(0), 3));
  assert.equal(credited.coins, first.coins + 5);
  assert.equal(scorePractice(credited, casual, true, at(0)+1, 3), credited);
  assert.equal(scorePractice(credited, {...casual,practiceTurn:1}, true, at(0)+2, 3).coins, credited.coins);
  for (const evidence of [{played:1}, {history:ranked.history}, {active:startPlacement(first)},
    {items:trained.items}, {duelStats:{matches:1}}, {weakPoints:scorePractice(first,question,false,at(0)).weakPoints}]) {
    assert.equal(reload({...old,...evidence}).onboarded, true, Object.keys(evidence)[0]);
  }
  const legacy = {...old, items:trained.items, abilities:trained.abilities, rank:{...old.rank,step:4,lp:42},
    coins:245,inventory:["avatar-matcha"]};
  const migrated = reload(legacy);
  for (const key of ["goal","coins","inventory","rank","abilities","items"]) assert.deepEqual(migrated[key],legacy[key],key);
  const configured = reload({...first,onboarded:true,targetScore:860,goal:30});
  assert.equal(configured.targetScore,860);
  assert.equal(configured.goal,30);
  assert.equal(configured.onboarded,true);

  const report = {id:question.id, mode:question.mode, issue:"解析不清楚", note:"請補充例句", timestamp:at(0)};
  const reported = reload(addReport(configured, report));
  const local = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable:true, value:{
    getItem: key => local.get(key) ?? null,
    setItem: (key,value) => local.set(key,value),
  }});
  assert.ok(saveProgress(reported));
  assert.equal(STORAGE_KEY, "matcha_lol_english_web_v1");
  assert.deepEqual(JSON.parse(exportReports(loadProgress())), [report]);
  assert.deepEqual((await decodeSaveCode(await encodeSaveCode(reported))).reports, [report]);
  assert.deepEqual(reload({...reported,reports:[null,report,{}]}).reports,[report]);
  console.log("V2.5 migration, check-ins, quests, reports and backup round trip passed.");
} finally {
  await server.close();
}
