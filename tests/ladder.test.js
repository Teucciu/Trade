const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../ladder.js');

const C = { totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1 };
const sell = e => (e * 1.02) / 0.999 ** 2;

test('réglages par défaut : 5 500 € en 3 parts, −2 % entre paliers, revente +2 % net', () => {
  assert.deepEqual(L.DEFAULTS, C);
  assert.ok(Math.abs(L.trancheEur(C) - 1833.333) < 0.01);
});

test('high24 : plus haut des bougies des dernières 24 h (bougie en cours comprise)', () => {
  const cs = Array.from({ length: 200 }, (_, i) => ({ time: i * 900, high: i === 50 ? 999 : 100 + (i === 150 ? 20 : 0), low: 90 }));
  assert.equal(L.high24(cs), 120); // la bougie 50 a plus de 24 h
  assert.equal(L.high24([]), null);
});

test('plan sans position : 3 achats en cascade sous le plus haut 24 h, chacun avec sa revente', () => {
  const p = L.plan(C, 100, []);
  assert.equal(p.slots.length, 3);
  assert.deepEqual(p.slots.map(s => s.kind), ['buy', 'buy', 'buy']);
  const buys = p.slots.map(s => s.buy);
  [98, 96.04, 94.1192].forEach((v, i) => assert.ok(Math.abs(buys[i] - v) < 1e-9, String(buys[i])));
  p.slots.forEach((s, i) => { assert.equal(s.n, i + 1); assert.ok(Math.abs(s.sell - sell(s.buy)) < 1e-9); assert.ok(Math.abs(s.dropPct - (s.buy / 100 - 1) * 100) < 1e-9); });
});

test('plan avec un palier acheté : il garde sa revente, les suivants partent de son prix', () => {
  const held = [{ id: 'a', entry: 97, qty: 1, amountUsdt: 97, time: 0 }];
  const p = L.plan(C, 110, held);
  assert.deepEqual(p.slots.map(s => s.kind), ['held', 'buy', 'buy']);
  assert.equal(p.slots[0].tranche, held[0]);
  assert.ok(Math.abs(p.slots[0].sell - sell(97)) < 1e-9);
  assert.ok(Math.abs(p.slots[1].buy - 97 * 0.98) < 1e-9);
  assert.ok(Math.abs(p.slots[2].buy - 97 * 0.98 * 0.98) < 1e-9);
});

test('plan complet : tous les paliers achetés, aucun achat proposé, tri du plus haut au plus bas', () => {
  const held = [95, 99, 97].map((e, i) => ({ id: String(i), entry: e, qty: 1, amountUsdt: e, time: 0 }));
  const p = L.plan(C, 100, held);
  assert.deepEqual(p.slots.map(s => s.entry), [99, 97, 95]);
  assert.ok(p.slots.every(s => s.kind === 'held'));
  assert.equal(L.plan(C, null, []).slots.length, 0); // pas encore de prix de référence
});

test('buyTranche : quantité nette de frais ; pnl : gain net si on vendait maintenant', () => {
  const tr = L.buyTranche(C, 'x', 100, 1000, 1700);
  assert.equal(tr.entry, 100); assert.equal(tr.amountUsdt, 1000); assert.equal(tr.time, 1700);
  assert.ok(Math.abs(tr.qty - 9.99) < 1e-9);
  const r = L.pnl(C, tr, sell(100));
  assert.ok(Math.abs(r.pct - 2) < 1e-9, String(r.pct));
  assert.ok(Math.abs(r.usdt - 20) < 1e-9, String(r.usdt));
});

test('normalize : bornes et valeurs invalides ramenées aux défauts', () => {
  assert.deepEqual(L.normalize({ totalEur: '5 500', parts: 9, stepPct: 0, gainPct: 'x' }), { totalEur: 5500, parts: 5, stepPct: 2, gainPct: 2, feePct: 0.1 });
  assert.deepEqual(L.normalize(null), C);
  assert.equal(L.normalize({ parts: 1 }).parts, 2);
});
