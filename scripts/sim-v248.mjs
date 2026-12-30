// 魔王對決的勝率模擬：用 App 真正的對決規則和題目，算每個牌位打每一隻魔王的勝率、題數和秒數。
// 模擬玩家的答對率照題目分數和自己的分數差距算，不是真人數據。
// 用法：node scripts/sim-v248.mjs [每格打幾場，預設 50，約一分鐘]
import { createServer } from "vite";
const server = await createServer({ configFile: false, logLevel: "error", server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const { initialProgress } = await load("engine/storage.ts");
const f = await load("engine/kingFight.ts");
const { ALL_KINGS } = await load("engine/kingList.ts");
const { RANKS } = await load("engine/rankSystem.ts");
const N = Number(process.argv[2]) || 50, p = initialProgress();
const ratings = new Map(ALL_KINGS.flatMap(({ id }) => Object.values(f.poolOf(id)).flat().map(({ item, rating }) => [item.id, rating])));
const knows = (skill, rating) => .25 + .73 / (1 + Math.exp((rating - skill) / 185));
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

// `chance` gives the odds of answering one question right.
function run(king, chance, runs = N) {
  const sum = { win: 0, asked: 0, time: 0 };
  for (let i = 0; i < runs; i++) {
    const odds = chance();
    let fight = f.newFight(p, king.id, `sim${i % 40}`);
    while (!fight.over) {
      const right = Math.random() < odds(fight.q), { fight: next, blow } = f.strike(p, fight, right ? fight.q.answer : undefined);
      sum.time += fight.q.limit * (right ? .45 : .7) + (right ? 700 : 1700) + (blow.burst ? 800 : 0);
      fight = next;
    }
    sum.win += fight.over === "win"; sum.asked += fight.asked;
  }
  return { win: sum.win / runs, asked: sum.asked / runs, time: sum.time / runs / 1000 };
}
const flat = rate => () => () => rate;
const player = skill => () => { const today = skill + normal() * 100; return q => knows(today, ratings.get(q.id)); };
const pct = value => `${Math.round(value * 100)}%`.padStart(4);

console.log(`每格 ${N} 場的勝率。前三欄：每題都亂猜、答對一半、會七成（其他用猜的）。`);
console.log(`魔王｜亂猜 一半 七成｜${RANKS.map(rank => rank.zh).join(" ")}｜程度剛好的人：題數、秒數`);
const weekly = RANKS.map(() => 0);
for (const king of ALL_KINGS) {
  const row = RANKS.map((rank, i) => run(king, player((rank.mmr + (RANKS[i + 1]?.mmr ?? 2700)) / 2)));
  if (king.id !== "ink") row.forEach(({ win }, i) => { weekly[i] += win; });
  const own = row.find(({ win }) => win > .5) ?? row.at(-1);
  console.log(`${king.name}｜${[.25, .5, .775].map(rate => pct(run(king, flat(rate)).win)).join(" ")}｜${row.map(({ win }) => pct(win)).join(" ")}｜${own.asked.toFixed(0)} 題 ${own.time.toFixed(0)} 秒`);
}
console.log(`12 隻都打，一週平均贏幾隻：${RANKS.map((rank, i) => `${rank.zh} ${weekly[i].toFixed(1)}`).join("、")}`);
await server.close();
