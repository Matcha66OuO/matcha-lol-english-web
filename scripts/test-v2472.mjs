// V2.47.2: Matcha sleeps at night, wakes when petted, and the old café is put away.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
try {
  const { bedtime } = await load("engine/cat.ts");
  const { initialProgress, parseProgress } = await load("engine/storage.ts");
  const g = await load("engine/growth.ts");
  const { localDay } = await load("engine/activity.ts");
  const { JourneyActions } = await load("components/journeyActions.ts");
  const { MatchaPage } = await load("components/Matcha.tsx");
  const { PaintedCat } = await load("components/PaintedCat.tsx");
  const clock = (hour, minute = 0) => new Date(2027, 0, 11, hour, minute).getTime();
  const noop = () => {};
  const player = (wear = {}, extra = {}) => ({ ...initialProgress(clock(10)), onboarded: true, growth: { ...g.newGrowth(g.xpFor(30)), claimed: 30, kept: 30, wear, ...extra } });
  const page = (p, at) => renderToStaticMarkup(createElement(JourneyActions.Provider, { value: { cards: [], openGift: noop, openMatcha: noop, claimLevels: noop, dress: noop } }, createElement(MatchaPage, { p, at })));

  for (const [hour, minute, asleep] of [[22, 59, false], [23, 0, true], [0, 0, true], [6, 59, true], [7, 0, false], [13, 0, false]]) {
    assert.equal(bedtime(clock(hour, minute)), asleep, `${hour}:${minute}`);
    for (const practised of [false, true]) {
      const html = page(player({}, practised ? { day: localDay(clock(hour, minute)), today: 20 } : {}), clock(hour, minute));
      assert.equal(/data-pose="sleep"/.test(html), asleep, `${hour}:${minute}, practised: ${practised}`);
    }
  }

  // The café is still the old drawing: its owner sees the tea house and keeps the choice.
  const cafe = parseProgress(JSON.stringify(player({ scene: "scene-cafe" })), false);
  assert.equal(cafe.growth.wear.scene, "scene-cafe", "the save is untouched");
  assert.match(page(cafe, clock(10)), /class="cat-stage"[^>]*><span class="cat-room "><img src="[^"]*room-tea\.webp/);
  assert.match(page(player({ scene: "scene-attic" }), clock(10)), /room-star\.webp/, "a painted room stays on");

  // A jump begins and ends on the ground, in every outfit.
  for (const outfit of [undefined, "outfit-pink-dress", "outfit-silver-armor"]) {
    const html = renderToStaticMarkup(createElement(PaintedCat, { pose: "jump", name: "x", wear: { outfit } }));
    assert.match(html, /data-hop="true"/);
    assert.match(html, /painted-ground"><span class="cat-pose[^>]*><img[^>]*stand\.webp/, `${outfit} stands before and after`);
    assert.match(html, /<span class="cat-pose painted-air"[^>]*><img[^>]*jump\.webp/);
  }
} finally { await server.close(); }
console.log("v2.47.2: Matcha keeps the night, lands her jumps and has moved out of the old café");
