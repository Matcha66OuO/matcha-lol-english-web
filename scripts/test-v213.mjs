// V2.13: one score range, honest spaced review, earned streaks, and saves
// written by V2.12 carrying on without a jump.
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = file => server.ssrLoadModule("/src/" + file + ".ts");
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage");
  const { predictedScore, scoreRange, targetGap, MIN_EVIDENCE } = await load("engine/predictedScore");
  const { reviewWeakPoint, masteryOf, MASTERY_STEPS } = await load("engine/srsEngine");
  const { creditStreak, openDay, streakStatus } = await load("engine/daily");
  const { snapshot } = await load("engine/weekly");
  const { seedAbilities, startPlacement, scorePlacement, advancePlacement } = await load("engine/adaptiveEngine");
  const { ACHIEVEMENTS } = await load("engine/duel");
  const { localDay } = await load("engine/activity");
  const { mergeSaves } = await load("services/saveMerge");
  const { WORDS, PART2_ITEMS } = await load("data/wordBank");
  const reload = p => parseProgress(JSON.stringify(p), false);
  const now = Date.now(), DAY = 86400000;

  // --- Score -------------------------------------------------------------
  const answered = (n, rating = 1400) => ({ ...initialProgress(), played: n, abilities: seedAbilities(rating) });
  assert.match(scoreRange(answered(MIN_EVIDENCE - 1)).label, /再答 1 題/);
  const widths = [15, 60, 200, 1000].map(n => { const r = scoreRange(answered(n)); return r.high - r.low; });
  assert.deepEqual(widths, widths.toSorted((a, b) => b - a));
  assert.ok(widths[0] > 120 && widths[3] < 90, String(widths));
  assert.deepEqual([15, 1000].map(n => scoreRange(answered(n)).preliminary), [true, false]);
  for (const rating of [400, 700, 1200, 1700, 2300, 2800]) for (const n of [15, 1000]) {
    const p = answered(n, rating), r = scoreRange(p), { total } = predictedScore(p.abilities);
    assert.ok(r.low - 5 <= total && total <= r.high + 5 && r.high <= 990, `${rating}: ${r.label}`);
  }
  assert.match(scoreRange(answered(1000, 150)).label, /以下$/);
  assert.match(targetGap({ ...answered(1000, 1000), targetScore: 990 }), /距目標 990 約 \d+–\d+ 分/);
  assert.match(targetGap({ ...answered(1000, 2700), targetScore: 550 }), /已超過目標/);
  // Placement refits the abilities, so it restarts the evidence count.
  let placed = { ...answered(900) };
  placed.active = startPlacement(placed);
  while (placed.active) placed = advancePlacement(scorePlacement(placed, 0, now), now);
  assert.equal(placed.placements[0].answered, 900);
  assert.equal(scoreRange(reload(placed)).preliminary, true);
  assert.equal(scoreRange({ ...placed, played: 1100 }).preliminary, false);

  // --- Spaced review -----------------------------------------------------
  const id = WORDS[0].id;
  const evening = new Date(2026, 11, 26, 21).getTime();
  let p = initialProgress();
  const answer = (ok, at) => { p = { ...p, lastStudyId: "other", ...reviewWeakPoint({ ...p, lastStudyId: "other" }, id, ok, at) }; };
  answer(false, evening);
  answer(true, evening + 60000);
  assert.equal(p.weakPoints[id].box, 1);
  for (let i = 0; i < 5; i++) answer(true, evening + 120000 + i);
  assert.deepEqual([p.weakPoints[id].box, p.masteredWeakPoints], [1, 0]);
  // Next day, one hour earlier than yesterday, is already due.
  answer(true, evening + DAY - 3600000);
  assert.equal(p.weakPoints[id].box, 2);
  assert.notEqual(masteryOf(p, id), "已攻克");
  answer(true, evening + 4 * DAY);
  assert.deepEqual([p.weakPoints[id].box, p.masteredWeakPoints, p.weakSteps], [MASTERY_STEPS, 1, 3]);
  assert.equal(masteryOf(p, id), "已攻克");
  answer(false, evening + 12 * DAY);
  assert.deepEqual([p.weakPoints[id].box, p.masteredWeakPoints], [0, 1]);
  // Late-night answers still have to wait for a real gap.
  const midnight = new Date(2026, 11, 26, 23, 59).getTime();
  const late = reviewWeakPoint({ ...p, lastStudyId: "other", weakPoints: { [id]: { box: 0, due: 0 } } }, id, true, midnight);
  assert.ok(late.weakPoints[id].due > midnight + 12 * 3600000);

  // --- A V2.12 save ------------------------------------------------------
  const today = localDay(now), yesterday = localDay(now - DAY);
  const old = { ...initialProgress(), played: 240, wins: 160, abilities: seedAbilities(1650), mmr: 1500, onboarded: true,
    currentStreak: 9, longestStreak: 12, lastActiveDate: yesterday, streakShield: true, coins: 340,
    masteredIds: [WORDS[1].id, WORDS[2].id], masteredWeakPoints: 6, lastStudyId: WORDS[3].id,
    weakPoints: { [WORDS[1].id]: { box: 3, due: now + 2 * DAY }, [WORDS[2].id]: { box: 3, due: now - DAY }, [WORDS[3].id]: { box: 0, due: now - 1 } },
    achievements: { lightning: 5, "fast-answer": 6 }, claimed: ["fast-answer"] };
  delete old.weakSteps;
  old.weekly = { ...old.weekly, mastered: 3 };
  delete old.weekly.steps;
  const next = reload(old);
  assert.deepEqual(next.abilities, old.abilities);
  assert.deepEqual(next.rank, old.rank);
  const range = scoreRange(next), before = predictedScore(old.abilities).total;
  assert.ok(Math.abs((range.low + range.high) / 2 - before) <= 5, "the range stays centred on the old score");
  assert.deepEqual(next.weakPoints, old.weakPoints);
  assert.deepEqual([next.masteredWeakPoints, next.masteredIds.length], [6, 2]);
  for (const word of [WORDS[1], WORDS[2]]) assert.equal(masteryOf(next, word.id), "已攻克");
  const kept = reviewWeakPoint(next, WORDS[2].id, true, now);
  assert.deepEqual([kept.weakPoints[WORDS[2].id].box, kept.masteredWeakPoints], [3, 6]);
  // This week's three masteries still count (towards the boss since V2.20).
  const mastered = p => snapshot(p, now).mastered - p.weekly.mastered;
  assert.equal(mastered(next), 3);
  // The streak survives opening, and only an earned day extends it.
  const opened = openDay(next, now);
  assert.deepEqual([opened.currentStreak, streakStatus(opened, now).days, opened.coins], [9, 9, next.coins]);
  assert.equal(creditStreak({ ...opened, day: today, daily: 5 }, now).currentStreak, 10);
  // A day V2.12 already credited is not taken back or counted twice.
  const credited = reload({ ...old, lastActiveDate: today, day: today, daily: 30 });
  assert.equal(creditStreak(credited, now), credited);
  assert.equal(streakStatus(credited, now).done, true);
  // The retired achievement is paid out once and is no longer offered.
  assert.ok(!ACHIEVEMENTS.some(([key]) => key === "lightning"));
  assert.equal(next.coins, 365);
  assert.equal(reload(next).coins, 365);
  assert.deepEqual(reload(next), next);
  assert.deepEqual((await decodeSaveCode(await encodeSaveCode(next))).weakPoints, next.weakPoints);
  for (const merged of [mergeSaves(next, reload(old)), mergeSaves(reload(old), next)]) {
    assert.equal(merged.masteredWeakPoints, 6);
    assert.equal(mastered(merged), 3);
  }

  // --- Question bank -----------------------------------------------------
  for (const [item, gone] of [["p2_118", /company card/], ["p2_343", /discontinued/], ["p2_344", /premium/]]) {
    const { part2, tip } = PART2_ITEMS.find(entry => entry.id === item);
    assert.equal(new Set([part2.answer, ...part2.distractors]).size, 3);
    assert.doesNotMatch(part2.distractors.join(" "), gone);
    assert.ok((part2.note ?? tip).length > 10);
  }
  console.log("V2.13 score range, spaced review, streak, save hand-over and content passed.");
} finally {
  await server.close();
}
