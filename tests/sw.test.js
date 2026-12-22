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
