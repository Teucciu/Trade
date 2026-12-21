const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../ladder.js');

const C = { totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1, topGainPct: 5 };
const CL = Object.assign({}, C, { topGainPct: 2 }); // classique : tous les paliers à +2 %
const sell = e => (e * 1.02) / 0.999 ** 2;
const sell5 = e => (e * 1.05) / 0.999 ** 2;
const tr = (e, top) => ({ id: 'id' + e, entry: e, qty: 1, amountUsdt: e, time: 0, top });

test('réglages par défaut : 5 500 € en 3 parts, −2 % entre paliers, revente +2 % net, tous les paliers (P1 +5 % fait moins bien hors échantillon)', () => {
  assert.deepEqual(L.DEFAULTS, CL);
  assert.ok(Math.abs(L.trancheEur(C) - 1833.333) < 0.01);
});

test('high24 : plus haut des bougies des dernières 24 h (bougie en cours comprise)', () => {
  const cs = Array.from({ length: 200 }, (_, i) => ({ time: i * 900, high: i === 50 ? 999 : 100 + (i === 150 ? 20 : 0), low: 90 }));
  assert.equal(L.high24(cs), 120); // la bougie 50 a plus de 24 h
  assert.equal(L.high24([]), null);
});

test('plan sans position : 3 achats en cascade sous le plus haut 24 h, chacun avec sa revente', () => {
  const p = L.plan(CL, 100, []);
  assert.equal(p.slots.length, 3);
  assert.deepEqual(p.slots.map(s => s.kind), ['buy', 'buy', 'buy']);
  const buys = p.slots.map(s => s.buy);
  [98, 96.04, 94.1192].forEach((v, i) => assert.ok(Math.abs(buys[i] - v) < 1e-9, String(buys[i])));
  p.slots.forEach((s, i) => { assert.equal(s.n, i + 1); assert.ok(Math.abs(s.sell - sell(s.buy)) < 1e-9); assert.ok(Math.abs(s.dropPct - (s.buy / 100 - 1) * 100) < 1e-9); });
});

test('plan avec un palier acheté : il garde sa revente, les suivants partent de son prix', () => {
  const held = [{ id: 'a', entry: 97, qty: 1, amountUsdt: 97, time: 0 }];
  const p = L.plan(CL, 110, held);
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
  assert.deepEqual(L.normalize({ totalEur: '5 500', parts: 9, stepPct: 0, gainPct: 'x', topGainPct: 'y' }), { totalEur: 5500, parts: 5, stepPct: 2, gainPct: 2, feePct: 0.1, topGainPct: 2 });
  assert.equal(L.normalize({ gainPct: 3, topGainPct: 2 }).topGainPct, 3); // jamais sous le gain des autres paliers
  assert.equal(L.normalize({ topGainPct: '7,5' }).topGainPct, 7.5);
  assert.deepEqual(L.normalize(null), CL);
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
  assert.deepEqual(L.entryZone(C, p.slots), { n: 1, top: 98, bottom: 98 * 0.98, start: true });
  assert.equal(L.entryZone(C, L.plan(C, 110, [tr(97, true)], 98).slots).start, false); // palier 2 : cycle en cours
  assert.equal(L.entryZone(C, L.plan(C, 102, [tr(97, true)], 99.5).slots).start, true); // palier haut hors cycle : nouveau cycle
  const full = L.plan(C, 100, [97, 95, 93].map((e, i) => ({ id: String(i), entry: e, qty: 1, amountUsdt: e, time: 0 })));
  assert.equal(L.entryZone(C, full.slots), null);
});

// palier le plus haut : vise plus haut (docs/memoire.md §12) ; au-dessus de son +2 % il ne bloque plus le cycle

test('palier le plus haut : le 1er achat d\'un cycle vise +5 %, les suivants +2 %', () => {
  const p = L.plan(C, 100, [], 99);
  assert.deepEqual(p.slots.map(s => !!s.top), [true, false, false]);
  assert.deepEqual(p.slots.map(s => s.gain), [5, 2, 2]);
  assert.ok(Math.abs(p.slots[0].sell - sell5(98)) < 1e-9);
  assert.ok(Math.abs(p.slots[1].sell - sell(98 * 0.98)) < 1e-9);
});

test('palier le plus haut sous son +2 % : il bloque le cycle comme avant', () => {
  const p = L.plan(C, 110, [tr(97, true)], 98);
  assert.deepEqual(p.slots.map(s => s.kind), ['held', 'buy', 'buy']);
  assert.equal(p.slots[0].runner, false);
  assert.ok(Math.abs(p.slots[0].sell - sell5(97)) < 1e-9);
  assert.ok(Math.abs(p.slots[1].buy - 97 * 0.98) < 1e-9);
  assert.equal(p.slots[1].top, false);
});

