// 4 ans 1h, zones de l'app : que faire de la position bloquée ? rien / stop large / sortie quand la tendance de fond casse
const fs = require('fs');
const SB = require('/home/user/Trade/spot-backtest.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data9/';
const C = 5000, YEARS = [2023, 2024, 2025, 2026], start = 51 * 24 + 24 * 25;
const yr = t => new Date(t * 1000).getUTCFullYear();
const cs = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) cs[s] = JSON.parse(fs.readFileSync(D + s + '1h.json'));
const f0 = Math.round;
function line(name, st) {
  let tot = 0, worst = Infinity; const parts = [];
  for (const s of Object.keys(cs)) {
    const r = SB.runSpotBacktest(cs[s], st, { startIndex: start, capital: C });
    // € par trade composé : on prend la mise fixe 5 000 € par trade (comme l'utilisateur)
    const y = {}; for (const Y of YEARS) y[Y] = { n: 0, pnl: 0, stops: 0 };
    for (const t of r.trades) { const Y = yr(t.exitTime); y[Y].n++; y[Y].pnl += C * t.netPct / 100; if (t.outcome === 'stop') y[Y].stops++; }
    const o = r.stats.openAtEnd, lat = o ? C * o.unrealizedPct / 100 : 0;
    const sum = r.trades.reduce((a, t) => a + C * t.netPct / 100, 0) + lat;
    tot += sum; worst = Math.min(worst, sum);
    parts.push(`${s.slice(0, 3)} ` + YEARS.map(Y => `${String(y[Y].n).padStart(3)}v(${y[Y].stops}s) ${String(f0(y[Y].pnl)).padStart(5)}`).join(' ') + ` lat ${String(f0(lat)).padStart(5)} = ${String(f0(sum)).padStart(5)} max ${f0(r.stats.maxBars / 24)}j`);
  }
  console.log(name.padEnd(26), parts.join(' | '), '| total', f0(tot));
}
for (const mp of [1, 2, 3]) {
  console.log(`\n--- objectif +${mp} % ---`);
  for (const stop of [0, 5, 10, 15, 20, 30])
    line(`+${mp}% ${stop ? 'stop ' + stop + '%' : 'sans stop'}`, { interval: '1h', lookback: 300, minProfitPct: mp, tolerance: 'wide', minTouches: 2, confirm: 'none', avoidDowntrend: false, stopPct: stop });
}
