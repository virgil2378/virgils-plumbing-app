const CACHE_NAME = 'virgil-app-v1';
const CORE_ASSETS = ['/', '/index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => k !== CACHE_NAME ? caches.delete(k) : null));
  })());
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.url.includes('/api/')) {
    event.respondWith((async () => {
      try { return await fetch(req); } 
      catch { 
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req);
        return cached || new Response(JSON.stringify({ offline: true }), { status: 503 });
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);
    const fetched = fetch(req).then(res => {
      try { if (res && res.status === 200 && res.type === 'basic') cache.put(req, res.clone()); } catch {}
      return res;
    }).catch(() => cached);
    return cached || fetched;
  })());
});