const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../ladder.js');
const c = L.normalize({ totalEur: '5 500' });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('réglages : seul le capital compte, valeurs invalides ignorées', () => {
  assert.deepEqual(L.normalize({ totalEur: 9000, parts: 5, stepPct: 4, gainPct: 9, topGainPct: 5 }), { totalEur: 9000, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1, maxDays: 7 });
  for (const v of [null, undefined, {}, { totalEur: 'x' }, { totalEur: -5 }]) assert.equal(L.normalize(v).totalEur, 5500);
  near(L.trancheEur(c), 5500 / 3);
});

test('prix de vente : +2 % net de frais', () => {
  const tr = L.buyTranche(c, 'a', 60000, 2000, 1);
  near(L.pnl(c, tr, L.sellPrice(c, 60000)).pct, 2);
  near(L.pnl(c, tr, L.sellPrice(c, 60000)).usdt, 40);
});

test('échelle : 3 achats depuis la zone, espacés de 2 %', () => {
  const s = L.plan(c, 100, []);
  assert.deepEqual(s.map(x => [x.n, x.kind, +x.buy.toFixed(4), x.start, x.next]), [[1, 'buy', 100, true, true], [2, 'buy', 98, false, false], [3, 'buy', 96.04, false, false]]);
  assert.deepEqual(L.plan(c, null, []), []);
});

test('échelle : après un achat, la suite part du palier détenu le plus bas (même sans zone)', () => {
  const a = L.buyTranche(c, 'a', 99, 2000, 1), b = L.buyTranche(c, 'b', 95, 2000, 1);
  const s = L.plan(c, null, [a, b]);
  assert.deepEqual(s.map(x => x.kind), ['held', 'held', 'buy']);
  near(s[2].buy, 95 * 0.98);
  assert.ok(s[2].next && !s[2].start);
  assert.equal(L.plan(c, 80, [a, b, L.buyTranche(c, 'd', 93, 2000, 1)]).length, 3);
});

test('7 jours pour revendre, sauf achat hors strategy', () => {
  const a = L.buyTranche(c, 'a', 99, 2000, 1000);
  assert.equal(L.plan(c, null, [a])[0].deadline, 1000 + 7 * 86400);
  assert.equal(L.deadline(c, Object.assign({ free: true }, a)), null);
});

test('achat hors strategy : suivi, sans prendre la place d\'un palier', () => {
  const f = Object.assign(L.buyTranche(c, 'f', 120, 5000, 1), { free: true });
  const s = L.plan(c, 100, [f]);
  assert.deepEqual(s.map(x => [x.kind, x.n]), [['held', 0], ['buy', 1], ['buy', 2], ['buy', 3]]);
  assert.equal(L.plan(c, null, [f]).length, 1);
});
