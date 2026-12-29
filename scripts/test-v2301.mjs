// V2.30.1: animated frames draw outside the avatar, and the owner saw them
// touch the rank, the score and the title. Wherever such a frame sits next to
// text, the stylesheet has to keep more room than the drawing uses.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const css = readFileSync(new URL("../src/arena.css", import.meta.url), "utf8");
// Measured on screen over all 44 frames: the widest steady drawing reaches
// 33% of the picture's width past its right edge (the hydra's tongue).
const SPILL = .33;
const rule = pattern => {
  const found = css.match(pattern);
  assert.ok(found, `missing rule ${pattern}`);
  return found.slice(1).map(Number);
};

const [gap] = rule(/\.today-rank \{[^}]*gap:(\d+)px/);
const [right] = rule(/\.today-avatar:has\(\.frame-fx\) \{ margin:0 (\d+)px 0 \d+px/);
const [home] = rule(/\.today-avatar \.avatar-frame:has\(\.frame-fx\) \{ width:(\d+)px/);
assert.ok(gap + right >= home * SPILL + 6, "home: the frame reaches the rank name");

const duel = [...css.matchAll(/\.duel-player:has\(\.frame-fx\) \{ --portrait:(\d+)px; padding-left:\d+px; column-gap:(\d+)px!important/g)];
assert.equal(duel.length, 2, "one rule for desktop, one for phones");
for (const [, size, room] of duel) assert.ok(+room >= size * SPILL + 3, `duel ${size}px: the frame reaches the score`);
const [mini] = rule(/\.mini-duel \.duel-player:has\(\.frame-fx\) \{ --portrait:(\d+)px/);
assert.ok(+duel[1][2] >= mini * SPILL + 3, "pinned score bar: the frame reaches the score");
rule(/\.versus \.avatar-frame:has\(\.frame-fx\) \{ width:min\((\d+)vw/);
rule(/\.practice-bar \.avatar-frame:has\(\.frame-fx\) \{ width:(\d+)px/);

// The rules hang on this class, so the frames have to keep carrying it.
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
try {
  const { AvatarSkin, frameSpills } = await server.ssrLoadModule("/src/components/AvatarSkin.tsx");
  const { COLLECTIBLES } = await server.ssrLoadModule("/src/engine/duel.ts");
  const draws = id => renderToStaticMarkup(createElement(AvatarSkin, { id: "avatar-duck", frame: id, size: 84 }));
  const bosses = COLLECTIBLES.filter(item => item.id.startsWith("frame-boss-"));
  assert.equal(bosses.length, 12);
  for (const { id } of bosses) assert.ok(draws(id).includes('class="frame-fx"'), id);
  const frames = COLLECTIBLES.filter(item => item.kind === "frame");
  for (const { id } of frames) assert.equal(frameSpills(id), draws(id).includes("frame-fx"), id);
  assert.ok(!draws("frame-blackgold").includes("frame-fx"), "a plain frame keeps the larger picture");
  console.log("V2.30.1: animated frames keep clear of the text beside them.");
} finally { await server.close(); }
