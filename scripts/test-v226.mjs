// V2.26: 模擬考, a smaller TOEIC. Checks that every paper has the promised
// questions and recordings with one right answer each, that the score range holds
// for simulated players, and that a sitting is paid and counted only once.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import simplifiedToTraditional from "opencc-js/dict/STCharacters";
import traditionalToSimplified from "opencc-js/dict/TSCharacters";
import taiwanVariants from "opencc-js/dict/TWVariants";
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
  const { mergeSaves } = await load("services/saveMerge.ts");
  const { creditGrowth, growthOf } = await load("engine/growth.ts");
  const { dailyCount } = await load("engine/activity.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { chanceAt } = await load("engine/predictedScore.ts");
  const e = await load("engine/exam.ts");
  const b = await load("engine/examBank.ts");
  const audio = JSON.parse(readFileSync(new URL("../src/data/mockAudio.json", import.meta.url), "utf8"));
  const clips = new URL("../public/audio/listening/mock/", import.meta.url);

  const DAY = 86400000, noon = new Date(2027, 0, 6, 12).getTime();
  const reload = p => parseProgress(JSON.stringify(p), false);
  const papers = e.EXAM_FORMS.map(form => ({ form, paper: b.PAPERS[form.id] }));
  const questions = papers.flatMap(({ form, paper }) => paper.units.flatMap(unit => unit.q.map(q => ({ ...q, unit, form }))));
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const answersAt = (paper, level, right = q => random() < chanceAt(level, { rating: q.r, choices: q.o.length })) =>
    Object.fromEntries(paper.units.flatMap(unit => unit.q.map(q => [q.id, right(q) ? q.k : (q.k + 1) % q.o.length])));

  // --- The papers ---------------------------------------------------------------
  await check("each paper has the promised parts, in the order of the real test", () => {
    for (const { form, paper } of papers) {
      assert.equal(e.examSize(form), form.minutes === 15 ? 25 : 50);
      assert.deepEqual(form.counts, [1, 2, 3, 4, 5, 6, 7].map(part => paper.units.filter(unit => unit.part === part).flatMap(unit => unit.q).length), form.id);
      const parts = paper.units.map(unit => unit.part);
      assert.deepEqual(parts, [...parts].sort(), `${form.id} mixes its parts`);
      for (const unit of paper.units) {
        assert.equal(unit.q.length, unit.part === 3 || unit.part === 4 ? 3 : unit.part === 6 ? 4 : unit.part === 7 ? unit.q.length : 1);
        if (unit.part === 6) unit.q.forEach((q, i) => assert.ok(unit.docs[0].text.includes(`(${i + 1}) _____`), `${q.id} has no blank`));
      }
      // Within a minute and a half of the advertised length.
      assert.ok(Math.abs(b.paperSeconds(form.id) - form.minutes * 60) < 120, `${form.id} takes ${b.paperSeconds(form.id)} s`);
    }
  });
  await check("every question has one marked answer, Chinese for each option and a reason", () => {
    assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
    for (const q of questions) {
      assert.ok(!ITEM_BY_ID.has(q.id), `${q.id} is also an id in the bank`);
      assert.equal(q.o.length, q.unit.part === 2 ? 3 : 4, q.id);
      assert.equal(new Set(q.o.map(option => option.toLowerCase())).size, q.o.length, `${q.id} repeats an option`);
      assert.ok(q.zh.length === q.o.length && q.zh.every(Boolean) && q.askZh && q.note.length >= 8, q.id);
      assert.ok(Number.isInteger(q.k) && q.k >= 0 && q.k < q.o.length, q.id);
      assert.ok(q.r >= 600 && q.r <= 2300, q.id);
    }
    const texts = questions.filter(q => q.unit.part !== 6 && q.unit.part !== 1).map(q => q.ask + q.o.join());
    assert.equal(new Set(texts).size, texts.length, "a question appears in two papers");
  });
  await check("neither the length nor the position of an option gives the answer away", () => {
    for (const { form } of papers) {
      const own = questions.filter(q => q.form === form);
      const longest = own.filter(q => q.o.every((option, i) => i === q.k || option.length < q.o[q.k].length));
      assert.ok(longest.length <= own.length * .4, `${form.id}: ${longest.length} right answers are the longest`);
      for (let k = 0; k < 4; k++) assert.ok(own.filter(q => q.k === k).length <= own.length * .36, `${form.id}: too many ${"ABCD"[k]}`);
    }
  });
  await check("the Chinese is written in Traditional characters", () => {
    const dictionary = text => text.split("|").map(entry => entry.split(" "));
    const traditional = new Set([...dictionary(traditionalToSimplified).map(([key]) => key), ...dictionary(simplifiedToTraditional).flatMap(([, ...values]) => values), ...dictionary(taiwanVariants).flat(), ..."岩伙后占斗游征采准凶干里佣台划峰"]);
    const simplifiedOnly = new Set(dictionary(simplifiedToTraditional).map(([key]) => key).filter(key => !traditional.has(key)));
    for (const { form, paper } of papers) for (const char of JSON.stringify(paper)) assert.ok(!simplifiedOnly.has(char), `${form.id}: ${char}`);
  });
  await check("every listening unit has its recording, and nothing is left over", () => {
    const names = papers.flatMap(({ paper }) => paper.units.filter(unit => unit.part <= 4).map(unit => unit.q[0].id));
    for (const { paper } of papers) for (const unit of paper.units.filter(unit => unit.part <= 4)) {
      const clip = audio[unit.q[0].id];
      assert.ok(clip && existsSync(new URL(`${unit.q[0].id}.mp3`, clips)), unit.q[0].id);
      assert.equal(clip.cues.length, unit.q.length + 1);
      assert.deepEqual(clip.cues, [...clip.cues].sort((x, y) => x - y));
      assert.ok(clip.seconds - clip.cues.at(-1) >= (unit.part < 3 ? 4.9 : 7.9), `${unit.q[0].id} leaves no time to answer`);
    }
    assert.deepEqual(Object.keys(audio).sort(), [...names].sort());
    assert.deepEqual(readdirSync(clips).sort(), names.map(name => `${name}.mp3`).sort());
  });

  // --- The score ----------------------------------------------------------------
  await check("the share of right answers gives about the score of the published estimates", () => {
    // Both sections, from the two tables named in predictedScore.ts.
    const expected = { listening: { 30: [80, 155], 50: [205, 255], 70: [310, 355], 90: [430, 480] }, reading: { 30: [55, 155], 50: [175, 255], 70: [300, 345], 90: [430, 465] } };
    for (const [name, table] of Object.entries(expected)) {
      const pool = questions.filter(q => (q.unit.part > 4) === (name === "reading"));
      const share = level => 100 * pool.reduce((sum, q) => sum + chanceAt(level, { rating: q.r, choices: q.o.length }), 0) / pool.length;
      for (const [percent, [low, high]] of Object.entries(table)) {
        let level = 0;
        while (share(level) < Number(percent) && level < 3500) level += 5;
        const score = b.SCALE[name](level);
        assert.ok(score >= low - 10 && score <= high + 10, `${name} ${percent}%: ${score}, not ${low}–${high}`);
      }
    }
  });
  await check("the range holds the true score of about four in five simulated players", () => {
    for (const { form, paper } of papers) {
      let inside = 0, all = 0, width = 0;
      for (const level of [500, 700, 900, 1100, 1400, 1700, 2000, 2300]) for (let i = 0; i < 120; i++) {
        const { total } = b.gradeExam(paper, answersAt(paper, level), noon).score;
        const truth = b.SCALE.listening(level) + b.SCALE.reading(level);
        inside += Number(total[0] <= truth && truth <= total[1]); all++; width += total[1] - total[0];
      }
      assert.ok(inside / all > .7, `${form.id}: ${(100 * inside / all).toFixed()}% inside`);
      console.log(`  ${form.id}: ${(100 * inside / all).toFixed()}% inside, ${(width / all).toFixed()} points wide`);
    }
  });
  await check("more right answers never lower the score, and both ends are reachable", () => {
    for (const { paper } of papers) {
      const order = paper.units.flatMap(unit => unit.q).sort((x, y) => x.r - y.r).map(q => q.id);
      let before = [0, 0];
      for (let n = 0; n <= order.length; n++) {
        const known = new Set(order.slice(0, n));
        const { total } = b.gradeExam(paper, answersAt(paper, 0, q => known.has(q.id)), noon).score;
        assert.ok(total[0] >= before[0] && total[1] >= before[1] && total[0] <= total[1], `${paper.id} ${n}: ${before} to ${total}`);
        before = total;
      }
      assert.equal(before[1], 990);
      assert.ok(before[0] >= 860, `${paper.id}: a perfect paper starts at ${before[0]}`);
      const blank = b.gradeExam(paper, {}, noon);
      assert.ok(blank.score.total[0] >= 10 && blank.score.listening[0] >= 5 && blank.score.reading[0] >= 5, "below the lowest TOEIC score");
      assert.ok(blank.score.total[1] <= 450, `${paper.id}: a blank paper reaches ${blank.score.total[1]}`);
      assert.deepEqual(blank.answered, [0, 0]);
      assert.ok(!e.scorable(paper.id, blank.answered), "a blank paper gets no score");
      assert.ok(e.scorable(paper.id, b.gradeExam(paper, answersAt(paper, 900), noon).answered));
    }
  });
  await check("the advice names the part that fell behind, not the one with hard questions", () => {
    for (const { paper } of papers) for (const part of [3, 5, 7]) {
      const own = new Set(paper.units.filter(unit => unit.part === part).flatMap(unit => unit.q.map(q => q.id)));
      assert.equal(b.weakestPart(paper, b.gradeExam(paper, answersAt(paper, 0, q => !own.has(q.id)), noon)).part, part);
    }
    assert.equal(b.weakestPart(papers[0].paper, b.gradeExam(papers[0].paper, answersAt(papers[0].paper, 0, () => true), noon)), undefined);
  });

  // --- The save -----------------------------------------------------------------
  const player = () => ({ ...initialProgress(noon), onboarded: true, coins: 100, casualPlayed: 200, casualWins: 120 });
  const { form, paper } = papers[3];
  const good = b.gradeExam(paper, answersAt(paper, 1700), noon);
  await check("one sitting is counted once, and leaves the rank alone", () => {
    const p = player(), after = e.settleExam(p, good, noon);
    const right = good.right.reduce((x, y) => x + y);
    assert.equal(after.coins, 100 + right * e.EXAM_GOLD);
    assert.equal(after.casualPlayed, 250);
    assert.equal(after.casualWins, 120 + right);
    assert.equal(dailyCount(after, noon), 50);
    assert.deepEqual([after.rank, after.mmr, after.wins, after.played], [p.rank, p.mmr, p.wins, p.played]);
    assert.ok(growthOf(creditGrowth(p, after, noon)).xp > growthOf(p).xp);
    assert.equal(e.settleExam(after, good, noon), after, "settled twice");
    const again = e.settleExam(after, { ...good, at: noon + DAY }, noon + DAY);
    assert.equal(again.coins, after.coins, "the same paper pays once");
    assert.deepEqual(again.abilities, after.abilities, "a paper seen before moves nothing");
    assert.equal(again.exams.length, 2);
    // A blank paper earns nothing and does not touch the estimate.
    const blank = e.settleExam(p, b.gradeExam(paper, {}, noon), noon);
    assert.deepEqual([blank.coins, blank.casualPlayed, blank.abilities.reading.rating], [100, 200, p.abilities.reading.rating]);
  });
  await check("the everyday estimate moves towards the exam without overshooting", () => {
    for (const from of [700, 1200, 1700, 2300]) {
      const p = player();
      for (const key of Object.keys(p.abilities)) p.abilities[key] = { ...p.abilities[key], rating: from };
      const after = e.settleExam(p, good, noon);
      for (const [key, section] of [["listening", "listening"], ["reading", "reading"], ["grammar", "reading"]]) {
        const goal = good.score.levels[section].rating, now = after.abilities[key].rating;
        assert.ok(Math.abs(goal - now) <= Math.abs(goal - from) && (goal - now) * (goal - from) >= 0, `${key}: ${from} to ${now}, exam ${goal}`);
      }
    }
  });
  await check("the next paper is one not sat yet", () => {
    let p = player();
    const order = [];
    for (let i = 0; i < 4; i++) {
      const next = e.nextForm(p, 15);
      order.push(next.id);
      p = e.settleExam(p, { ...b.gradeExam(b.PAPERS[next.id], {}, noon + i) }, noon);
    }
    assert.deepEqual(order, ["m15a", "m15b", "m15c", "m15a"]);
    assert.equal(e.nextForm(p, 30).id, "m30a");
  });
  await check("records survive reloads, save codes and merges; broken ones are dropped", async () => {
    const p = e.settleExam(player(), good, noon);
    assert.deepEqual(reload(p).exams, p.exams);
    assert.deepEqual((await decodeSaveCode(await encodeSaveCode(p))).exams, p.exams);
    const old = player();
    assert.equal(reload(old).exams, undefined, "an old save gains nothing by itself");
    assert.equal(reload(old).coins, old.coins);
    const other = e.settleExam(player(), b.gradeExam(b.PAPERS.m15a, {}, noon + 5), noon);
    const merged = mergeSaves(p, other);
    assert.deepEqual(merged.exams.map(record => record.form), ["m15a", form.id]);
    const [record] = p.exams;
    for (const bad of [null, 5, {}, { ...record, form: "x" }, { ...record, at: -1 }, { ...record, parts: [9, 9, 9, 9, 9, 9, 9] }, { ...record, total: [900, 100] }, { ...record, total: [0, 5000] }])
      assert.equal(e.cleanExams([bad]), undefined, JSON.stringify(bad));
    assert.equal(e.cleanExams([record, record]).length, 1);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`\n${failures.length} 項沒過`); process.exit(1); }
console.log("V2.26 模擬考：全部通過");
