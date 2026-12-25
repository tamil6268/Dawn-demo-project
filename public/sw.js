// Keeps the bench usable with no signal. Nothing else is cached.
const NAME = 'firstlight-bench-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data?.keep) e.waitUntil(caches.open(NAME).then(c => Promise.allSettled(e.data.keep.map(u => c.add(u))))); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/_next/static/')) { e.respondWith(caches.match(r).then(hit => hit || fetch(r))); return; }
  if (r.mode === 'navigate' && /^\/(mi\/)?(bench|turnaround\/check)\/./.test(u.pathname))
    e.respondWith((async () => { const c = await caches.open(NAME); try { const res = await fetch(r); if (res.ok) await c.put(u.href, res.clone()); return res; } catch (x) { const hit = await c.match(u.href); if (hit) return hit; throw x; } })());
});
