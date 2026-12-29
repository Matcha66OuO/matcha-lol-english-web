// V2.21: the home screen keeps its names, one badge at a time, the cat has a
// tab, a win is worth at most 60 LP, and a passage set ends by showing every
// answer. Each check covers something the owner ran into while playing V2.20.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const A = await load("engine/adaptiveEngine.ts");
  const { rankFromMmr } = await load("engine/rankSystem.ts");
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { openDay } = await load("engine/daily.ts");
  const { COLLECTIBLES, COLLECTION, ACHIEVEMENTS, isRankBadge, wornBadge } = await load("engine/duel.ts");
  const { exclusiveFor } = await load("engine/profile.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { BadgeArt } = await load("components/BadgeArt.tsx");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const { MatchSummaryModal } = await load("components/MatchSummaryModal.tsx");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const NOW = new Date(2026, 11, 30, 10).getTime();
  const reload = p => parseProgress(JSON.stringify(p), false);
  const text = html => html.replace(/<[^>]+>/g, "");
  const noop = () => {};
  const wrap = child => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop } }, child));
  const lobby = (p, extra) => wrap(createElement(BattleLobby, { progress: openDay(p, NOW), at: NOW, onName: noop, onMode: noop, onReview: noop, onPlacement: noop, onWardrobe: noop, ...extra }));
  const fresh = () => ({ ...initialProgress(NOW), onboarded: true });
  const placed = (mmr, extra = {}) => {
    const p = A.enterVillage(fresh(), NOW);
    return { ...p, mmr, abilities: A.seedAbilities(mmr), matchRun: { answers: [], firstWinBonus: 0 }, round: null, ...extra };
  };
  const play = (p, right) => {
    p = A.enqueue({ ...p, matchRun: { answers: [], firstWinBonus: 0 } });
    for (let i = 0; i < 7; i++) {
      if (i) p = A.enqueue(p);
      const { question } = p.round;
      p = A.startRankedClock({ ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson && { lessonDone: true }) } }, NOW + i * 9000);
      p = A.scoreRanked(p, right(i) ? question.options.indexOf(question.answer) : question.options.findIndex(option => option !== question.answer), NOW + i * 9000 + 4000);
    }
    return p;
  };
  const points = p => p.rank.step * 100 + p.rank.lp;

  await check("a win pays at most 60 LP, even far below the estimate with every bonus waiting", () => {
    let won = 0;
    for (const mmr of [700, 1100, 1650]) for (let run = 0; run < 8; run++) {
      const target = rankFromMmr(mmr).step;
      const before = play(placed(mmr, { rank: { step: Math.max(1, target - 3), lp: 5, zeroLosses: 0, promo: null }, pendingDailyLp: 30 }), () => true);
      const after = A.settleDuel(before);
      const gain = points(after) - points(before);
      if (gain <= 0) continue;
      won++;
      assert.ok(gain <= 60, `${mmr}: +${gain}`);
      assert.ok((after.matchRun.catchUp ?? 0) <= 20);
      // Bonus that did not fit under the cap waits for the next win.
      const banked = 30 + 15 - after.pendingDailyLp;
      assert.ok(banked >= 0 && banked <= 45 && banked <= gain, `${banked} of ${gain}`);
    }
    assert.ok(won > 12, `only ${won} wins`);
  });

  await check("the catch-up shown after a win survives a reload, nonsense does not", () => {
    const p = placed(1100);
    const run = catchUp => reload({ ...p, matchRun: { ...p.matchRun, catchUp } }).matchRun.catchUp;
    assert.equal(run(20), 20);
    for (const bad of [0, -5, 9999, "20", null, 1.5]) assert.equal(run(bad), undefined, String(bad));
  });

  await check("one badge is worn, and an old save with three keeps them on file", () => {
    const save = badges => ({ ...placed(1100), achievements: { "first-duel-win": 1, "five-streak": 1, gatekeeper: 1 },
      peakStep: 9, duelStats: { ...fresh().duelStats, matches: 9, wins: 5, bossWins: ["gatekeeper"] },
      equipped: { ...(fresh().equipped ?? {}), title: "title-rookie", frame: "frame-blackgold", avatar: "avatar-matcha", cardSkin: "card-obsidian", theme: "theme-obsidian", victory: "victory-confetti", soundPack: "sound-classic", badges } });
    const old = reload(save(["badge-first", "badge-streak", "badge-gold"]));
    assert.equal(old.equipped.badges.length, 3, "an older device still finds what it saved");
    assert.equal(wornBadge(old.equipped), "badge-gold");
    assert.equal(wornBadge({ badges: ["badge-first", "badge-rank-silver"] }), "badge-first", "the rank crest is not a badge");
    assert.equal(wornBadge({ badges: ["badge-rank-silver"] }), undefined);
    assert.equal(wornBadge(undefined), undefined);
    const home = lobby(old);
    assert.equal(home.match(/class="badge-art"/g).length, 2, "once beside the name, once on the share card");
    assert.match(lobby(reload(save([]))), /＋ 戴徽章/);
  });

  await check("every badge in the collection has art, and no rank crest is among them", () => {
    const badges = COLLECTION.filter(item => item.kind === "badge");
    assert.ok(badges.length > 20 && !badges.some(item => isRankBadge(item.id)));
    const drawings = badges.map(({ id }) => {
      const html = renderToStaticMarkup(createElement(BadgeArt, { id, size: 84 }));
      assert.ok((html.match(/<(path|circle|rect|ellipse|g)\b/g) ?? []).length > 5, `${id} is not drawn`);
      assert.match(renderToStaticMarkup(createElement(BadgeArt, { id, size: 84, locked: true })), /data-locked/);
      return html.replace(/_R_\w*_|:r\w+:/g, "");
    });
    assert.equal(new Set(drawings).size, badges.length, "two badges look the same");
    // Old rank badges stay valid ids, so no save loses anything.
    assert.equal(COLLECTIBLES.filter(item => isRankBadge(item.id)).length, 10);
    for (const [id] of ACHIEVEMENTS) assert.ok(!exclusiveFor(id).some(label => /戰徽/.test(label)), id);
  });

  await check("the home screen names its modes the same way all day", () => {
    const partial = A.enqueue(placed(1100));
    const states = { fresh: fresh(), placed: placed(1100),
      partial: { ...partial, matchRun: { ...partial.matchRun, answers: [{ id: "x", correct: true, delta: 0 }] } },
      done: placed(1100, { quests: { ...openDay(fresh(), NOW).quests, duels: 1 } }) };
    for (const [name, p] of Object.entries(states)) {
      const modes = text(lobby(p).match(/<div class="lobby-modes".*?<\/div>/s)[0]);
      assert.match(modes, /^積分對戰.+自由練習[^亂閱]*$/, name);
      assert.doesNotMatch(text(lobby(p)), /再打一場/, name);
      assert.match(text(lobby(p, { onBrawl: noop }).match(/<div class="lobby-modes".*?<\/div>/s)[0]), /自由練習[^亂閱]*單字亂鬥[^閱]*$/, name);
    }
  });

  await check("V2.22.1: a finished match leads to its results once, then to a new match", () => {
    const done = A.settleDuel(play(placed(1100), () => true));
    assert.match(text(lobby(done, { owed: true })), /積分對戰上一場打完了，先看結算/);
    assert.match(text(lobby(done)), /積分對戰1v1 對戰，贏了加喵力/);
    // The note that the results were shown has to outlive a reload.
    assert.equal(reload({ ...done, resultsSeen: "match#1" }).resultsSeen, "match#1");
    for (const bad of [7, null, {}, "x".repeat(301)]) assert.equal(reload({ ...done, resultsSeen: bad }).resultsSeen, undefined);
    const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
    const enter = app.slice(app.indexOf("function switchBattle"), app.indexOf("function toggleListening"));
    assert.match(enter, /resultsSeen\(current\.current\)\) return startNextMatch\(false\)/);
    assert.match(enter, /setSummaryDismissed\(false\)/);
    // Every way out of the results counts as having seen them.
    const modal = app.slice(app.indexOf("<MatchSummaryModal"), app.indexOf("onReplay={() => startNextMatch(false)}"));
    assert.equal(modal.match(/noteResultsSeen\(\)/g)?.length, 3);
  });

  await check("the cat is a tab that a save can reopen", () => {
    assert.equal(reload({ ...placed(1100), tab: "cat" }).tab, "cat");
    const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
    assert.match(app, /id: "cat", label: "養貓"/);
    assert.match(app, /nav-dot/);
  });

  await check("the results end with a way home and a rematch", () => {
    const before = play(placed(1100), i => i !== 2);
    const p = A.settleDuel(before);
    const html = wrap(createElement(MatchSummaryModal, { match: p.matchRun, rank: p.rank, startingRank: before.rank, progress: p,
      onReward: noop, onClose: noop, onHome: noop, onReplay: noop, onRevenge: noop }));
    assert.equal(text(html.match(/<footer.*?<\/footer>/s)[0]), "回大廳再打一場");
  });

  await check("a set stays silent until its last question, then shows every answer", () => {
    const sets = new Map();
    for (const item of ITEM_BY_ID.values()) if (item.passage?.groupId && item.passage.questionCount > 1)
      sets.set(item.passage.groupId, [...(sets.get(item.passage.groupId) ?? []), item]);
    const pickSet = test => [...sets.values()].find(items => items.length === items[0].passage.questionCount && test(items[0].passage))
      .sort((a, b) => a.passage.questionIndex - b.passage.questionIndex);
    const groups = [pickSet(p => p.kind === "reading" && p.questionCount === 2), pickSet(p => p.medium && p.questionCount === 3), pickSet(p => p.long), pickSet(p => p.kind !== "reading")];
    for (const items of groups) {
      const mode = items[0].passage.kind === "reading" ? "reading7" : "part34";
      const wrong = items[0].passage.distractors[0];
      const earlier = Object.fromEntries(items.slice(0, -1).map((item, i) => [item.id, { correct: i > 0, picked: i ? item.passage.answer : wrong }]));
      const render = (item, picked) => text(wrap(createElement(QuestionCard, { question: A.makeQuestion(item, mode), picked, accent: "US", marked: false, earlier })));
      const first = render(items[0], 0), last = items.at(-1);
      assert.match(first, /已記下你的答案.*一次公布每一題的正解和解說/);
      assert.doesNotMatch(first + render(last, null), /正解(?!和解說)/);
      const html = wrap(createElement(QuestionCard, { question: A.makeQuestion(last, mode), picked: 0, accent: "US", marked: false, earlier }));
      const review = [...html.matchAll(/<section class="set-answer".*?<\/section>/gs)].map(match => match[0]);
      assert.equal(review.length, items.length - 1, items[0].id);
      const decoded = review.map(part => text(part).replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
      assert.ok(decoded[0].startsWith("第 1 題答錯了"));
      for (const [i, part] of decoded.entries()) for (const piece of [items[i].passage.question, items[i].passage.answer])
        assert.ok(part.includes(piece), `${items[i].id}: ${piece}`);
      assert.ok(decoded[0].includes("你選的" + wrong));
      assert.ok(!/<details[^>]*>(?:(?!<\/details>).)*set-answer/s.test(html), "never behind a tap");
      // V2.24: the reasons for every question wait together inside 看詳解.
      const explain = text(html.slice(html.indexOf('<details class="explain"'))).replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
      for (const item of items) assert.ok(explain.includes(item.tip), `${item.id}: ${item.tip}`);
      // After a reload the pick is unknown: say right or wrong, never "not answered".
      const lost = text(wrap(createElement(QuestionCard, { question: A.makeQuestion(last, mode), picked: 0, accent: "US", marked: false, earlier: { [items[0].id]: { correct: false } } })));
      assert.ok(lost.includes("第 1 題答錯了") && !/第 1 題答錯了(?:(?!第 \d 題).)*你選的/s.test(lost));
    }
  });
} finally {
  await server.close();
}
if (failures.length) {
  console.error(`\n${failures.length} 項沒過：${failures.join("、")}`);
  process.exitCode = 1;
} else console.log("V2.21 checks passed");
