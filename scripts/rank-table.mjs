// 產生 docs/RANKS.md：每個牌位對應的多益分數，以及各題型有幾題。
// 用法：node scripts/rank-table.mjs --write（不加 --write 只檢查檔案是不是最新的）
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const RANK_DOC = new URL("../docs/RANKS.md", import.meta.url);
const FORMATS = ["單字", "片語", "短句", "文法", "單字專練", "同義替換", "聽問題選回答", "聽短文", "讀短文"];
const formatOf = item => item.passage ? (item.passage.kind === "listening" ? "聽短文" : "讀短文")
  : item.phrase ? (item.phrase === "phrase" ? "片語" : "短句")
  : item.part2 ? "聽問題選回答" : item.part ? "文法" : item.wordSkill ? "單字專練" : item.paraphrase ? "同義替換" : "單字";

export async function rankTable(load) {
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { itemRank } = await load("engine/adaptiveEngine.ts");
  const { RANKS, GOLD_RANK } = await load("engine/rankSystem.ts");
  const counts = new Map(RANKS.map(rank => [rank, Object.fromEntries(FORMATS.map(format => [format, 0]))]));
  let total = 0;
  for (const item of ITEM_BY_ID.values()) if (!item.archived) { counts.get(itemRank(item))[formatOf(item)] += 1; total += 1; }
  const row = cells => `| ${cells.join(" | ")} |`;
  const sum = record => Object.values(record).reduce((a, b) => a + b, 0);
  const mock = readdirSync(new URL("../src/data/mock/", import.meta.url)).length;
  return `# 牌位、多益分數與題目對照表

這份由 \`node scripts/rank-table.mjs --write\` 產生，不要手改。\`npm run check\` 會檢查它和題庫一致。

**怎麼分的：** 每一題都有難度。一題屬於哪個牌位，看的是「哪個牌位的人大約會答對七成」。
牌位的分數線和 App 裡的預測多益用同一條換算（\`src/engine/rankSystem.ts\`、\`src/engine/predictedScore.ts\`），所以題目、牌位、分數三者對得上。
分數是用模擬推估的，還沒有和真實多益成績對照過。

${row(["牌位", "對應多益", "題數", ...FORMATS])}
${row(["---", "---", ...Array(FORMATS.length + 1).fill("---:")])}
${RANKS.map(rank => row([rank.zh, rank.toeic, `**${sum(counts.get(rank)).toLocaleString("en-US")}**`, ...FORMATS.map(format => counts.get(rank)[format] || "–")])).join("\n")}

合計 ${total.toLocaleString("en-US")} 題。模擬考（${mock} 個題目檔，在 \`src/data/mock/\`）自成一套，不算在內。

- 積分對戰出玩家自己牌位的題目，不會出更高牌位的（V2.31）；某一科比較弱或連錯時，才退到低一點的牌位。
- 例外：新手村教過的字、錯題複習，還有自己選了題型或主題、而那個牌位題目太少的時候。
- 片語和短句只給 400 分以下的人打底，往上改成完整的文法、聽力和閱讀題。
- ${GOLD_RANK.zh}從多益 860 分開始，就是金色證書的門檻；積分對戰也從這裡開始才出文章。
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { createServer } = await import("vite");
  const server = await createServer({ configFile: false, logLevel: "error",
    server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
  const table = await rankTable(name => server.ssrLoadModule(`/src/${name}`));
  await server.close();
  if (process.argv.includes("--write")) writeFileSync(RANK_DOC, table);
  else if (readFileSync(RANK_DOC, "utf8") !== table) { console.error("docs/RANKS.md 過期了，請跑 node scripts/rank-table.mjs --write"); process.exit(1); }
  console.log(table);
}
