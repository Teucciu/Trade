// Fréquence des cycles : 6 derniers mois et plus longue attente entre deux ventes, par variante (prix OKX, juillet 2024 → aujourd'hui).
const path = '../../../../', L = require(path + 'ladder.js'), P = require(path + 'phase.js'), M = require(path + 'okx.js'), D = 86400, FROM = Date.UTC(2024, 6, 1) / 1000;
const c = L.normalize({ totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, topGainPct: 2, feePct: 0.1 });
(async () => {
  const X = {};
  await Promise.all(['BTCUSDT', 'ETHUSDT'].map(async s => { X[s] = { h: (await M.fetchHistory(s, '1h', (FROM - 30 * D) * 1000)).candles, d: (await M.fetchHistory(s, '1d', (FROM - 900 * D) * 1000)).candles }; }));
  for (const s of Object.keys(X)) {
    const { h, d } = X[s], pts = P.points(h, d), bd = s === 'BTCUSDT' ? null : X.BTCUSDT.d, memo = new Map(), at = (a, t) => a.filter(k => k.time + D <= t && k.time > t - 260 * D);
    const score = (i, lvl) => { if (!memo.has(i)) { const t = h[i].time, m = L.modelAt(t), f = m && L.features(h.slice(i - 25, i + 1), at(d, t), lvl, bd && at(bd, t)); memo.set(i, f ? L.entryScore(c, f, m).prob : null); } return memo.get(i); };
    const go = (a, m, q) => { const off = a - 30; return L.backtest(h.slice(off), c, { startIndex: 30, scoreMin: m, score: (i, p) => score(off + i, p), startOk: i => !q || pts[off + i] < 0 || pts[off + i] >= q }); };
    const k0 = h.findIndex(k => k.time >= FROM), k6 = h.length - Math.round(182.6 * 24);
    for (const [n, m, q] of [['score ≥ 80', 80, 0], ['80 + 2 conf.', 80, 2], ['75 + 2 conf.', 75, 2], ['70 + 2 conf.', 70, 2], ['80 + 1 conf.', 80, 1]]) {
      const a = go(k6, m, q).stats, r = go(k0, m, q), ts = r.trades.filter(t => t.exitTime).map(t => t.exitTime).sort((x, y) => x - y); let g = 0, w = 0;
      for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > g) { g = ts[i] - ts[i - 1]; w = ts[i - 1]; }
      const by = {}; for (const t of ts) { const z = new Date(t * 1000).toISOString().slice(0, 4) + (new Date(t * 1000).getUTCMonth() < 6 ? 'S1' : 'S2'); by[z] = (by[z] || 0) + 1; }
      console.log(s, n.padEnd(13), '| 6 derniers mois :', Math.round(a.profitEur) + ' €,', a.sells, 'ventes, latent pire', Math.round(a.worstLatentEur), '| plus longue attente', Math.round(g / D), 'j depuis', new Date(w * 1000).toISOString().slice(0, 10), '| ventes', JSON.stringify(by));
    }
  }
})();
