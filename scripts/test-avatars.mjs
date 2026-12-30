// V2.45.1: painted avatars are files named after the item, and the shared card packs its own copy.
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { AvatarSkin } = await server.ssrLoadModule("/src/components/AvatarSkin.tsx");
  const { COLLECTIBLES } = await server.ssrLoadModule("/src/engine/duel.ts");
  const { packPictures } = await server.ssrLoadModule("/src/services/packPictures.ts");

  const folder = new URL("../src/art/avatar/", import.meta.url);
  const files = readdirSync(folder);
  const first = ["avatar-cat-50", "avatar-cat-100", "avatar-mooncat", "avatar-fox", "avatar-panda", "avatar-shiba", "avatar-owl", "avatar-dragon"];
  for (const id of first) assert.ok(files.includes(`${id}.webp`), id);
  // Everything is painted but the unicorn, which is being redrawn.
  assert.deepEqual(COLLECTIBLES.filter(c => c.kind === "avatar" && !files.includes(`${c.id}.webp`)).map(c => c.id), ["avatar-aurora"]);
  for (const file of files) {
    const id = file.replace(/\.webp$/, "");
    assert.ok(COLLECTIBLES.some(c => c.kind === "avatar" && c.id === id), `${file} is not named after an avatar`);
    assert.ok(renderToStaticMarkup(createElement(AvatarSkin, { id })).includes(`/${file}`), `${id} does not show its picture`);
    assert.ok(statSync(new URL(file, folder)).size < 40_000, `${file} is too heavy for a phone`);
  }
  assert.doesNotMatch(renderToStaticMarkup(createElement(AvatarSkin, { id: "avatar-aurora" })), /<image/, "an avatar without a picture keeps its drawing");

  // The card is an SVG shown as an image, so a picture left as a link would come out blank.
  const real = { fetch: globalThis.fetch, FileReader: globalThis.FileReader };
  const node = href => ({ href, getAttribute() { return this.href; }, setAttribute(_, v) { this.href = v; } });
  try {
    globalThis.FileReader = class { readAsDataURL(blob) { this.result = `data:${blob.type};base64,AAAA`; this.onload(); } };
    globalThis.fetch = async () => new Response(new Blob(["x"], { type: "image/webp" }));
    const pictures = [node("/a.webp"), node("data:image/png;base64,BBBB")];
    await packPictures({ querySelectorAll: () => pictures });
    assert.deepEqual(pictures.map(p => p.href), ["data:image/webp;base64,AAAA", "data:image/png;base64,BBBB"]);
    globalThis.fetch = async () => new Response("", { status: 404 });
    await assert.rejects(packPictures({ querySelectorAll: () => [node("/a.webp")] }), /404/);
  } finally { Object.assign(globalThis, real); }
} finally { await server.close(); }
console.log("v2.45.1: painted avatars show up, stay light and travel with the shared card");
