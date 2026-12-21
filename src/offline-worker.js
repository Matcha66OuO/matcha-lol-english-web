const prefix = `matcha-english:${self.registration.scope}:`;
const cacheName = `${prefix}__CACHE_VERSION__`;
const assets = "__PRECACHE_FILES__";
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
