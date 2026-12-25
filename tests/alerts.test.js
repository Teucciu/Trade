const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../alerts.js');
const R = require('../rebound.js');

// marché agité : 600 jours, 760 h, amplitude `wild` par heure
function market(wild) {
  const H = 3600, D = 86400, end = 1.7e9 - (1.7e9 % D);
  const daily = Array.from({ length: 600 }, (_, i) => { const p = 100 + 6 * Math.sin(i / 3); return { time: end - (600 - i) * D, open: p, high: p + 3, low: p - 3, close: p, volume: 24 }; });
  const h1 = Array.from({ length: 760 }, (_, i) => ({ time: end - (759 - i) * H, open: 100, high: 100 + wild, low: 100 - wild, close: 100, volume: 1 + (i > 730 ? 3 : 0) }));
  return { h1, daily, price: 100 };
}

test('signal : zone sous le prix, puis atteinte ; sans historique → rien', () => {
  const m = market(2), s = R.now(m.h1, m.daily, 100);
  assert.ok(s.zone, 'une zone existe dans ce marché');
  const level = s.zone.price, at = price => A.signal(Object.assign({}, m, { price }));
  assert.deepEqual([at(level * 1.02).type, at(level * 1.004).type, at(level * 0.99).type], ['zone', 'hit', 'hit']);
  assert.equal(at(level * 1.02).level, level);
  assert.ok(at(level * 0.99).chance >= R.MIN);
  assert.equal(A.signal(Object.assign({}, m, { h1: m.h1.slice(-300) })), null);
});

test('signal en ALL IN : zone à 81 % sur BTC (plus basse), jamais pendant une chute', () => {
  const m = market(2), s = R.now(m.h1, m.daily, 100), one = A.signal(m), all = A.signal(m, true);
  assert.ok(s.sure && !s.fall, 'le marché de test a une zone ALL IN');
  assert.equal(all.level, s.sure.price); assert.ok(all.level < one.level && all.chance >= R.SURE.BTC);
  const low = m.h1.map((k, i) => (i >= 755 ? Object.assign({}, k, { low: 80, close: 81 }) : k)), drop = m.daily.map(k => Object.assign({}, k, { close: 140, high: 143, low: 137, open: 140 }));
  const d = { h1: low, daily: drop, price: 82 };
  assert.ok(R.now(d.h1, d.daily, 82).fall, 'chute en cours'); assert.equal(A.signal(d, true), null);
});

test('shouldSend : nouvelle zone une fois, déplacement après 8 h, prix atteint, zone disparue puis revenue', () => {
  const st = {}, z = level => ({ type: 'zone', level }), h = level => ({ type: 'hit', level }), H = 3600;
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(100), 0), true);
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(101), 20 * H), false); // presque au même prix : rien à refaire
  assert.equal(A.shouldSend(st, 'ETHUSDT', z(100), H), true);
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(97), 21 * H), true);
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(94), 22 * H), false);  // trop tôt
  assert.equal(A.shouldSend(st, 'BTCUSDT', h(94), 22 * H), true);   // prix atteint : tout de suite
  assert.equal(A.shouldSend(st, 'BTCUSDT', h(94), 25 * H), false);
  assert.equal(A.shouldSend(st, 'BTCUSDT', h(91), 25 * H), true);
  assert.equal(A.shouldSend(st, 'BTCUSDT', null, 26 * H), false);
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(91), 27 * H), false);  // revenue trop vite
  assert.equal(A.shouldSend(st, 'BTCUSDT', z(91), 34 * H), true);
});
