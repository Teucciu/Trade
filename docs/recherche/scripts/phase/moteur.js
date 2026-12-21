// Vérification avec le moteur de l'app (Ladder.backtest + Phase.points), périodes de 6 mois depuis juillet 2024.
// node moteur.js okx|binance   (binance : DATA = dossier contenant data9/, voir fetch.js)
const fs = require('fs'), path = '../../../../';
const L = require(path + 'ladder.js'), P = require(path + 'phase.js'), S = require(path + 'structure.js'), M = require(path + 'okx.js');
const src = process.argv[2] || 'okx', D = 86400, FROM = Date.UTC(2024, 6, 1) / 1000, WIN = Math.round(182.6 * 24), STEP = 168;
const toDays = a => { const m = new Map(); for (const k of a) { const t = Math.floor(k.time / D) * D, y = m.get(t); if (!y) m.set(t, { time: t, open: k.open, high: k.high, low: k.low, close: k.close }); else { y.high = Math.max(y.high, k.high); y.low = Math.min(y.low, k.low); y.close = k.close; } } return [...m.values()]; };
(async () => {
  const X = {};
  await Promise.all(['BTCUSDT', 'ETHUSDT'].map(async s => {
    if (src === 'binance') { const h = JSON.parse(fs.readFileSync((process.env.DATA || './') + 'data9/' + s + '1h.json')); X[s] = { d: toDays(h).slice(0, -1), h: h.filter(k => k.time >= FROM - 30 * D) }; }
    else X[s] = { h: (await M.fetchHistory(s, '1h', (FROM - 30 * D) * 1000)).candles, d: (await M.fetchHistory(s, '1d', (FROM - 900 * D) * 1000)).candles };
  }));
  const c = L.normalize({ totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, feePct: 0.1 });
  const V = { 'classique': [0, 0, 0], 'score ≥ 80': [80, 0, 0], '80 + structure 4h': [80, 0, 1], '80 + ≥ 2 confirmations': [80, 2, 0], '80 + ≥ 3 confirmations': [80, 3, 0], '≥ 2 confirmations seules': [0, 2, 0] };
  const R = Object.fromEntries(Object.keys(V).map(k => [k, []])), cont = Object.fromEntries(Object.keys(V).map(k => [k, 0]));
  for (const s of Object.keys(X)) {
    const { h, d } = X[s], pts = P.points(h, d), dir = S.dirOnHourly(h, 4), memo = new Map(), bd = s === 'BTCUSDT' ? null : X.BTCUSDT.d;
    const dailyAt = (a, t) => a.filter(k => k.time + D <= t && k.time > t - 260 * D);
    const score = (i, lvl) => { if (!memo.has(i)) { const t = h[i].time, m = L.modelAt(t), f = m && L.features(h.slice(i - 25, i + 1), dailyAt(d, t), lvl, bd && dailyAt(bd, t)); memo.set(i, f ? L.entryScore(c, f, m).prob : null); } return memo.get(i); };
    const k0 = h.findIndex(k => k.time >= FROM);
    const go = (a, b, [m, q, st]) => { const off = a - 30; return L.backtest(h.slice(off, b), c, { startIndex: 30, scoreMin: m, score: (i, p) => score(off + i, p), startOk: i => (!q || pts[off + i] < 0 || pts[off + i] >= q) && (!st || dir[off + i - 1] === 1) }).stats; };
    for (const k of Object.keys(V)) { cont[k] += go(k0, h.length, V[k]).profitEur; for (let a = k0; a + WIN <= h.length; a += STEP) R[k].push(Object.assign(go(a, a + WIN, V[k]), { s })); }
    const y = pts.slice(k0); console.log(s, h.length, 'bougies ; part du temps avec 0/1/2/3/4 confirmations :', [0, 1, 2, 3, 4].map(q => Math.round(100 * y.filter(v => v === q).length / y.length) + ' %').join(' '), '| maintenant', JSON.stringify((({ ampl, rsi, stage, stageL, flow, points }) => ({ ampl, rsi, stage, stageL, flow, points }))(P.now(h, d))));
  }
  for (const k of ['score ≥ 80', '80 + ≥ 2 confirmations']) for (const z of Object.keys(X)) { const g = R[k].filter(x => x.s === z).map(x => x.profitEur); console.log(z, k, '| moyenne', Math.round(g.reduce((a, b) => a + b, 0) / g.length), '| perdantes', Math.round(100 * g.filter(x => x < 0).length / g.length) + ' %', '| nulles', g.filter(x => x === 0).length, '| pire', Math.round(Math.min(...g))); }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, md = a => a.slice().sort((x, y) => x - y)[a.length >> 1], f = x => (x > 0 ? '+' : '') + Math.round(x), b = R['score ≥ 80'];
  console.log(`\n${src} · ${b.length} périodes\nvariante`.padEnd(40), 'moy méd | <0 | pire période | latent moyen | 3 achetés | ventes | Δ vs score (BTC / ETH) | continu');
  for (const k of Object.keys(V)) { const r = R[k], g = r.map(x => x.profitEur), dl = z => f(mean(r.map((x, i) => [x, b[i]]).filter(([x]) => x.s === z).map(([x, y]) => x.profitEur - y.profitEur))); console.log(k.padEnd(28), f(mean(g)), f(md(g)), '|', Math.round(100 * g.filter(x => x < 0).length / g.length) + ' %', '|', f(Math.min(...g)), '|', f(mean(r.map(x => x.worstLatentEur))), '|', Math.round(mean(r.map(x => x.fullPct))) + ' %', '|', mean(r.map(x => x.sells)).toFixed(0), '|', dl('BTCUSDT'), '/', dl('ETHUSDT'), '|', f(cont[k])); }
})();
