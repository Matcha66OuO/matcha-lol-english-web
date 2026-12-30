// V2.41: 232 more short passages for 騎士貓 and up, and speaker labels that
// follow a closing quote ("... contribution." Woman: ...) are no longer read aloud.
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}.ts`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { chunks } = await load("engine/speech");
  const { ITEM_BY_ID } = await load("data/wordBank");
  const { itemRank } = await load("engine/adaptiveEngine");
  const items = [...ITEM_BY_ID.values()];

  await check("the device voice never reads a speaker label aloud", () => {
    const said = chunks('Man: They called it "spirited." Woman: Is that good? Man: No.');
    assert.deepEqual(said.map(part => part.pitch), [.92, 1.08, .92]);
    let heard = 0;
    for (const item of items) if (item.passage?.kind === "listening") {
      heard++;
      for (const part of chunks(item.passage.passage)) assert.doesNotMatch(part.text, /\b(Woman|Man|Speaker|Announcement):/, item.id);
    }
    assert.ok(heard > 400, `only ${heard} listening passages checked`);
  });

  await check("every rank from 騎士貓 up has enough short passages", () => {
    const count = {};
    for (const item of items) if (item.passage && !item.passage.groupId) {
      const key = `${itemRank(item).id} ${item.passage.kind}`;
      count[key] = (count[key] ?? 0) + 1;
    }
    if (process.env.SHOW) console.log(count);
    for (const rank of ["platinum", "emerald", "diamond", "master", "grandmaster", "challenger"])
      for (const kind of ["listening", "reading"]) assert.ok(count[`${rank} ${kind}`] >= 20, `${rank} ${kind}: ${count[`${rank} ${kind}`]}`);
  });
} finally { await server.close(); }
if (failures.length) { console.error(`V2.41: ${failures.length} failed`); process.exit(1); }
console.log("V2.41 checks passed");
