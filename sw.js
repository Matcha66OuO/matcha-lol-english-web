const prefix = `matcha-english:${self.registration.scope}:`;
const cacheName = `${prefix}34e696ec966f0a5c`;
const assets = ["index.html","assets/index-BZHRft2J.js","assets/CardsView-C9Gz-Jp7.js","assets/PlacementView-Cp9L3gs-.js","assets/ProfileView-BTUO8sH0.js","assets/SkillRadar-CVZEi9u-.js","assets/saved-legacy-items-Ciohmoax.js","assets/toeic-grammar-CgccQx1t.js","assets/toeic-paraphrase-BObFj9_V.js","assets/toeic-part2-LD4BgNKT.js","assets/toeic-vocab-B5n6lJZj.js","assets/hextech-citadel-DB9_xb5F.webp","assets/index-CjOTEbDp.css","manifest.webmanifest","icon.svg","icon-192.png","icon-512.png","icon-maskable.png","apple-touch-icon.png"];
const base = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map((asset) => new Request(new URL(asset, base), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(base)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(new URL('index.html', base))) ?? Response.error();
    }));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(request)) ?? fetch(request);
  })());
});
