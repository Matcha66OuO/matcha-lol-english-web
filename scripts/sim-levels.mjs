// 模擬玩家先定級，之後每天打兩場對戰、練 10 題、讀 2 篇，看各科程度的顏色判得準不準、多久換一次。
// 用法：node scripts/sim-levels.mjs [人數 24] [天數 20] [每天進步幾分 0]
import { createServer } from "vite";
globalThis.matchMedia ??= () => ({ matches: true });
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}.ts`);
const { initialProgress } = await load("engine/storage"), e = await load("engine/adaptiveEngine"), { draw } = await load("engine/practice");
const R = await load("engine/reading"), { ITEM_BY_ID } = await load("data/wordBank"), { LEVELS } = await load("engine/skillLevel"), V = await load("engine/skillView");
let clock = 1, seed = 1;
Date.now = () => clock;
Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(6.283 * Math.random());
const [PLAYERS, DAYS, GROW] = [24, 20, 0].map((value, i) => Number(process.argv[i + 2] ?? value));
const SKILLS = ["vocab", "grammar", "listening", "reading"], bandOf = rating => Math.max(0, LEVELS.findLastIndex(({ mmr }) => rating >= mmr));
const groups = {}, changes = {};
let ups = 0;
for (let n = 0; n < PLAYERS; n++) {
  seed = 1000 + n * 7919;
  clock = new Date(2027, 0, 4, 19).getTime();
  // Everyone has skills of their own around a common level.
  const base = 250 + 1900 * n / Math.max(1, PLAYERS - 1);
  const real = Object.fromEntries([...SKILLS, "paraphrase"].map(key => [key, Math.max(120, Math.min(2600, base + gauss() * 220))]));
  const knows = q => Math.random() < .25 + .73 / (1 + Math.exp((e.itemMmr(ITEM_BY_ID.get(q.id)) - real[e.abilityFor(q.mode)]) / 185));
  let p = e.openPlacement({ ...initialProgress(clock), onboarded: true }, undefined, clock), last;
  while (p.active) {
    const q = p.active.question, right = knows(q);
    p = e.advancePlacement(e.scorePlacement(p, q.options.findIndex(option => (option === q.answer) === right), clock += 9000), clock);
  }
  for (let day = 0; day < DAYS; day++) {
    clock = new Date(2027, 0, 4 + day, 19).getTime();
    for (const key in real) real[key] += GROW;
    const before = p;
    for (let match = 0; match < 2; match++) {
      p = e.enqueue({ ...p, round: null, matchRun: { answers: [], firstWinBonus: 0 } });
      for (let i = 0; i < 7; i++) {
        if (i) p = e.enqueue(p);
        const { question: q } = p.round, right = knows(q);
        p = { ...p, matchRun: { ...p.matchRun, ...(p.matchRun.lesson && { lessonDone: true }) } };
        p = e.scoreRanked(e.startRankedClock(p, clock), q.options.findIndex(option => (option === q.answer) === right), clock += 11000);
      }
      p = e.settleDuel(p);
    }
    let previous;
    for (let i = 0; i < 10; i++) {
      const q = draw(0, [], false, p.mmr, previous, undefined, p, 0);
      p = e.scorePractice(p, q, knows(q), clock += 11000, 0);
      previous = q.id;
    }
    for (let i = 0; i < 2; i++) {
      const text = R.pickText(p, R.suggestedShelf(p), undefined, Math.random, clock), done = [];
      p = R.openText(p, text, clock);
      for (const item of text) {
        const q = R.readingQuestion(item), correct = knows(q);
        p = R.scoreReading(p, q, correct, clock += 30000);
        done.push({ id: item.id, correct, gold: 0 });
      }
      p = R.finishText(p, done, clock);
    }
    ups += V.raised(before, p).length;
    const now = Object.fromEntries(SKILLS.map(key => [key, V.skillView(p, key, clock)]));
    for (const key of SKILLS) {
      if (now[key].needed) continue;
      const kind = key === "reading" ? "閱讀" : "單字、文法、聽力", answers = key === "reading" ? R.textsMet(p) : p.levels[key].answers;
      const size = key === "reading" ? (answers < 5 ? "3-4 篇" : answers < 20 ? "5-19 篇" : "20 篇以上") : answers < 20 ? "15-19 題" : answers < 60 ? "20-59 題" : "60 題以上";
      const group = groups[`${kind} ${size}`] ??= { n: 0, right: 0, near: 0 }, off = Math.abs(now[key].band - bandOf(real[key]));
      group.n++; group.right += off === 0; group.near += off <= 1;
      if (last && !last[key].needed) { const change = changes[kind] ??= { n: 0, moved: 0 }; change.n++; change.moved += last[key].band !== now[key].band; }
    }
    last = now;
  }
}
const percent = (part, whole) => `${Math.round(100 * part / whole)}%`;
for (const [name, { n, right, near }] of Object.entries(groups)) console.log(name, "顏色判對", percent(right, n), "差一級以內", percent(near, n), `（${n} 筆）`);
for (const [name, { n, moved }] of Object.entries(changes)) console.log(name, "平均", Math.round(n / Math.max(1, moved)), "天換一次顏色");
console.log("每人恭喜升級", (ups / PLAYERS).toFixed(1), "次");
await server.close();
