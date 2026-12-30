// 週王和終極魔王的勝率模擬：不同答對率、作答快慢，打一場的勝率、題數和秒數。不是真人數據。
import { createServer } from "vite";
const server = await createServer({ configFile: false, logLevel: "error", server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const { initialProgress } = await load("engine/storage.ts");
const { newFight, strike } = await load("engine/kingFight.ts");
const { ALL_KINGS } = await load("engine/kingList.ts");
const { rankName, rankView } = await load("engine/rankSystem.ts");
const N = 120;
console.log("每格：勝率 / 平均題數 / 平均秒數（含動畫）。答對率是一般題；打自己牌位那隻。");
for (const modes of [0, 3]) for (const [right, pace] of [[.6, .62], [.7, .55], [.8, .5], [.9, .42]]) {
  const row = ALL_KINGS.map(king => {
    const p = { ...initialProgress(), rank: { step: king.rank < 7 ? king.rank * 4 + 1 : 28, lp: 50, zeroLosses: 0, promo: null } };
    let wins = 0, asked = 0, time = 0;
    for (let i = 0; i < N; i++) {
      let fight = newFight(p, king.id, modes);
      while (!fight.over) {
        const { limit } = fight.q, ms = Math.max(700, limit * Math.min(1, pace + (Math.random() - .5) * .6));
        const ok = Math.random() < right - (fight.q.charge ? .05 : 0);
        const step = strike(p, fight, ok ? fight.q.answer : "x", ms);
        time += ms + (ok ? 650 : 1700);
        fight = step.fight;
      }
      wins += fight.over === "win"; asked += fight.asked;
    }
    return `${king.name} ${Math.round(100 * wins / N)}%/${(asked / N).toFixed(0)}/${Math.round(time / N / 1000)}s`;
  });
  console.log(`玩過 ${modes} 種模式，答對率 ${right}：${row.join("  ")}`);
}
console.log(rankName(rankView({ step: 28, lp: 0 })));
await server.close();
