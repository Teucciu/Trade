/*
 * Service worker : l'app s'ouvre même sans réseau (interface en cache).
 * Stratégie « réseau d'abord » : chaque mise à jour publiée est prise dès
 * qu'il y a du réseau. Les données de marché (OKX) ne passent JAMAIS par le cache.
 */
const CACHE = 'zones-v49';
const SHELL = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'vendor/lightweight-charts.standalone.production.js',
  'vendor/archivo.woff2',
  'i18n.js', 'okx.js', 'ladder.js', 'phase.js', 'model.js', 'evo.js', 'direct.js', 'drawings.js', 'rebound.js', 'desk.js', 'proof.js', 'patience.js', 'allin.js', 'journal.js', 'sync.js', 'theme.js', 'migrate.js', 'app.js', 'pair.js', 'feed.js', 'chart-view.js', 'draw-view.js', 'trades-view.js', 'home-view.js', 'desk-view.js', 'analysis-view.js', 'strategy-view.js', 'patience-view.js', 'journal-view.js', 'settings-view.js', 'push-view.js', 'sync-view.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // OKX : pas touché
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});

// notifications envoyées par le serveur (GitHub Actions, scripts/alerts.js), même app fermée
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Zones', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'zones', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow((e.notification.data && e.notification.data.url) || './');
  }));
});
