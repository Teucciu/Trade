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

const h1 = (n, rangePct) => Array.from({ length: n }, (_, i) => ({ time: i * 3600, open: 100, high: 100 + rangePct / 2, low: 100 - rangePct / 2, close: 100, volume: 1 }));
const days = (n, from, to) => Array.from({ length: n }, (_, i) => { const c = from + (to - from) * i / (n - 1); return { time: i * 86400, open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1 }; });

// bougies jour avec une variation quotidienne alternée de ±amp % (volatilité 30 j contrôlée)
const daysVol = (n, base, amp) => Array.from({ length: n }, (_, i) => { const c = base * (i % 2 ? 1 + amp / 100 : 1); return { time: i * 86400, open: c, high: c * 1.01, low: c * 0.99, close: c, volume: 1 }; });

test('features : agitation 24 h, hausse 200 j et 50 j, écart au plus haut 30 j, volatilité 30 j, BTC sur 50 j', () => {
  const d = days(210, 50, 100);
  const f = L.features(h1(30, 0.8), d, 100);
  assert.ok(Math.abs(f.vol24 - 0.8) < 1e-9, String(f.vol24));
  assert.ok(Math.abs(f.tr200 - (100 / d[d.length - 200].close - 1) * 100) < 1e-9);
  assert.ok(Math.abs(f.tr50 - (100 / d[d.length - 50].close - 1) * 100) < 1e-9);
  assert.ok(f.dd30 < 0);
  // volatilité 30 j : écart-type des 30 dernières variations quotidiennes (log), en %
  const r = []; for (let i = d.length - 30; i < d.length; i++) r.push(Math.log(d[i].close / d[i - 1].close));
  const m = r.reduce((a, x) => a + x, 0) / 30;
  assert.ok(Math.abs(f.vold - Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / 29) * 100) < 1e-9, String(f.vold));
  // BTC sur 50 j : dernière clôture jour de BTC vs 49 jours plus tôt (sans bougies BTC : celles de l'actif)
  assert.ok(Math.abs(f.btc50 - (d[d.length - 1].close / d[d.length - 50].close - 1) * 100) < 1e-9);
  const b = days(210, 200, 100);
  assert.ok(Math.abs(L.features(h1(30, 0.8), d, 100, b).btc50 - (b[b.length - 1].close / b[b.length - 50].close - 1) * 100) < 1e-9);
  assert.ok(L.features(h1(30, 1), daysVol(210, 100, 4), 100).vold > L.features(h1(30, 1), daysVol(210, 100, 1), 100).vold);
  assert.equal(L.features(h1(10, 1), d, 100), null);  // pas 24 h de bougies 1h
  assert.equal(L.features(h1(30, 1), days(100, 50, 100), 100), null);  // pas 200 jours
});

test('entryScore (cycle 3 paliers) : agitation 24 h ↑, volatilité 30 j ↑ (marché endormi = risque de crash), hausse 200 j ↓', () => {
  const s = (o, gain) => L.entryScore(Object.assign({}, C, { gainPct: gain || 2 }), Object.assign({ vol24: 0.8, tr200: 20, vold: 2.7, btc50: 3, tr50: 0, dd30: -5 }, o)).prob;
  assert.ok(s({ vol24: 1.2 }) > s({}) && s({}) > s({ vol24: 0.4 }));
  assert.ok(s({ tr200: -20 }) > s({}) && s({}) > s({ tr200: 80 }));
  assert.ok(s({ vold: 4.2 }) > s({}) && s({}) > s({ vold: 1.7 }));
  assert.ok(s({}, 1.5) > s({}) && s({}) > s({}, 3));
  // poids du modèle final (docs/memoire.md §9) : z = 0,3114 + 0,2899·logit(réflexion) − 0,2143·hausse200/100 + 0,3531·ln(vol30j) + 0,0593·btc50/100
  const f = { vol24: 0.78, tr200: 16.39, vold: 2.69, btc50: 3.32 };
  const up = (1.02 / 0.999 ** 2 - 1) * 100, refl = 2 * (1 - L.normCdf(up / (0.85 * 0.78 * Math.sqrt(168))));
  const z = 0.3114 + 0.2899 * Math.log(refl / (1 - refl)) - 0.2143 * 0.1639 + 0.3531 * Math.log(2.69) + 0.0593 * 0.0332;
  assert.ok(Math.abs(L.entryScore(C, f).prob - 100 / (1 + Math.exp(-z))) < 1e-9);
  const p = L.entryScore(C, f).prob;
  assert.ok(p > 68 && p < 78, String(p)); // cas médian ≈ taux moyen mesuré (73 %)
});

test('scoreBand : tranches mesurées sur 1 751 cycles (4 ans), crash compris', () => {
  assert.deepEqual(L.scoreBand(85), { key: 'great', lo: 80, hi: 100, real: 79, real30: 94, full3: 40, crash: 6, medianDays: 0.9, avg30: 72 });
  assert.equal(L.scoreBand(77).key, 'good');
  assert.equal(L.scoreBand(72).key, 'fair');
  assert.equal(L.scoreBand(60).key, 'bad');
  assert.equal(L.scoreBand(60).crash, 20);
});

test('scoreColor : 0 % rouge, 50 % jaune, 100 % vert (dégradé continu)', () => {
  assert.equal(L.scoreColor(0), '#e5383b');
  assert.equal(L.scoreColor(100), '#2fbf5b');
  const mid = L.scoreColor(50);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(mid.slice(i, i + 2), 16));
  assert.ok(r > 180 && g > 150 && b < 80, mid); // jaune
  const o = L.scoreColor(25); const [ro, go] = [1, 3].map(i => parseInt(o.slice(i, i + 2), 16));
  assert.ok(ro > 200 && go > 80 && go < 160, o); // orange
});

test('entryZone : zone du prochain palier à acheter, de son prix jusqu\'à un écart plus bas', () => {
  const p = L.plan(C, 100, []);
  assert.deepEqual(L.entryZone(C, p.slots), { n: 1, top: 98, bottom: 98 * 0.98 });
  const full = L.plan(C, 100, [97, 95, 93].map((e, i) => ({ id: String(i), entry: e, qty: 1, amountUsdt: e, time: 0 })));
  assert.equal(L.entryZone(C, full.slots), null);
});
