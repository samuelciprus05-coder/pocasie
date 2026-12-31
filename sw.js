// Internet first, so updates arrive at once. The saved copy serves only without internet.
const C = 'pocasie', F = ['./', 'style.css', 'sky.js', 'warn.js', 'detail.js', 'app.js', 'map.js', 'mapa.json', 'manifest.json', 'ikona2-180.png', 'leaflet/leaflet.js', 'leaflet/leaflet.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, {cache: 'no-cache'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // ?check asks the server for its version, so it must never get a saved copy
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.search.startsWith('?check')) return;
  e.respondWith(caches.open(C).then(c => fetch(u.href, {cache: 'no-cache'}).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(c.put(u.origin + u.pathname, copy)) }
    return r;
  }).catch(async x => await c.match(u.origin + u.pathname) ?? Promise.reject(x))));
});
