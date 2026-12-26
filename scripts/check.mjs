// 一次跑完提交前的全部檢查；任何一項失敗就回傳非 0。CI 與所有協作的 AI 都用這一支。
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { availableParallelism } from "node:os";

const node = file => [process.execPath, ["scripts/" + file]];
const tests = readdirSync(new URL(".", import.meta.url)).filter(f => /^test-.+\.mjs$/.test(f)).sort();
const jobs = [
  ["build", ["npm", ["run", "build"]]],
  ["lint", ["npm", ["run", "lint"]]],
  ["audit-bank", node("audit-bank.mjs")],
  ...tests.map(f => [f.replace(".mjs", ""), node(f)]),
];

const run = ([name, [cmd, args]]) => new Promise(done => {
  const start = Date.now();
  let out = "";
  const child = spawn(cmd, args, { shell: process.platform === "win32" && cmd === "npm" });
  child.stdout.on("data", d => { out += d; });
  child.stderr.on("data", d => { out += d; });
  const finish = ok => {
    console.log(`${ok ? "✓" : "✗"} ${name} (${((Date.now() - start) / 1000).toFixed(1)}s)`);
    done({ name, ok, out });
  };
  child.on("error", e => { out += e; finish(false); });
  child.on("close", code => finish(code === 0));
});

const results = [];
const queue = [...jobs];
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
  while (queue.length) results.push(await run(queue.shift()));
}));

const failed = results.filter(r => !r.ok);
for (const r of failed) console.log(`\n===== ${r.name} =====\n${r.out.split("\n").slice(-60).join("\n")}`);
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));
console.log(failed.length ? `\nv${version}：${failed.length} 項沒過：${failed.map(r => r.name).join("、")}` : `\nv${version}：${results.length} 項檢查全部通過`);
process.exit(failed.length ? 1 : 0);
