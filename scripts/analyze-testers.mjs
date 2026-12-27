// Summarise the feedback files testers send back.
//   node scripts/analyze-testers.mjs <folder with matcha-回饋-*.json or .txt>
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";

const folder = process.argv[2];
if (!folder) { console.error("用法：node scripts/analyze-testers.mjs <回饋檔資料夾>"); process.exit(1); }
const server = await createServer({
  configFile: false, server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true }, logLevel: "error",
});
try {
  const { itemMmr, abilityFor } = await server.ssrLoadModule("/src/engine/adaptiveEngine.ts");
  const { mistakeMode } = await server.ssrLoadModule("/src/engine/practice.ts");
  const { initialProgress } = await server.ssrLoadModule("/src/engine/storage.ts");
  const { ITEM_BY_ID } = await server.ssrLoadModule("/src/data/wordBank.ts");
  const { playMetrics, cleanLog } = await server.ssrLoadModule("/src/engine/playLog.ts");
  const blank = initialProgress();
  // One file per tester: keep the latest when someone sends several.
  const latest = new Map();
  for (const file of readdirSync(folder)) {
    let report;
    try { report = JSON.parse(readFileSync(join(folder, file), "utf8")); } catch { continue; }
    if (report?.kind !== "matcha-tester-report") continue;
    if (!(latest.get(report.name)?.at > report.at)) latest.set(report.name, report);
  }
  const reports = [...latest.values()];
  console.log(`共 ${reports.length} 位試玩者\n`);
  console.table(reports.map(r => ({
    暱稱: r.name, 難度感受: r.feel, 對戰: r.matches, 勝率: r.matches ? Math.round(100 * r.wins / r.matches) + "%" : "—",
    最長連續天數: r.longest, 預測分: r.predicted?.join("–") ?? "資料不足", 實際成績: r.realScore ?? "—",
    落在範圍內: r.realScore && r.predicted ? (r.realScore >= r.predicted[0] && r.realScore <= r.predicted[1] ? "是" : "否") : "—",
  })));
  const comments = reports.filter(r => r.note);
  if (comments.length) console.log("\n留言\n" + comments.map(r => `- ${r.name}：${r.note}`).join("\n"));

  // Files from before V2.16 carry no diary, and saves older than the diary
  // cannot tell what happened in their first match: both show "—".
  const told = reports.filter(r => r.log).map(r => ({ name: r.name, ...playMetrics(cleanLog(r.log, r.at), r.at) }));
  const yes = value => value === null ? "—" : value ? "是" : "否";
  console.log(`\n回訪（${told.length} 份回饋檔有每日紀錄；「—」代表還不能判斷）`);
  if (told.length) {
    console.table(told.map(t => ({ 暱稱: t.name, 玩過天數: t.days, 完成定級: yes(t.placed), 一天內再打第二場: yes(t.replayed),
      連輸兩場後離開: yes(t.leftAfterLosses), 第七天後回來: yes(t.weekReturn) })));
    for (const [label, key] of [["定級完成率", "placed"], ["第一場後一天內再玩", "replayed"], ["連輸兩場後離開", "leftAfterLosses"], ["第七天後回來", "weekReturn"]]) {
      const known = told.filter(t => t[key] !== null);
      console.log(`- ${label}：${known.filter(t => t[key]).length} / ${known.length} 人`);
    }
  }

  // Compare how often each question was answered correctly with what the
  // testers' ability predicts. Few answers per question: treat as leads.
  const items = new Map();
  for (const r of reports) for (const [id, [wins, total]] of Object.entries(r.items)) {
    const item = ITEM_BY_ID.get(id);
    if (!item) continue;
    const rating = r.abilities[abilityFor(mistakeMode(item, blank))];
    const expected = .25 + .75 / (1 + 10 ** ((itemMmr(item) - rating) / 400));
    const row = items.get(id) ?? { wins: 0, total: 0, expected: 0, testers: 0 };
    items.set(id, { wins: row.wins + wins, total: row.total + total, expected: row.expected + expected * total, testers: row.testers + 1 });
  }
  const odd = [...items].filter(([, i]) => i.testers >= 2)
    .map(([id, i]) => ({ id, 題目: (ITEM_BY_ID.get(id).term ?? "").slice(0, 28), 作答: i.total, 人數: i.testers,
      答對率: Math.round(100 * i.wins / i.total), 預期: Math.round(100 * i.expected / i.total) }))
    .map(i => ({ ...i, 差距: i.答對率 - i.預期 }))
    .sort((a, b) => Math.abs(b.差距) - Math.abs(a.差距)).slice(0, 20);
  console.log("\n和預期差最多的題目（至少兩人作答；負數代表比標示的難，或題目有問題）");
  console.table(odd);
  const flagged = reports.flatMap(r => r.reports.map(x => ({ 暱稱: r.name, ...x })));
  if (flagged.length) { console.log("\n題目回報"); console.table(flagged); }
} finally {
  await server.close();
}
