// contrôle : le banc redonne le backtest de l'app (Ladder.backtest) sur toute la période
const L = require('../../../../ladder.js'), B = require('./lib.js');
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const X = B.load(sym), { kA } = B.windows(X);
  for (const [tg, v] of [[2, {}], [5, { topGain: 5 }]]) {
    const a = L.backtest(X.h, Object.assign({}, L.DEFAULTS, { topGainPct: tg }), { startIndex: kA }).stats;
    const b = B.sim(X, kA, X.n, v);
    console.log(sym, 'top', tg, 'app', Math.round(a.profitEur), a.sells, '| banc', Math.round(b.total), b.sells);
  }
}
