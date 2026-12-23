const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../ladder.js');
const c = L.normalize({ totalEur: '5 500' });
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('réglages : seul le capital compte, valeurs invalides ignorées', () => {
  assert.deepEqual(L.normalize({ totalEur: 9000, parts: 5, stepPct: 4, gainPct: 9, topGainPct: 5 }), { totalEur: 9000, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1 });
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

test('palier suivant : dans la zone du moment, au moins 2 % sous le plus bas ; sans zone, on attend', () => {
  const a = L.buyTranche(c, 'a', 100, 2000, 1), next = z => L.plan(c, z, [a]).find(x => x.next);
  near(next(99.5).buy, 98); assert.ok(!next(99.5).wait);  // zone trop proche : 2 % sous le palier détenu
  near(next(95).buy, 95); near(next(95).sell, L.sellPrice(c, 95)); // zone plus basse : on attend la zone
  assert.ok(next(null).wait); near(next(null).buy, 98);
  assert.equal(L.nextBuy(c, [a], null), null); assert.equal(L.nextBuy(c, [], NaN), null); near(L.nextBuy(c, [], 90), 90);
});

test('échelle : après un achat, la suite part du palier détenu le plus bas (même sans zone)', () => {
  const a = L.buyTranche(c, 'a', 99, 2000, 1), b = L.buyTranche(c, 'b', 95, 2000, 1);
  const s = L.plan(c, null, [a, b]);
  assert.deepEqual(s.map(x => x.kind), ['held', 'held', 'buy']);
  near(s[2].buy, 95 * 0.98);
  assert.ok(s[2].next && !s[2].start);
  assert.equal(L.plan(c, 80, [a, b, L.buyTranche(c, 'd', 93, 2000, 1)]).length, 3);
});

test('jamais de vente à perte : même un vieux palier garde son prix de vente à +2 % net', () => {
  const a = L.buyTranche(c, 'a', 99, 2000, 1000), s = L.plan(c, null, [a])[0];
  near(s.sell, L.sellPrice(c, 99)); assert.ok(!('deadline' in s));
});

test('achat hors strategy : suivi, sans prendre la place d\'un palier', () => {
  const f = Object.assign(L.buyTranche(c, 'f', 120, 5000, 1), { free: true });
  const s = L.plan(c, 100, [f]);
  assert.deepEqual(s.map(x => [x.kind, x.n]), [['held', 0], ['buy', 1], ['buy', 2], ['buy', 3]]);
  assert.equal(L.plan(c, null, [f]).length, 1);
});

test('widget iPhone : toutes les positions, en USDT, heures en millisecondes', () => {
  const tr = L.buyTranche(c, 'a', 60000.5, 5512, 1000);
  assert.deepEqual(L.widget({ BTCUSDT: [tr], ETHUSDT: [{ entry: 1310.123, amountUsdt: 2000 }] }, 0), { at: '1970-01-01T00:00:00Z', positions: [{ coin: 'BTC', entry: 60000.5, amount: 5512, time: 1e6 }, { coin: 'ETH', entry: 1310.12, amount: 2000, time: null }] });
  assert.deepEqual(L.widget({}, 0).positions, []);
});

test('tout le capital en un achat : il occupe les 3 parts, plus rien à acheter', () => {
  const c = L.normalize({ totalEur: 5500 });
  assert.deepEqual([1833, 3700, 5000, 9000, 10].map(e => L.partsOf(c, e)), [1, 2, 3, 3, 1]);
  const all = Object.assign(L.buyTranche(c, 'a', 100, 5350, 1), { parts: 3 }), two = Object.assign({}, all, { parts: 2 });
  assert.deepEqual(L.plan(c, 95, [all]).map(s => s.kind), ['held']);
  const p = L.plan(c, 95, [two]);
  assert.deepEqual([p.length, p[1].buy, p[1].next], [2, 95, true]);
  assert.equal(L.used([two, Object.assign({}, all, { free: true }), { entry: 1 }]), 3);
});

test('ALL IN : un seul achat avec tout le capital, puis plus rien tant qu\'il n\'est pas vendu', () => {
  const c = L.normalize({ totalEur: 5500, allIn: true });
  assert.deepEqual([L.buyEur(c), Math.round(L.buyEur(L.normalize({ totalEur: 5500 }))), L.partsOf(c, 900)], [5500, 1833, 3]);
  const p = L.plan(c, 95, []);
  assert.deepEqual([p.length, p[0].buy, p[0].next, p[0].start], [1, 95, true, true]);
  assert.deepEqual(L.plan(c, 80, [L.buyTranche(c, 'a', 100, 1800, 1)]).map(s => s.kind), ['held']);
  assert.equal('allIn' in L.normalize({ totalEur: 1 }), false);
});
