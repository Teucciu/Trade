const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../rebound.js');
const L = require('../ladder.js');

// heures réelles (Binance) ; variables et chances calculées par le script de recherche en Python (docs/recherche/scripts/saison/w14.py)
const [BTC, ETH] = require('./fixtures/rebond.json').map(k => Object.assign(k, { x: Float64Array.from(k.x), m: R.modelAt(k.time) }));

test('chance de rebond : mêmes valeurs que la recherche', () => {
  const GR = require('../model.js').gr;
  for (const k of [BTC, ETH]) GR.forEach((d, i) => assert.ok(Math.abs(R.chance(k, k.open * (1 - d / 100)) - R.deep(k.p[i], d)) < 0.02, `${k.s} ${d} %`)); // k.p : avant la correction des zones profondes
  assert.ok(Math.abs(R.chance(BTC, BTC.open * 0.965) - (R.deep(BTC.p[6], GR[6]) + R.deep(BTC.p[7], GR[7])) / 2) < 0.02); // entre deux profondeurs : ligne droite
  assert.equal(R.chance(BTC, BTC.open * 1.05), R.chance(BTC, BTC.open));       // au-dessus de l'ouverture : comme à l'ouverture
  assert.equal(R.chance(BTC, BTC.open * 0.5), R.chance(BTC, BTC.open * 0.9));
});

test('zones profondes : rien jusqu\'à 3 %, un peu plus de chance ensuite, sans dépasser 100', () => {
  for (const d of [0, 1, 3]) assert.equal(R.deep(76, d), 76);
  assert.ok(Math.abs(R.deep(76, 5) - 80.1) < 0.1);
  assert.ok(R.deep(76, 10) > R.deep(76, 5) && R.deep(99, 10) < 100);
  assert.deepEqual([R.deep(0, 5), R.deep(100, 5)], [0, 100]);
});

// heures réelles de 2026 ; z : corrections calculées par la recherche en Python (docs/recherche/scripts/evolution/evoexp.py)
test('formules évoluées : mêmes corrections que la recherche, rien avant 2022, comme à 4 % plus bas', () => {
  for (const k of require('./fixtures/evo.json')) {
    const f = Object.assign(k, { x: Float64Array.from(k.x), m: R.modelAt(k.time), open: 100 });
    for (const [d, z] of k.z) assert.ok(Math.abs(R.evolved(f, d) - z) < 0.002, `${k.s} ${k.time} ${d} % : ${R.evolved(f, d)} / ${z}`);
    assert.equal(R.evolved(f, 9), R.evolved(f, 4));
    assert.equal(R.evolved(Object.assign({}, f, { time: 1640995199 }), 2), 0); // avant la première version
    assert.equal(R.evolved(Object.assign({}, f, { w: null }), 2), 0);          // note ancienne, sans mesures de fenêtre
    const raw = R.deep ? R.at(f.x, f.m, 2) : 0, z = R.evolved(f, 2), c = R.chance(f, 98);
    assert.ok((c - raw) * z >= 0 && Math.abs(c - raw) < 8, `${raw} → ${c}`);   // même sens que la correction, et petite
  }
});

