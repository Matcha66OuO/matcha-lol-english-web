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
  const { COLLECTIBLES, unlockedCollectibles } = await server.ssrLoadModule("/src/engine/duel.ts");
  const { SCENES } = await server.ssrLoadModule("/src/components/AvatarScenes.tsx");
  const { GOODS, PRICE, priceOf } = await server.ssrLoadModule("/src/engine/shop.ts");
  const { initialProgress } = await server.ssrLoadModule("/src/engine/storage.ts");
  const { packPictures } = await server.ssrLoadModule("/src/services/packPictures.ts");

  const folder = new URL("../src/art/avatar/", import.meta.url);
  const files = readdirSync(folder);
  const first = ["avatar-cat-50", "avatar-cat-100", "avatar-mooncat", "avatar-fox", "avatar-panda", "avatar-shiba", "avatar-owl", "avatar-dragon"];
  for (const id of first) assert.ok(files.includes(`${id}.webp`), id);
  // Every avatar is painted, so the old drawings are only a fallback.
  assert.deepEqual(COLLECTIBLES.filter(c => c.kind === "avatar" && !files.includes(`${c.id}.webp`)).map(c => c.id), []);
  for (const file of files) {
    const id = file.replace(/\.webp$/, "");
    assert.ok(COLLECTIBLES.some(c => c.kind === "avatar" && c.id === id), `${file} is not named after an avatar`);
    assert.ok(renderToStaticMarkup(createElement(AvatarSkin, { id })).includes(`/${file}`), `${id} does not show its picture`);
    assert.ok(statSync(new URL(file, folder)).size < 40_000, `${file} is too heavy for a phone`);
  }

  // A special edition is an avatar of its own: the original keeps its picture and its place.
  const specials = COLLECTIBLES.filter(c => c.special);
  assert.deepEqual(specials.map(c => c.id).sort(), Object.keys(SCENES).sort());
  assert.equal(specials.length, 10);
  for (const { id, name, rarity } of specials) {
    const original = COLLECTIBLES.find(c => c.id === id.replace(/-sp$/, "")), good = GOODS.find(item => item.id === id);
    assert.ok(original && !original.special && name.startsWith(`${original.name}・`) && rarity === original.rarity, `${id} has no original`);
    assert.ok(priceOf(good) > PRICE[rarity], `${id} should cost more than the original`);
    const { place: [x, y, size] } = SCENES[id], html = renderToStaticMarkup(createElement(AvatarSkin, { id }));
    assert.ok(html.includes(`x="${x}" y="${y}" width="${size}" height="${size}"`), `${id} is not placed by its scene`);
    const first = renderToStaticMarkup(createElement(AvatarSkin, { id: original.id }));
    assert.ok(first.includes(`/${original.id}.webp`) && first.includes('x="2" y="4"'), `${original.id} lost its own picture`);
    const owner = { ...initialProgress(), inventory: [id] };
    assert.ok(unlockedCollectibles(owner).some(c => c.id === id) && !unlockedCollectibles(owner).some(c => c.id === original.id && !original.test(owner)), `${id} should not bring the original along`);
  }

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