test('palier le plus haut au-dessus de son +2 % : hors cycle, un nouveau cycle démarre sous le plus haut 24 h', () => {
  const p = L.plan(C, 102, [tr(97, true)], sell(97) + 0.01);
  const h = p.slots.find(s => s.kind === 'held');
  assert.equal(h.runner, true);
  assert.ok(Math.abs(h.sell - sell5(97)) < 1e-9);
  const buys = p.slots.filter(s => s.kind === 'buy');
  assert.equal(buys.length, 2); // 3 parts au total : le palier hors cycle en garde une
  assert.ok(Math.abs(buys[0].buy - 102 * 0.98) < 1e-9);
  assert.equal(buys[0].top, true); // 1er achat du nouveau cycle : il vise aussi +5 %
  assert.ok(Math.abs(buys[1].buy - 102 * 0.98 * 0.98) < 1e-9);
  assert.deepEqual(p.slots.map(s => s.n), [1, 2, 3]);
  // sans plus haut 24 h : pas de nouveau cycle proposé
  assert.equal(L.plan(C, null, [tr(97, true)], 200).slots.filter(s => s.kind === 'buy').length, 0);
});

test('hors cycle avec un autre palier en main : la suite part du palier qui bloque', () => {
  const p = L.plan(C, 102, [tr(97, true), tr(95, false)], 99.5);
  assert.deepEqual(p.slots.map(s => [s.kind, !!s.runner]), [['held', true], ['held', false], ['buy', false]]);
  assert.ok(Math.abs(p.slots[2].buy - 95 * 0.98) < 1e-9);
  assert.equal(p.slots[2].top, false);
});

test('palier acheté avant ce réglage (sans marque) et objectif haut ≤ +2 % : revente classique, jamais hors cycle', () => {
  const p = L.plan(C, 102, [tr(97)], 200);
  assert.equal(p.slots[0].gain, 2); assert.equal(p.slots[0].runner, false);
  const q = L.plan(CL, 102, [tr(97, true)], 200);
  assert.equal(q.slots[0].runner, false);
  assert.ok(Math.abs(q.slots[0].sell - sell(97)) < 1e-9);
  assert.ok(Math.abs(q.slots[1].buy - 97 * 0.98) < 1e-9);
});

test('buyTranche garde la marque « palier le plus haut »', () => {
  assert.equal(L.buyTranche(C, 'x', 100, 1000, 1700, true).top, true);
  assert.equal(L.buyTranche(C, 'x', 100, 1000, 1700).top, false);
});

test('scoreColor : dégradé du thème quand il est fourni', () => {
  const stops = [[0, '#000000'], [100, '#ffffff']];
  assert.equal(L.scoreColor(0, stops), '#000000');
  assert.equal(L.scoreColor(100, stops), '#ffffff');
  assert.equal(L.scoreColor(50, stops), '#808080');
});

// ---------- backtest des paliers (onglet Strategy) ----------
const H = (o, h, l, c, i) => ({ time: 1.7e9 + i * 3600, open: o, high: h, low: l, close: c });
// 30 h à 100 (plus haut 100), puis chute à 98 (P1), 96,04 (P2), remontée au-dessus des reventes
function series(path) { return path.map(([o, h, l, c], i) => H(o, h, l, c, i)); }
const flat = Array.from({ length: 30 }, () => [100, 100, 99.5, 99.8]);

test('backtest : P1 acheté à −2 % sous le plus haut 24 h, revendu à +2 % (classique)', () => {
  const h1 = series([...flat, [99.8, 99.8, 97.9, 98.2], [98.2, 99, 98, 98.9], [98.9, 100.2, 98.8, 100.1], [100.1, 100.3, 99.9, 100]]);
  const r = L.backtest(h1, CL, { startIndex: 25 });
  assert.equal(r.trades.length, 1);
  const tr = r.trades[0];
  assert.ok(Math.abs(tr.entry - 98) < 1e-9 && Math.abs(tr.exit - sell(98)) < 1e-9, JSON.stringify(tr));
  assert.equal(tr.n, 1);
  assert.ok(Math.abs(tr.pnlEur - (5500 / 3) * 0.02) < 0.01, String(tr.pnlEur)); // +2 % net d'une part
  assert.ok(Math.abs(r.stats.profitEur - tr.pnlEur) < 0.01); // plus rien en main
  assert.equal(r.stats.sells, 1);
  assert.equal(r.equity.length, h1.length - 25);
});

test('backtest : P1 à +5 % hors cycle — au-dessus de +2 %, un nouveau P1 démarre ; P1 vendu à +5 %', () => {
  const up = [[98.2, 100.2, 98.1, 100.15]]; // au-dessus de la revente +2 % de P1 (99,98)
  const h1 = series([...flat, [99.8, 99.8, 97.9, 98.2], ...up, ...Array.from({ length: 3 }, () => [100.15, 100.3, 99.9, 100.2]), [100.2, 100.2, 98.0, 98.3], [98.3, 103.5, 98.2, 103.4]]);
  const r = L.backtest(h1, C, { startIndex: 25 });
  const ent = r.trades.map(x => +x.entry.toFixed(2)).sort((a, b) => a - b);
  assert.ok(r.trades.length >= 2, JSON.stringify(r.trades));
  assert.ok(r.trades.some(x => Math.abs(x.exit - sell5(98)) < 1e-9), 'P1 revendu à +5 %');
  assert.ok(r.trades.some(x => x.entry > 98.1 && x.top), 'nouveau P1 acheté pendant que l\'ancien était hors cycle ' + ent);
});

