// 模擬玩家在閱讀模式讀 60 篇，看難度多快跟上、會不會忽上忽下、多久讀完適合的文章。
// 用法：node scripts/sim-reading.mjs
import { createServer } from "vite";
globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const R = await load("engine/reading.ts"), e = await load("engine/adaptiveEngine.ts");
const { initialProgress } = await load("engine/storage.ts"), { rankFromMmr } = await load("engine/rankSystem.ts"), { scoreOfRating } = await load("engine/predictedScore.ts");
let seed = 7;
Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
const PLAYERS = 40, TEXTS = 60, PER_DAY = 3, DAY = 86400000, chance = (skill, item) => .25 + .73 / (1 + Math.exp((e.itemMmr(item) - skill) / 185));
const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
console.log("實力(分) 起點牌位 | 第1/5/10/20/60篇的程度 | 第11篇起：每題答對率 整篇全對 難度改變 | 60篇後程度的標準差 | 建議長度 | 重讀的篇數");
for (const [skill, rank] of [[300, 300], [470, 470], [650, 650], [870, 870], [1100, 1100], [1400, 1400], [1750, 1750], [2050, 2050], [2350, 2350], [1400, 500], [870, 1800], [470, 1300]]) {
  const levels = [], right = [], perfect = [], moves = [], shelves = {}, again = [];
  for (let n = 0; n < PLAYERS; n++) {
    let p = { ...initialProgress(), mmr: rank, rank: rankFromMmr(rank), abilities: e.seedAbilities(rank) }, track = [], reread = 0;
    for (let i = 0; i < TEXTS; i++) {
      const at = Date.UTC(2027, 0, 1, 2) + Math.floor(i / PER_DAY) * DAY + i % PER_DAY * 600_000;
      const shelf = R.suggestedShelf(p), text = R.pickText(p, shelf, undefined, Math.random, at), before = R.readingLevel(p);
      if (p.items[text[0].id]) reread++;
      p = R.openText(p, text, at);
      const answers = text.map(item => {
        const correct = Math.random() < chance(skill, item);
        p = R.scoreReading(p, R.readingQuestion(item), correct, at);
        return { id: item.id, correct, gold: 0 };
      });
      p = R.finishText(p, answers, at);
      track.push(before);
      if (i >= 10) { right.push(...answers.map(a => +a.correct)); perfect.push(+answers.every(a => a.correct)); moves.push(+(R.readingLevel(p) !== before)); shelves[shelf] = (shelves[shelf] ?? 0) + 1; }
    }
    levels.push(track); again.push(reread);
  }
  const last = levels.map(track => track.at(-1)), mid = mean(last), pct = list => `${Math.round(100 * mean(list))}%`;
  console.log(`${scoreOfRating(skill)}`.padStart(4), `起點 ${scoreOfRating(rank)}`.padEnd(8), "|", [0, 4, 9, 19, 59].map(i => Math.round(mean(levels.map(track => track[i])))).join(" → "),
    "|", pct(right), pct(perfect), pct(moves), "|", Math.round(Math.sqrt(mean(last.map(x => (x - mid) ** 2)))), "|", JSON.stringify(shelves), "|", mean(again).toFixed(1));
}
await server.close();
