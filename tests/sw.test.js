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

test('scripts/alerts.js : textes des notifications (zone, trade intéressant)', () => {
  const { message } = require('../scripts/alerts.js');
  const z = message('BTCUSDT', { type: 'zone', score: 82.4, price: 45500, level: 45260.9, distPct: 0.53, inZone: false }, 'fr');
  assert.equal(z.title, 'BTC : très bonne zone d\'achat (82 %)');
  assert.match(z.body, /^Prix 45\s500,00, à \+0,5 % du 1er palier \(achat limite à 45\s260,90\)\. Score 82 %/);
  const s = message('ETHUSDT', { type: 'spot', level: 1400, target: 1450, netPct: 3.37, prob: 61.2 }, 'fr');
  assert.equal(s.title, 'ETH : trade intéressant (Rebond 15m)');
  assert.match(s.body, /Achat conseillé à 1\s400,00, objectif 1\s450,00 \(\+3,4 % net\), chance 61 %/);
  assert.equal(message('BTCUSDT', { type: 'zone', score: 90, price: 1, level: 2, distPct: -50, inZone: true }, 'en').title, 'BTC: great buy zone (90 %)');
});