test('backtest : score minimum — pas de nouveau cycle sous le seuil', () => {
  const h1 = series([...flat, [99.8, 99.8, 97.9, 98.2], [98.2, 100.2, 98.1, 100.1]]);
  const r = L.backtest(h1, CL, { startIndex: 25, scoreMin: 80, score: () => 50 });
  assert.equal(r.trades.length, 0);
  assert.equal(r.stats.skipped, 1);
  const r2 = L.backtest(h1, CL, { startIndex: 25, scoreMin: 80, score: () => 85 });
  assert.equal(r2.trades.length, 1);
});

test('backtest : cascade P1 → P2 → P3, latent compté en fin de période, pire latent et temps à 3 paliers', () => {
  const h1 = series([...flat, [99.8, 99.8, 97.5, 97.6], [97.6, 97.6, 95.5, 95.6], [95.6, 95.6, 93.5, 93.6], [93.6, 93.8, 93, 93.2]]);
  const r = L.backtest(h1, CL, { startIndex: 25 });
  assert.equal(r.trades.length, 0);
  assert.equal(r.stats.openAtEnd.n, 3);
  assert.ok(r.stats.latentEur < 0 && r.stats.worstLatentEur <= r.stats.latentEur);
  assert.ok(r.stats.fullPct > 0);
});

test('liveRef : analyse au prix actuel, le 1er palier se place sur le prix en direct', () => {
  const ref = L.liveRef(C, 43870);
  const p = L.plan(C, ref, [], 43870);
  assert.ok(Math.abs(p.slots[0].buy - 43870) < 1e-6);
  assert.equal(p.slots[0].start, true);
  assert.ok(Math.abs(p.slots[1].buy - 43870 * 0.98) < 1e-6); // les suivants restent à −2 %
  const z = L.entryZone(C, p.slots);
  assert.ok(Math.abs(z.top - 43870) < 1e-6 && Math.abs(z.bottom - 43870 * 0.98) < 1e-6);
  assert.equal(L.liveRef(C, null), null);
  assert.equal(L.liveRef(C, 0), null);
});

test('walk-forward : modèle du semestre en vigueur, rien avant juillet 2024', () => {
  assert.equal(L.modelAt(Date.UTC(2024, 5, 30) / 1000), null);
  assert.equal(L.modelAt(Date.UTC(2024, 6, 1) / 1000).b0, 0.8047);
  assert.equal(L.modelAt(Date.UTC(2025, 9, 1) / 1000).b0, 0.7897);
  assert.equal(L.modelAt(Date.UTC(2030, 0, 1) / 1000).b0, 0.3029);
  // modèles triés, coefficients cohérents avec le modèle final (agitation +, hausse 200 j −, volatilité 30 j +, BTC +)
  for (let i = 0; i < L.MODEL_WF.length; i++) {
    const w = L.MODEL_WF[i].w;
    if (i) assert.ok(L.MODEL_WF[i].from > L.MODEL_WF[i - 1].from);
    assert.ok(w[1] > 0 && w[2] < 0 && w[3] > 0 && w[4] > 0);
  }
  // même formule que le score de l'app, avec un autre modèle
  const f = { vol24: 1, tr200: 0, vold: 3, btc50: 0 };
  assert.ok(Math.abs(L.entryScore(CL, f).prob - L.entryScore(CL, f, L.MODEL).prob) < 1e-12);
  assert.notEqual(L.entryScore(CL, f, L.modelAt(Date.UTC(2025, 0, 15) / 1000)).prob, L.entryScore(CL, f).prob);
});

test('backtest walkForward : avant juillet 2024 pas de note (cycle lancé, compté non noté)', () => {
  const t0 = Date.UTC(2024, 0, 1) / 1000;
  const cs = Array.from({ length: 200 }, (_, i) => { const p = i === 100 ? 97 : 100; return { time: t0 + i * 3600, open: 100, high: 100.5, low: p, close: 100 }; });
  const r = L.backtest(cs, CL, { startIndex: 30, scoreMin: 80, walkForward: true, daily: [], btcDaily: [] });
  assert.ok(r.stats.unscored >= 1);
  assert.ok(r.trades.length + (r.stats.openAtEnd ? 1 : 0) >= 1);
});

test('scoreShown : jamais « 80 % » affiché si le seuil de 80 % n\'est pas atteint', () => {
  assert.equal(L.scoreShown(79.6, 80), 79);
  assert.equal(L.scoreShown(80, 80), 80);
  assert.equal(L.scoreShown(79.6, 0), 80);
  assert.equal(L.scoreShown(64.4, 80), 64);
});
