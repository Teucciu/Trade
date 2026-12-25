const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

// service worker chargé dans un faux `self` : on capte ses écouteurs et ses notifications
function loadSw() {
  const on = {}, shown = [], opened = [];
  let focused = 0;
  const self = {
    location: { origin: 'https://x' },
    addEventListener: (t, f) => { on[t] = f; },
    registration: { showNotification: (title, opts) => { shown.push({ title, opts }); return Promise.resolve(); } },
    clients: { matchAll: async () => (focused < 0 ? [] : [{ focus: () => { focused++; } }]), openWindow: async u => { opened.push(u); }, claim: () => {} },
    skipWaiting: () => {},
  };
  vm.runInNewContext(fs.readFileSync(__dirname + '/../sw.js', 'utf8'), { self, caches: {}, fetch: () => {}, URL, Promise, console });
  return { on, shown, opened, setNoWindow: () => { focused = -1; }, focusedCount: () => focused };
}
const ev = data => { let p; return { data, waitUntil: x => { p = x; }, done: () => p }; };

test('push : la notification du serveur est affichée (titre, texte, étiquette, lien)', async () => {
  const sw = loadSw();
  const e = ev({ json: () => ({ title: 'BTC : très bonne zone d\'achat (82 %)', body: 'Prix …', tag: 'BTCUSDT-zone', url: 'https://teucciu.github.io/Trade/' }) });
  sw.on.push(e); await e.done();
  assert.equal(sw.shown.length, 1);
  assert.equal(sw.shown[0].title, 'BTC : très bonne zone d\'achat (82 %)');
  assert.equal(sw.shown[0].opts.tag, 'BTCUSDT-zone');
  assert.equal(sw.shown[0].opts.data.url, 'https://teucciu.github.io/Trade/');
});

test('push : contenu illisible → notification « Zones » avec le texte brut', async () => {
  const sw = loadSw();
  const e = ev({ json: () => { throw new Error('x'); }, text: () => 'bonjour' });
  sw.on.push(e); await e.done();
  assert.equal(sw.shown[0].title, 'Zones');
  assert.equal(sw.shown[0].opts.body, 'bonjour');
});

test('toucher la notification ouvre l\'app (ou la remet au premier plan)', async () => {
  const sw = loadSw();
  let closed = false;
  const e = { notification: { close: () => { closed = true; }, data: { url: 'https://teucciu.github.io/Trade/' } }, waitUntil: p => { e.p = p; } };
  sw.on.notificationclick(e); await e.p;
  assert.ok(closed); assert.equal(sw.focusedCount(), 1);
  const sw2 = loadSw(); sw2.setNoWindow();
  const e2 = { notification: { close() {}, data: { url: 'https://teucciu.github.io/Trade/' } }, waitUntil: p => { e2.p = p; } };
  sw2.on.notificationclick(e2); await e2.p;
  assert.deepEqual(sw2.opened, ['https://teucciu.github.io/Trade/']);
});

test('scripts/alerts.js : textes des notifications', () => {
  const { message } = require('../scripts/alerts.js');
  const z = message('BTCUSDT', { type: 'zone', chance: 80.4, price: 45000, level: 40500, dist: (45000 / 40500 - 1) * 100 }, 'fr');
  assert.match(z.title, /^BTC : zone de rebond à 40\s500,00$/);
  assert.match(z.body, /^10 % sous le prix\. .*80 % de chance.*vendez à 41\s392,/);
  const h = message('ETHUSDT', { type: 'hit', chance: 86, price: 1390, level: 1400, dist: -0.7 }, 'en');
  assert.equal(h.title, 'ETH is in the bounce zone');
  assert.match(h.body, /86% chance.*up to 1,400\.00, sell at 1,420\./); // vente calculée sur le prix payé (1390)
});

// ---------- mise à jour : tout ou rien ----------
const crypto = require('crypto');
function installer(tamper) {
  const on = {}, store = new Map(), log = { skip: 0, claim: 0, net: 0 };
  const cacheOf = name => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name); return { put: async (k, v) => { m.set(k, v); }, match: async k => m.get(typeof k === 'string' ? k : new URL(k.url).pathname.slice(1)) }; };
  const caches = { open: async n => cacheOf(n), keys: async () => [...store.keys()], delete: async n => store.delete(n) };
  const self = { location: { origin: 'https://x' }, addEventListener: (t, f) => { on[t] = f; }, clients: { claim: async () => { log.claim++; } }, skipWaiting: async () => { log.skip++; } };
  const fetch = async r => {
    log.net++;
    const body = tamper === r.url ? Buffer.from('ancien') : fs.readFileSync(__dirname + '/../' + r.url);
    const res = { ok: true, name: r.url, clone: () => res, arrayBuffer: async () => body };
    return res;
  };
  class Request { constructor(url, o) { this.url = url; assert.equal(o.cache, 'reload', 'jamais une copie du navigateur'); } }
  vm.runInNewContext(fs.readFileSync(__dirname + '/../sw.js', 'utf8'), { self, caches, fetch, Request, URL, Promise, Uint8Array, crypto: crypto.webcrypto, console });
  return { on, store, log, run: async t => { let p; on[t]({ waitUntil: x => { p = x; } }); await p; } };
}

test('installation : tous les fichiers vérifiés, puis les anciennes versions disparaissent', async () => {
  const s = installer(); s.store.set('zones-v49', new Map());
  await s.run('install'); assert.equal(s.log.skip, 1);
  await s.run('activate'); assert.equal(s.log.claim, 1);
  assert.equal(s.store.size, 1); const [name, files] = [...s.store][0];
  assert.match(name, /^zones-v\d+-/); assert.ok(files.has('index.html') && files.has('home-view.js') && files.size > 35);
  let got = null; const ask = (url, mode) => { got = null; s.on.fetch({ request: { method: 'GET', url, mode }, respondWith: p => { got = p; } }); return got; };
  const net = s.log.net;
  assert.equal((await ask('https://x/index.html?a=1', 'navigate')).name, 'index.html');
  assert.equal((await ask('https://x/style.css', 'no-cors')).name, 'style.css');
  assert.equal(s.log.net, net, 'ouverture sans réseau');
  assert.equal(ask('https://eea.okx.com/api', 'cors'), null, 'OKX : jamais intercepté');
});

test('installation : un seul fichier encore ancien sur le serveur, et rien ne change', async () => {
  const s = installer('home-view.js');
  await assert.rejects(s.run('install'), /ancien/);
  assert.equal(s.log.skip, 0);
});