test('mesures de fenêtre : mêmes valeurs qu\'un calcul direct', () => {
  const { h, d } = market(); let f = null;
  R.each(h, d, null, (i, x) => { f = x; }, h.length - 1);
  const n = h.length - 1, o = h[n].open, W = [3, 6, 12, 24, 48, 72, 120, 168, 336, 720], close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${m} : ${a} / ${b}`);
  W.forEach((w, q) => {
    const k = h.slice(n - w, n), v = k.reduce((a, x) => a + x.volume, 0);
    close(f.w.l[q], o / Math.min(...k.map(x => x.low)), 'bas ' + w);
    close(f.w.l[10 + q], o / Math.max(...k.map(x => x.high)), 'haut ' + w);
    close(f.w.l[20 + q], (o * v) / k.reduce((a, x) => a + ((x.high + x.low + x.close) / 3) * x.volume, 0), 'prix moyen ' + w);
    close(f.w.v[20 + q], k.reduce((a, x, i) => a + (x.close > h[n - w + i - 1].close ? x.volume : 0), 0) / v, 'volume en hausse ' + w);
  });
  assert.equal(f.w.v.length, 84);
});

test('live : la bougie en cours compte, au prix en direct ; les bougies d\'avant ne changent pas', () => {
  const { h } = market(), k = h[h.length - 1], up = k.open * 1.03, v = R.live(h, up);
  assert.equal(v.length, h.length + 1);
  assert.deepEqual(v.slice(0, h.length - 1), h.slice(0, -1));
  assert.deepEqual([v[h.length - 1].close, v[h.length - 1].high, v[h.length].open, v[h.length].time], [up, Math.max(k.high, up), up, k.time + 3600]);
  assert.equal(R.live(h)[h.length].open, k.close);
  assert.equal(h[h.length - 1], k); // rien de modifié sur place
});

test('zone : le prix le plus haut au seuil demandé ; creux du 16 décembre à 42 699', () => {
  assert.equal(R.zone(BTC, 76).drop, 0);
  assert.deepEqual([R.MIN, R.zone(BTC).drop], [80, 3.25]); // au seuil de l'app, 3,25 % plus bas
  const z = R.zone(BTC, 82);
  assert.ok(z.chance >= 82 && z.drop > 0 && R.chance(BTC, BTC.open * (1 - (z.drop - R.STEP) / 100)) < 82);
  assert.equal(R.zone(BTC, 99), null);
});

test('effect : 0 sans changement, et somme cohérente avec la chance', () => {
  assert.equal(R.effect(BTC, [], BTC.open), 0);
  assert.ok(Math.abs(R.effect(BTC, ['vol24', 'vold', 'rng7', 'rng20'], BTC.open)) > 0.5);
});

test('box : les 6 dernières heures, prix en direct compris', () => {
  const h = Array.from({ length: 10 }, (_, i) => ({ time: i * 3600, open: 100, high: 101 + i, low: 99 - i, close: 100 }));
  assert.deepEqual(R.box(h, 120), { from: 4 * 3600, to: 9 * 3600, high: 120, low: 90 });
});

test('agitation prévue : plus elle est forte, plus la chance monte ; le week-end à venir la baisse', () => {
  const M = require('../model.js'), q = M.fs.indexOf('fv'), at = v => { const x = Float64Array.from(BTC.x); x[q] = v; return R.at(x, BTC.m, 2); };
  assert.ok(at(BTC.x[q] + 0.4) > at(BTC.x[q] - 0.4) + 5);
  for (const m of R.MODELS) for (const h of m.h) { // s : 168 heures depuis lundi 0 h UTC, moyenne des 72 h qui suivent
    assert.deepEqual([h.s.length, h.k.length], [168, 9]);
    assert.ok(h.s[4 * 24 + 12] < h.s[0], 'achat le vendredi midi : trois jours plus calmes que le lundi');
  }
});

test('modelAt : seulement ce qui était connu à cette date', () => {
  assert.equal(R.modelAt(1719792000), R.MODELS.find(m => m.from === 1719792000));
  assert.equal(R.modelAt(1719791999), R.MODELS.find(m => m.from === 1704067200));
  assert.equal(R.modelAt(2e9), R.MODELS[R.MODELS.length - 1]);
});

// marché fabriqué : 900 heures, 400 jours, avec des chutes régulières
const T0 = 1790000000 - (1790000000 % 86400);
function market(n = 1000) {
  let x = 100, s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const h = [];
  for (let i = 0; i < n; i++) {
    const o = x, c = o * (1 + (rnd() - 0.5) * 0.02 - (i % 200 > 190 ? 0.01 : -0.0005));
    h.push({ time: T0 + i * 3600, open: o, high: Math.max(o, c) * (1 + rnd() * 0.006), low: Math.min(o, c) * (1 - rnd() * 0.006), close: c, volume: 50 + rnd() * 100 });
    x = c;
  }
  const d = [];
  let y = 100;
  for (let i = 0; i < 400; i++) { const o = y, c = o * (1 + (rnd() - 0.5) * 0.05); d.push({ time: T0 - (400 - i) * 86400, open: o, high: Math.max(o, c) * 1.01, low: Math.min(o, c) * 0.99, close: c, volume: 1 }); y = c; }
  for (let i = 0; i + 24 <= n; i += 24) { const k = h.slice(i, i + 24); d.push({ time: T0 + i * 3600, open: k[0].open, high: Math.max(...k.map(q => q.high)), low: Math.min(...k.map(q => q.low)), close: k[23].close, volume: 1 }); }
  return { h, d };
}

test('levels : aucune information future (la suite du marché ne change pas les zones passées)', () => {
  const { h, d } = market(), a = R.levels(h, d, null, 60);
  const cut = 850, t = h[cut].time;
  const h2 = h.map((k, i) => (i > cut ? Object.assign({}, k, { high: k.high * 3, low: k.low / 3, close: k.close * 2, volume: 9999 }) : k));
  const d2 = d.map(k => (k.time + 86400 > t ? Object.assign({}, k, { close: 1, high: 9999 }) : k));
  const b = R.levels(h2, d2, null, 60), xa = [], xb = [];
  R.each(h, d, null, (i, f) => xa.push(f && f.x)); R.each(h2, d2, null, (i, f) => xb.push(f && f.x));
  assert.deepEqual(xa.slice(0, cut + 1), xb.slice(0, cut + 1)); // les 56 variables aussi
  let seen = 0;
  for (let i = 0; i <= cut; i++) { assert.ok(Object.is(a[i], b[i]), 'bougie ' + i); if (a[i] > 0) seen++; }
  assert.ok(seen > 20);
  assert.ok(a.slice(0, R.WARM).every(Number.isNaN));
});

test('now : même zone que levels pour la dernière heure, sans tenir compte de la bougie en cours', () => {
  const { h, d } = market();
  for (const n of [800, 890, 977]) {
    const s = h.slice(0, n), dd = d.filter(k => k.time + 86400 <= s[n - 1].time), a = R.levels(s, dd, null)[n - 1], x = R.now(s, dd, s[n - 1].open, null);
    if (x.zone) assert.ok(Math.abs(x.zone.price - a) < 1e-9); else assert.ok(Number.isNaN(a));
    const nx = R.levels(s, dd, null).next[n - 1]; // zone des paliers 2 et 3 : jamais plus basse que celle du 1er
    if (x.next) assert.ok(Math.abs(x.next.price - nx) < 1e-9 && x.next.chance >= R.NEXT && !(x.zone && x.zone.price > x.next.price)); else assert.ok(Number.isNaN(nx) && !x.zone);
    const s2 = s.slice(); s2[n - 1] = Object.assign({}, s[n - 1], { high: 1e6, low: 1, volume: 1e9 });
    assert.deepEqual(R.now(s2, dd, s[n - 1].open).profile, x.profile);
    assert.equal(x.profile.length, 41);
  }
  assert.equal(R.now(h.slice(0, 700), d, 100), null);
});

test('autre crypto : le Bitcoin compte, et seulement son passé', () => {
  const { h, d } = market(), up = h.map((k, i) => (i > 850 ? Object.assign({}, k, { close: k.close * 3 }) : k)), alt = h.map((k, i) => Object.assign({}, k, { close: k.close * (1 + i / 5000) }));
  const a = [], b = [], c = [];
  R.each(h, d, { h1: h, daily: d }, (i, f) => a.push(f && f.x)); R.each(h, d, { h1: up, daily: d }, (i, f) => b.push(f && f.x)); R.each(h, d, { h1: alt, daily: d }, (i, f) => c.push(f && f.x));
  assert.deepEqual(a.slice(0, 852), b.slice(0, 852)); // bougie 851 : dernière bougie terminée = 850
  assert.notDeepEqual(a[853], b[853]);
  assert.notDeepEqual(a[800], c[800]);
});

test('verdict : acheter, ordre plus bas, attendre', () => {
  const s = { zone: { price: 95, chance: 81 }, now: 85 };
  assert.deepEqual(R.verdict(s, 100), { kind: 'order', price: 95, chance: 81, dist: (100 / 95 - 1) * 100, near: false });
  assert.equal(R.verdict(s, 95.5).near, true);
  assert.equal(R.verdict(s, 94).kind, 'buy');
  assert.equal(R.verdict({ zone: null, now: 60 }, 100).kind, 'wait');
  assert.equal(R.verdict(null, 100), null);
});

test('backtest : 3 paliers, chacun revendu à +2 % net, pas de vente dans la bougie de l\'achat', () => {
  const c = L.normalize({ totalEur: 3000 }), bar = (i, o, hi, lo, cl) => ({ time: i * 3600, open: o, high: hi, low: lo, close: cl, volume: 1 });
  const h = Array.from({ length: 24 }, (_, i) => bar(i, 100, 100, 100, 100));
  h.push(bar(24, 100, 103, 95.9, 97), bar(25, 97, 98.3, 97, 98), bar(26, 98, 103, 98, 102), bar(27, 102, 102, 102, 102));
  const lv = new Float64Array(28).fill(98), r = R.backtest(h, lv, c, { startIndex: 24 });
  // bougie 24 : 98, 96,04 achetés (94,12 pas atteint) ; le haut à 103 de la même bougie ne vend rien
  assert.deepEqual(r.trades.map(t => +t.entry.toFixed(2)), [96.04, 98]);
  assert.deepEqual(r.trades.map(t => t.bars), [1, 2]);
  for (const t of r.trades) assert.ok(Math.abs(t.pnlEur - 20) < 1e-6);
  assert.equal(r.held.length, 0);
  assert.equal(r.stats.cycles, 1);
  // comparaison avec une sortie forcée : vente au prix du marché, 168 bougies après l'achat, à l'ouverture
  const flat = Array.from({ length: 24 + 180 }, (_, i) => bar(i, i < 24 ? 100 : 97, i < 24 ? 100 : 98, 97, 97));
  const late = R.backtest(flat, new Float64Array(204).fill(98), c, { startIndex: 24, endIndex: 24 + 169, maxHours: 168 });
  assert.equal(late.trades.length, 1);
  assert.deepEqual([late.trades[0].bars, late.trades[0].exit, late.trades[0].outcome], [168, 97, 'time']);
  assert.ok(Math.abs(late.trades[0].pnlEur - 1000 * (0.999 ** 2 - 1)) < 1e-9); // achetée à l'ouverture (97), revendue 97 : seulement les frais
  assert.equal(R.backtest(flat, new Float64Array(204).fill(98), c, { startIndex: 24 }).trades.length, 0); // la règle de l'app : jamais à perte
  // sans zone : rien
  assert.equal(R.backtest(h, new Float64Array(28).fill(NaN), c, { startIndex: 24 }).stats.cycles, 0);
  assert.ok(R.backtest(h, new Float64Array(28).fill(NaN), c, { startIndex: 24, always: true }).stats.cycles >= 1);
});

test('paliers suivants : seulement dans une zone, sauf avec fixed', () => {
  const c = L.normalize({});
  const h = Array.from({ length: 30 }, (_, i) => { const p = i < 26 ? 100 : 90; return { time: i * 3600, open: p, high: p, low: p, close: p, volume: 1 }; });
  const lv = new Float64Array(30).fill(NaN); lv[25] = 100; lv[29] = 88; // 1er achat à 100, puis chute sans zone, puis zone à 88
  const n = o => R.backtest(h, lv, c, Object.assign({ startIndex: 24 }, o)).held.length;
  assert.equal(n({}), 1); assert.equal(n({ fixed: true }), 2);
  h[29].low = 88; const x = R.backtest(h, lv, c, { startIndex: 24 }).held; assert.deepEqual(x.map(y => y.entry), [100, 88]);
  assert.deepEqual(R.account([{ sym: 'A', h1: h, lv }], c, 24 * 3600).held.map(y => y.entry), [100, 88]);
  const both = lv.slice(); both[29] = NaN; both.next = new Float64Array(30).fill(NaN); both.next[29] = 89; // zone à 75 % seulement : assez pour un palier suivant
  assert.deepEqual(R.backtest(h, both, c, { startIndex: 24 }).held.map(y => y.entry), [100, 89]);
});

test('account : une crypto = backtest ; deux cryptos = un seul capital, 3 paliers au total', () => {
  const c = L.normalize({ totalEur: 3000 }), bar = (i, o, hi, lo, cl) => ({ time: i * 3600, open: o, high: hi, low: lo, close: cl, volume: 1 });
  const bare = a => a.map(x => { const y = Object.assign({}, x); delete y.sym; return y; });
  const h = Array.from({ length: 24 }, (_, i) => bar(i, 100, 100, 100, 100));
  h.push(bar(24, 100, 103, 95.9, 97), bar(25, 97, 98.3, 97, 98), bar(26, 98, 103, 98, 102), bar(27, 102, 102, 102, 102));
  const lv = new Float64Array(28).fill(98), a = R.backtest(h, lv, c, { startIndex: 24 }), b = R.account([{ sym: 'A', h1: h, lv }], c, 24 * 3600);
  assert.deepEqual(bare(b.trades), a.trades);
  assert.equal(b.stats.by[0].holdPct, a.stats.holdPct);
  const m = market(), z = m.h.map((q, i) => (i ? m.h[i - 1].close * 0.993 : NaN)), x = R.backtest(m.h, z, c, { startIndex: 760 }), y = R.account([{ sym: 'A', h1: m.h, lv: z }], c, m.h[760].time);
  assert.ok(x.trades.length > 3);
  assert.deepEqual(bare(y.trades), x.trades);
  assert.deepEqual(y.equity.map(q => q.value.toFixed(6)), x.equity.map(q => q.value.toFixed(6)));
  for (const k of ['profitEur', 'worstLatentEur', 'fullPct', 'medianHours']) assert.ok(Math.abs(y.stats[k] - x.stats[k]) < 1e-6, k);
  assert.ok(Math.abs(y.stats.by[0].profitEur - x.stats.profitEur) < 1e-6);
  // les deux arrivent en zone en même temps : A prend 2 paliers, il n'en reste qu'un pour B
  const two = R.account([{ sym: 'A', h1: h.slice(0, 25), lv }, { sym: 'B', h1: h.slice(0, 25), lv }], c, 24 * 3600);
  assert.deepEqual(two.held.map(q => q.sym), ['A', 'A', 'B']);
  assert.equal(two.stats.fullPct, 100);
  assert.equal(R.account([{ sym: 'A', h1: [], lv: [] }], c, 0).stats, null);
});

test('ALL IN : pas d\'achat pendant une chute (plus bas de 120 h âgé de moins de 30 h, sous la moyenne 200 jours)', () => {
  const T = 1767225600, bar = (i, p) => ({ time: T + i * 3600, open: p, high: p + 1, low: p, close: p, volume: 1 });
  const h = Array.from({ length: 200 }, (_, i) => bar(i, i < 140 ? 100 + ((i * 7) % 5) : 95)); h[150] = Object.assign(bar(150, 95), { low: 90 });
  const daily = c => Array.from({ length: 220 }, (_, i) => ({ time: T - (220 - i) * 86400, open: 100, high: 101, low: 99, close: i < 219 ? 100 : c, volume: 1 }));
  const f = R.falling(h, daily(80)), up = R.falling(h, daily(120));
  assert.deepEqual(f(151), { low: 90, time: h[150].time, until: h[181].time });
  assert.ok(f(180)); assert.equal(f(181), null);     // 30 h complètes sans nouveau plus bas
  assert.equal(f(100), null);                         // moins de 120 h de recul
  assert.equal(up(151), null);                        // marché de fond haussier
  assert.ok(R.falling(h, daily(120).slice(-150))(151)); // moyenne 200 jours inconnue : prudence
  const later = h.map((k, i) => (i >= 160 ? Object.assign({}, k, { low: 1 }) : k)); // aucune information future
  for (let i = 120; i <= 160; i++) assert.deepEqual(R.falling(later, daily(80))(i), f(i), 'heure ' + i);
});

test('rule : 3 paliers = levels ; ALL IN = zone à SURE %, vide pendant une chute ; now donne la même chose', () => {
  const { h, d } = market(), all = L.normalize({ allIn: true }), dn = d.map((k, i) => Object.assign({}, k, { close: k.close * (i < d.length - 60 ? 3 : 1) })); // sous la moyenne 200 jours
  const a = R.levels(h, dn, null), b = R.rule(h, dn, null, L.normalize({}));
  assert.deepEqual([...b], [...a]); assert.deepEqual([...b.next], [...a.next]);
  const sure = R.levels(h, dn, null, R.SURE.BTC), r = R.rule(h, dn, null, all), knife = R.falling(h, dn);
  let on = 0, off = 0;
  r.forEach((x, i) => { if (knife(i)) { assert.ok(Number.isNaN(x)); if (i >= R.WARM) off++; } else { assert.ok(Object.is(x, sure[i])); if (i >= R.WARM) on++; } });
  assert.ok(on && off, on + ' / ' + off); assert.equal(r.next, undefined);
  for (const n of [800, 890, 977]) { const s = h.slice(0, n), dd = dn.filter(k => k.time + 86400 <= s[n - 1].time), x = R.now(s, dd, s[n - 1].open, null); assert.deepEqual(x.fall, knife(n - 1)); if (x.sure) assert.ok(Math.abs(x.sure.price - sure[n - 1]) < 1e-9); else assert.ok(Number.isNaN(sure[n - 1])); }
  const b0 = { h1: h, daily: dn }, eth = R.levels(h, dn, b0, R.SURE.ETH); // ETH (btc donné) : sa propre chance exigée
  R.rule(h, dn, b0, all).forEach((x, i) => assert.ok(knife(i) ? Number.isNaN(x) : Object.is(x, eth[i])));
  { const x = R.now(h, dn, null, b0), z = eth[h.length - 1]; if (x.sure) assert.ok(Math.abs(x.sure.price - z) < 1e-9); else assert.ok(Number.isNaN(z)); }
  assert.equal(R.need(all, 'BTCUSDT'), 81); assert.equal(R.need(all, 'ETHUSDT'), 83); assert.equal(R.need(all), 83); assert.equal(R.need(L.normalize({}), 'BTCUSDT'), R.MIN);
});

test('verdict ALL IN : sa propre zone, et aucun ordre pendant une chute', () => {
  const s = { zone: { price: 95, chance: 81 }, sure: { price: 92, chance: 84 }, fall: null, now: 82 }, fall = { low: 90, time: 1, until: 2 };
  assert.equal(R.verdict(s, 94).kind, 'buy');
  assert.deepEqual([R.verdict(s, 94, true).kind, R.verdict(s, 94, true).price], ['order', 92]);
  assert.equal(R.verdict(s, 91, true).kind, 'buy');
  assert.deepEqual(R.verdict(Object.assign({}, s, { fall }), 91, true), Object.assign({ kind: 'fall' }, fall));
  assert.equal(R.verdict(Object.assign({}, s, { fall }), 94).kind, 'buy'); // 3 paliers : règle inchangée
  assert.equal(R.verdict(Object.assign({}, s, { sure: null }), 94, true).kind, 'wait');
});

test('account ALL IN : tout le capital, une position pour les deux cryptos, ordre sur la zone la plus proche', () => {
  const c = L.normalize({ totalEur: 3000, allIn: true }), bar = (i, o, hi, lo, cl) => ({ time: i * 3600, open: o, high: hi, low: lo, close: cl, volume: 1 });
  const h = Array.from({ length: 24 }, (_, i) => bar(i, 100, 100, 100, 100)); h.push(bar(24, 100, 100, 90, 95), bar(25, 95, 95, 90, 94), bar(26, 94, 103, 94, 102), bar(27, 102, 102, 102, 102));
  const lv = p => new Float64Array(28).fill(p), r = R.account([{ sym: 'A', h1: h, lv: lv(92) }, { sym: 'B', h1: h, lv: lv(96) }], c, 24 * 3600);
  assert.deepEqual(r.trades.map(x => [x.sym, x.entry, x.bars]), [['B', 96, 2]]);  // la plus proche, un seul achat
  assert.ok(Math.abs(r.trades[0].pnlEur - 60) < 1e-6);                            // +2 % net sur tout le capital
  assert.equal(r.held.length, 0);
  assert.equal(R.account([{ sym: 'A', h1: h, lv: lv(NaN) }, { sym: 'B', h1: h, lv: lv(NaN) }], c, 24 * 3600).trades.length, 0);
});

test('stuck : le risque de rester bloqué baisse quand la chance monte', () => {
  let p = 100;
  for (let c = 0; c <= 100; c++) { const x = R.stuck(c); assert.ok(x <= p && x >= 3 && x <= 15); p = x; }
  assert.equal(R.stuck(72), 8);
});

test('each : seulement quelques heures demandées, mêmes notes que le calcul complet', () => {
  const { h, d } = market(), all = new Map(), some = [], want = new Set([760, 801, 802, 950]);
  R.each(h, d, null, (i, f) => all.set(i, f));
  R.each(h, d, null, (i, f) => { if (f) some.push([i, f]); }, i => want.has(i));
  assert.deepEqual(some.map(x => x[0]), [...want]);
  for (const [i, f] of some) assert.deepEqual(f, all.get(i));
});

test('rule par morceaux : même résultat que d\'un seul bloc', () => {
  const { h, d } = market(), cut = 850;
  for (const c of [L.normalize({}), L.normalize({ allIn: true })]) {
    const all = R.rule(h, d, null, c), a = R.rule(h, d, null, c, i => i < cut), b = R.rule(h, d, null, c, i => i >= cut);
    all.forEach((v, i) => assert.ok(Object.is(v, i < cut ? a[i] : b[i])));
    if (all.next) all.next.forEach((v, i) => assert.ok(Object.is(v, i < cut ? a.next[i] : b.next[i])));
  }
});
