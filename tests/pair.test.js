const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../pair.js'), M = require('../okx.js'), R = require('../rebound.js');
const k = (time, close, open = close) => ({ time, open, high: close + 1, low: open - 1, close, volume: 5 });

test('marchés : USDC pour les prix, USDT pour le calcul, un nom complet passe tel quel', () => {
  assert.deepEqual([M.instId('BTCUSDT'), M.model('ETHUSDT'), M.instId('BTC-USDT'), M.instId('BTC-EUR')], ['BTC-USDC', 'ETH-USDT', 'BTC-USDT', 'BTC-EUR']);
});

test('rapport USDC / USDT : médiane des 3 dernières bougies communes, un à-coup ne compte pas', () => {
  const u = [k(1, 100), k(2, 100), k(3, 100), k(4, 100)];
  assert.ok(Math.abs(P.ratio(u, [k(1, 50), k(2, 99.9), k(3, 99.9), k(4, 99.5)]) - 0.999) < 1e-9);
  assert.equal(P.ratio(u, [k(9, 99)]), null);
});

test('la chance ne change pas quand les bougies passent en USDC, seul le prix de la zone suit', () => {
  const mk = (n, step) => Array.from({ length: n }, (_, i) => { const p = 100 + 8 * Math.sin(i / 11) + 3 * Math.sin(i / 3); return { time: 1.79e9 - (1.79e9 % 86400) - (n - i) * step, open: p, high: p * 1.01, low: p * 0.99, close: p * 1.001, volume: 10 + (i % 7) }; });
  const h = mk(800, 3600), d = mk(400, 86400), a = R.now(h, d), b = R.now(P.scale(h, 0.999), P.scale(d, 0.999));
  assert.ok(a && b && Math.abs(a.now - b.now) < 1e-6);
  assert.equal(!!a.zone, !!b.zone);
  if (a.zone) assert.ok(Math.abs(b.zone.price / a.zone.price - 0.999) < 1e-9);
});

test('rejouer : vraies bougies USDC, sinon converties ; zones ramenées à la même heure', () => {
  const r = P.align([k(1, 100), k(2, 200)], [k(2, 199)], 0.99);
  assert.deepEqual([r.h[0].close, r.h[1].close, r.k], [99, 199, [0.99, 0.995]]);
  const lv = Float64Array.of(100, NaN); lv.next = Float64Array.of(100, 200);
  const x = P.levels(lv, r.k);
  assert.ok(x[0] === 99 && Number.isNaN(x[1]) && x.next[1] === 199);
});
