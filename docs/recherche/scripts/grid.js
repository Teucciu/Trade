// Style de l'utilisateur : sans stop, revendre dès un petit gain, attendre si ça baisse. 13 mois continus, 5 000 €.
const fs = require('fs');
const SB = require('/home/user/Trade/spot-backtest.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const SEC = { '15m': 900, '1h': 3600 };
const load = (s, iv) => JSON.parse(fs.readFileSync(D + s + iv + '.json'));
const syms = ['BTCUSDT', 'ETHUSDT'], ivs = (process.argv[2] || '15m,1h').split(',');
const out = [];
for (const iv of ivs) {
  const cs = {}; for (const s of syms) cs[s] = load(s, iv);
  const start = Math.round(50 * 86400 / SEC[iv]); // 50 jours d'historique avant de commencer
  for (const minProfitPct of [0.5, 1, 1.5, 2, 3])
  for (const tolerance of ['normal', 'wide'])
  for (const minTouches of [2, 3])
  for (const confirm of ['none', 'candle'])
  for (const avoidDowntrend of [false, true])
  for (const trendDays of [0, 14, 28, 50]) {
    const st = { interval: iv, lookback: iv === '15m' ? 500 : 300, minProfitPct, tolerance, minTouches, confirm, avoidDowntrend, trendDays, stopPct: 0 };
    const r = { st, per: {} };
    for (const s of syms) {
      const res = SB.runSpotBacktest(cs[s], st, { startIndex: start, capital: 5000 });
      const days = (cs[s].length - start) * SEC[iv] / 86400;
      const o = res.stats.openAtEnd;
      r.per[s] = {
        trades: res.stats.trades, perMonth: res.stats.trades / (days / 30.4),
        profit: 5000 * res.stats.returnPct / 100,                                   // réalisé + latent à la fin
        realized: res.trades.reduce((a, t) => a + 5000 * t.netPct / 100, 0),         // approximatif (mise 5 000 €)
        maxStuckDays: res.stats.maxBars * SEC[iv] / 86400,
        openDays: o ? o.bars * SEC[iv] / 86400 : 0, openPct: o ? o.unrealizedPct : 0,
        inMarket: res.stats.timeInMarketPct, worstMae: res.stats.worstMaePct, bh: 5000 * res.stats.buyHoldPct / 100,
      };
    }
    out.push(r);
  }
}
fs.writeFileSync('grid-' + ivs.join('_') + '.json', JSON.stringify(out));
console.log('ok', out.length);
