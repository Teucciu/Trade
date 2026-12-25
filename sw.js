/*
 * Service worker : l'app s'ouvre tout de suite, même sans réseau, depuis une version complète gardée sur l'appareil.
 * Une nouvelle version est téléchargée à part, fichier par fichier et vérifiée (empreintes ci-dessous) ; elle remplace l'ancienne d'un bloc,
 * puis app.js recharge la page au bon moment. Les données de marché (OKX) ne passent JAMAIS par ce cache.
 * Après toute modification d'un fichier : node scripts/version.js (les tests le vérifient).
 */
const VERSION = 'v55';
const FILES = {
  'index.html': '7d51249c5833',
  'style.css': 'e0a072b39e65',
  'manifest.webmanifest': '47c996de216c',
  'vendor/archivo.woff2': 'e3a28eade21a',
  'vendor/lightweight-charts.standalone.production.js': 'c7dda807d662',
  'i18n.js': '0ce29c24f27e',
  'okx.js': '6d49f226e69b',
  'past.js': 'e84d5e90436f',
  'ladder.js': 'c55b7d5c94c8',
  'phase.js': '8c49bc251f91',
  'model.js': 'f9ffdb5faa88',
  'evo.js': '9c4b7ea96e7d',
  'forecast-model.js': '9ffce4190a07',
  'direct.js': 'f2e475f45128',
  'forecast.js': 'ca955fc3b841',
  'drawings.js': '3be5fa529ca9',
  'rebound.js': 'bd7b78fb3870',
  'orders.js': '104fc907d60b',
  'desk.js': 'c75274daa959',
  'proof.js': 'aa37caa86dde',
  'patience.js': '15c84bc149bc',
  'allin.js': '37b1ce97ce3b',
  'journal.js': 'da1047b1c23e',
  'sync.js': 'e9b49ebf6557',
  'theme.js': '4644822c527c',
  'migrate.js': '30c9a2337606',
  'app.js': 'b90d8fd548d9',
  'pair.js': '3d30b0d86554',
  'feed.js': 'be9f5f870eb7',
  'chart-view.js': '8106511174b4',
  'forecast-view.js': 'e294760f94e2',
  'draw-view.js': 'd6b7d0762e43',
  'trades-view.js': '62e0ba554d57',
  'home-view.js': 'a8c99e2ecd0a',
  'desk-view.js': '9243045b773c',
  'analysis-view.js': 'e612aa6b602b',
  'strategy-view.js': '197981d4ebb4',
  'patience-view.js': '176f5000a8e5',
  'journal-view.js': '1ddb63ee803a',
  'settings-view.js': 'fa9d5582ffa8',
  'push-view.js': 'cdb842f05b31',
  'sync-view.js': '53af0e5820a5',
  'icons/icon-180.png': 'e1f748966748',
  'icons/icon-192.png': '6acc9ce226ad',
  'icons/icon-512.png': '3aaa48c000df',
};
const CACHE = 'zones-' + VERSION + '-' + Object.values(FILES).join('').replace(/(..).{10}/g, '$1');
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

/** Télécharge un fichier et vérifie son empreinte ; un fichier encore ancien sur le serveur fait échouer l'installation : elle sera refaite plus tard. */
async function take(cache, name) {
  const res = await fetch(new Request(name, { cache: 'reload' }));
  if (!res.ok) throw new Error(name);
  if (hex(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer())).slice(0, 12) !== FILES[name]) throw new Error('ancien : ' + name);
  await cache.put(name, res);
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(FILES).map(f => take(c, f)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // OKX : pas touché
  e.respondWith(caches.open(CACHE).then(async c => {
    const kept = await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    return kept || fetch(e.request);
  }));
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
