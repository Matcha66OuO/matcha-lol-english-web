// 模擬玩家玩一整年，算出每個牌位、每種題型多久開始重複。直接用 App 的出題引擎，不是用總題數推估。
// 用法：node scripts/sim-repeats.mjs stay [天數]    停在同一個牌位
//       node scripts/sim-repeats.mjs climb [天數]   從零基礎或 400 分一路打到 860 分
//       加 --json <檔名> 存下完整數字；ONLY=0,1 只跑某幾個牌位；PLAYERS=輕鬆,認真 只跑某幾種玩家
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}.ts`);
const { initialProgress } = await load("engine/storage");
const e = await load("engine/adaptiveEngine");
const { draw, mistakeMode } = await load("engine/practice");
const { reviewSet } = await load("engine/campaign");
const { ITEM_BY_ID } = await load("data/wordBank");
const { RANKS, rankView, MMR_MAX, rankFromMmr } = await load("engine/rankSystem");
const { predictedScore } = await load("engine/predictedScore");

const DAY = 86_400_000;
let clock = 0, seed = 1;
Date.now = () => clock;
Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);

// 一天玩多少。複習是首頁「今日戰役」的 5 題到期弱點，不算重複。
export const PLAYERS = {
  輕鬆: { matches: 1, practice: 0, days: 5 },
  認真: { matches: 3, practice: 10, days: 7 },
  狂打: { matches: 10, practice: 30, days: 7 },
};
const FORMATS = ["單字", "片語", "短句", "文法", "單字專練", "同義替換", "聽問題選回答", "聽短文", "讀短文"];
const formatOf = item => item.passage ? (item.passage.kind === "listening" ? "聽短文" : "讀短文")
  : item.phrase ? (item.phrase === "phrase" ? "片語" : "短句")
  : item.part2 ? "聽問題選回答" : item.part ? "文法" : item.wordSkill ? "單字專練" : item.paraphrase ? "同義替換" : "單字";

function play({ days, plan, thetaOn, pin, start }) {
  clock = new Date(2027, 0, 4, 19).getTime();
  const rank = start.rank;
  let p = { ...initialProgress(clock), onboarded: true, played: 300, casualPlayed: 0, mmr: start.mmr, rank, peakStep: rank.step, roadStep: rank.step,
    abilities: e.seedAbilities(start.mmr), placements: [{ date: 1, mmr: start.mmr, rank, answers: [], answered: 0 }] };
  const last = new Map(), log = [];
  const serve = (question, day) => {
    const item = ITEM_BY_ID.get(question.id);
    const before = last.get(question.id);
    // 複習：以前答錯、還沒牢記的題目，新手村剛教過的字，還有牢記後隔四週以上的抽查。
    // 已經牢記（三天都答對）、四週內又出現的，玩家只會覺得重複。
    const point = p.weakPoints[question.id];
    const review = point ? point.box < 3 || day - before >= 28 : question.tag === "review";
    log.push({ day, id: question.id, mode: question.mode, format: formatOf(item), rank: RANKS.indexOf(rankView(p.rank).info),
      kind: before === undefined ? "new" : review ? "review" : point ? "mastered" : "repeat", gap: before === undefined ? null : day - before });
    last.set(question.id, day);
    const theta = thetaOn(day);
    return Math.random() < .25 + .73 / (1 + Math.exp((e.itemMmr(item) - theta) / 185));
  };
  for (let day = 0; day < days; day++) {
    if (day % 7 >= plan.days) continue;
    clock = new Date(2027, 0, 4 + day, 19).getTime();
    for (const id of reviewSet(p, clock)) {
      const item = ITEM_BY_ID.get(id);
      const question = e.tagged(e.makeQuestion(item, mistakeMode(item, p)), p);
      p = e.scorePractice(p, question, serve(question, day), clock += 9000, 0);
    }
    for (let match = 0; match < plan.matches; match++) {
      p = e.enqueue({ ...p, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
      for (let i = 0; i < 7; i++) {
        if (i) p = e.enqueue(p);
        const { question } = p.round;
        const ok = serve(question, day);
        p = { ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson && { lessonDone: true }) } };
        p = e.scoreRanked(e.startRankedClock(p, clock), question.options.findIndex(option => (option === question.answer) === ok), clock += 11000);
      }
      p = e.settleDuel(p);
      if (pin) p = { ...p, rank };
    }
    let previous;
    for (let i = 0; i < plan.practice; i++) {
      const question = draw(0, [], false, p.mmr, previous, undefined, p, 0);
      p = e.scorePractice(p, question, serve(question, day), clock += 11000, 0);
      previous = question.id;
    }
  }
  return { p, log };
}

const mode = process.argv[2] ?? "stay";
const total = Number(process.argv[3]) || 365;
let days = total;
const only = process.env.ONLY?.split(",").map(Number);
const who = process.env.PLAYERS?.split(",") ?? Object.keys(PLAYERS);
const results = [];
const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : "–";
function report(name, player, log, extra = {}) {
  const rows = {};
  for (const format of ["全部", ...FORMATS]) {
    const mine = format === "全部" ? log : log.filter(entry => entry.format === format);
    if (!mine.length) continue;
    const asked = mine.filter(entry => entry.kind !== "review");
    const again = entry => entry.kind === "repeat" || entry.kind === "mastered";
    const repeats = asked.filter(again);
    // 開始重複：從這一天起的 7 天裡，非複習題有一成以上是看過的。
    let from = null;
    for (let day = 0; day < days && from === null; day++) {
      const week = asked.filter(entry => entry.day >= day && entry.day < day + 7);
      if (week.length >= 3 && week.filter(again).length / week.length >= .1) from = day;
    }
    const share = (a, b) => { const span = asked.filter(entry => entry.day >= a && entry.day < b); return pct(span.filter(again).length, span.length); };
    rows[format] = { 每天: (mine.length / days).toFixed(1), 開始重複: from === null ? "–" : `第 ${from + 1} 天`, 前半年: share(0, 182), 後半年: days > 182 ? share(182, 365) : "–",
      "30天內再遇": pct(repeats.filter(entry => entry.gap <= 30).length, asked.length), 牢記又出現: pct(repeats.filter(entry => entry.kind === "mastered").length, asked.length), 複習: pct(mine.length - asked.length, mine.length), 看過幾題: new Set(mine.map(entry => entry.id)).size,
      半年缺: repeats.filter(entry => entry.day < 182).length, 一年缺: days > 182 ? repeats.length : "–" };
  }
  console.log(`\n${name}・${player}`, extra);
  console.table(rows);
  results.push({ name, player, rows, ...extra });
}
try {
  if (mode === "stay") {
    for (const [index, rank] of RANKS.entries()) {
      if (only && !only.includes(index)) continue;
      const middle = Math.round((rank.mmr + (RANKS[index + 1]?.mmr ?? MMR_MAX)) / 2);
      for (const player of who) {
        // 每天上百題的人不會一整年停在同一個牌位，算半年就好，也省一半時間。
        days = player === "狂打" ? Math.min(total, 182) : total;
        seed = 900 + index;
        const step = index < 7 ? index * 4 + 1 : index + 21;
        const { p, log } = play({ days, plan: PLAYERS[player], pin: true, thetaOn: () => middle, start: { mmr: middle, rank: { step, lp: 40, zeroLosses: 0, promo: null } } });
        report(rank.zh, player, log, { 預測分: predictedScore(p.abilities).total });
      }
    }
  } else {
    // 從哪裡開始，都在 days 天內練到 860 分（能力 1940），之後不再進步。
    for (const from of [150, 545]) for (const player of who) {
      seed = 77 + from;
      const thetaOn = day => from + (2000 - from) * day / days;
      const { p, log } = play({ days, plan: PLAYERS[player], pin: false, thetaOn, start: { mmr: from, rank: rankFromMmr(from) } });
      const spent = RANKS.map((rank, index) => [rank.zh, new Set(log.filter(entry => entry.rank === index).map(entry => entry.day)).size]).filter(([, count]) => count);
      report(`從 ${predictedScore(e.seedAbilities(from)).total} 分開始`, player, log, { 預測分: predictedScore(p.abilities).total, 各牌位天數: spent.map(([zh, count]) => `${zh} ${count}`).join("、") });
      const perRank = Object.fromEntries(RANKS.map((rank, index) => {
        const mine = log.filter(entry => entry.rank === index && entry.kind !== "review");
        return [rank.zh, { 非複習題: mine.length, 重複: pct(mine.filter(entry => entry.kind !== "new").length, mine.length) }];
      }).filter(([, row]) => row.非複習題));
      // 每格是缺幾題：那時候沒有新題可出，只好再出看過的。
      for (const [index, rank] of RANKS.entries()) if (perRank[rank.zh]) for (const format of FORMATS) {
        const short = log.filter(entry => entry.rank === index && entry.format === format && (entry.kind === "repeat" || entry.kind === "mastered")).length;
        if (short) perRank[rank.zh][format] = short;
      }
      console.table(perRank);
      results.at(-1).perRank = perRank;
    }
  }
} finally { await server.close(); }
const out = process.argv.indexOf("--json");
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify(results, null, 1));
