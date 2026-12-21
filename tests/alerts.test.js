const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../alerts.js');

// marché agité (le score monte avec l'agitation), prix bas sur 200 jours
function market(lastPrice, wild) {
  const t0 = 1.7e9;
  const daily = Array.from({ length: 215 }, (_, i) => { const p = 150 - i * 0.2 + (i % 2 ? 4 : -4); return { time: t0 - (215 - i) * 86400, open: p, high: p + 3, low: p - 3, close: p }; });
  const h1 = Array.from({ length: 30 }, (_, i) => ({ time: t0 + i * 3600, open: 100, high: 100 + (i === 10 ? 2 : 0) + wild, low: 100 - wild, close: 100 }));
  h1[h1.length - 1].close = lastPrice;
  return { h1, daily, price: lastPrice };
}

test('zoneSignal : très bon score et prix près du 1er achat → alerte ; prix loin ou score faible → rien', () => {
  const c = { gainPct: 2, stepPct: 2 };
  const near = A.zoneSignal(market(100.5, 3), c);      // plus haut 24 h 105 → P1 à 102,9 ; prix en dessous : dans la zone
  assert.ok(near && near.type === 'zone' && near.inZone && near.score >= 80, JSON.stringify(near));
  assert.ok(Math.abs(near.level - 105 * 0.98) < 1e-9);
  assert.equal(A.zoneSignal(market(110, 3), c), null);  // prix à +6,9 % du P1 : pas encore
  assert.equal(A.zoneSignal(market(100.5, 0.05), c), null); // marché endormi : score bas
  assert.equal(A.zoneSignal(market(100.5, 3), c, 99.9), null); // seuil de la strategy plus haut que le score
});

test('shouldSend : une fois, puis pas avant le délai, sauf si le prix d\'achat a bougé', () => {
  const st = {}, sig = { type: 'zone', level: 100 };
  assert.equal(A.shouldSend(st, 'BTCUSDT', sig, 1000), true);
  assert.equal(A.shouldSend(st, 'BTCUSDT', sig, 1000 + 3600), false);
  assert.equal(A.shouldSend(st, 'ETHUSDT', sig, 1000 + 3600), true); // autre actif
  assert.equal(A.shouldSend(st, 'BTCUSDT', { type: 'zone', level: 97 }, 1000 + 3600), true); // −3 % : nouvelle zone
  assert.equal(A.shouldSend(st, 'BTCUSDT', { type: 'zone', level: 97 }, 1000 + 3600 + A.COOL.zone + 1), true); // délai passé
});

test('zoneSignal : confirmations exigées (phase.js) ; historique insuffisant → pas d\'alerte', () => {
  const c = { gainPct: 2, stepPct: 2 }, m = market(100.5, 3);
  assert.ok(A.zoneSignal(m, c, 80, 0));
  assert.equal(A.zoneSignal(m, c, 80, 2), null); // 30 bougies 1h : pas assez pour juger
  // marché en baisse mais ample : on compte les confirmations, puis le seuil exact décide
  const T = 1700006400, D = 86400, n = 420;
  const daily = Array.from({ length: n }, (_, i) => { const p = i < 390 ? 160 + Math.sin(i) : 160 - (i - 389) * 2 + (i % 2 ? 4 : -4); return { time: T + i * D, open: p, high: p + 3, low: p - 3, close: p, volume: 1 }; });
  const h1 = Array.from({ length: 201 }, (_, i) => ({ time: T + n * D - 200 * 3600 + i * 3600, open: 100, high: 103, low: 97, close: 101, volume: 1 }));
  h1[200].close = 100.5;
  const d = { h1, daily, price: 100.5 }, ph = require('../phase.js').now(h1, daily);
  assert.ok(ph.points >= 1 && ph.points < 4, JSON.stringify(ph.ok));
  const s = A.zoneSignal(d, c, 80, ph.points);
  assert.ok(s && s.conf === ph.points, JSON.stringify(s));
  assert.equal(A.zoneSignal(d, c, 80, ph.points + 1), null);
});
