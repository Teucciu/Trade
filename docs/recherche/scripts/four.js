// 4 ans 1h : style « acheter une zone, revendre au rebond, attendre si ça baisse » (pas de stop). Résultats par année.
const fs = require('fs');
const SB = require('/home/user/Trade/spot-backtest.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data9/';
const FEE = 0.001, C = 5000, YEARS = [2023, 2024, 2025, 2026];
const yr = t => new Date(t * 1000).getUTCFullYear();
const cs = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) cs[s] = JSON.parse(fs.readFileSync(D + s + '1h.json'));
const start = 51 * 24 + 24 * 25; // ~début 2023
function summarize(trades, latent, openDays, maxDays) {
  const y = {}; for (const Y of YEARS) y[Y] = { n: 0, pnl: 0 };
  for (const t of trades) { const Y = yr(t.t); if (y[Y]) { y[Y].n++; y[Y].pnl += t.pnl; } }
  return { y, latent, openDays, maxDays, realized: trades.reduce((a, t) => a + t.pnl, 0), n: trades.length };
}
function zones(c, st) {
  const r = SB.runSpotBacktest(c, st, { startIndex: start, capital: C });
  const trades = r.trades.map(t => ({ t: t.exitTime, pnl: C * t.netPct / 100 }));
  const o = r.stats.openAtEnd;
  return summarize(trades, o ? C * o.unrealizedPct / 100 : 0, o ? o.bars / 24 : 0, r.stats.maxBars / 24);
}
function ladder(c, N, g, t, td) {
  const tranche = C / N; let open = [], trades = [], maxB = 0;
  for (let j = start; j < c.length; j++) {
    const k = c[j];
    open = open.filter(p => { if (k.high >= p.target) { const pr = p.qty * p.target * (1 - FEE); trades.push({ t: k.time, pnl: pr - tranche }); maxB = Math.max(maxB, j - p.j); return false; } return true; });
    if (open.length < N && (!td || c[j - 1].close >= c[j - 1 - td * 24].close)) {
      let ref; if (open.length) ref = Math.min(...open.map(p => p.entry)); else { ref = 0; for (let i = j - 24; i < j; i++) ref = Math.max(ref, c[i].high); }
      const lvl = ref * (1 - g / 100);
      if (k.low <= lvl) { const fill = Math.min(k.open, lvl); open.push({ j, entry: fill, qty: tranche * (1 - FEE) / fill, target: fill * (1 + t / 100) / (1 - FEE) ** 2 }); }
    }
  }
  const last = c[c.length - 1];
  for (const p of open) maxB = Math.max(maxB, c.length - 1 - p.j);
  return summarize(trades, open.reduce((a, p) => a + p.qty * last.close * (1 - FEE) - tranche, 0), open.length ? (c.length - 1 - Math.min(...open.map(p => p.j))) / 24 : 0, maxB / 24);
}
const rows = [];
for (const minProfitPct of [1, 2, 3]) for (const trendDays of [0, 14, 50]) for (const avoidDowntrend of [false, true]) {
  const st = { interval: '1h', lookback: 300, minProfitPct, tolerance: 'wide', minTouches: 2, confirm: 'none', avoidDowntrend, trendDays, stopPct: 0 };
  rows.push({ name: `Zones app +${minProfitPct}% tend${trendDays} ${avoidDowntrend ? 'sansBaisse' : ''}`, r: Object.fromEntries(Object.keys(cs).map(s => [s, zones(cs[s], st)])) });
}
for (const N of [1, 3, 5]) for (const g of [2, 3, 5]) for (const t of [1, 2, 3]) for (const td of [0, 14, 50])
  rows.push({ name: `Paliers N=${N} baisse ${g}% gain ${t}% tend${td}`, r: Object.fromEntries(Object.keys(cs).map(s => [s, ladder(cs[s], N, g, t, td)])) });
const f0 = Math.round;
const line = x => x.name.padEnd(38) + ' | ' + Object.entries(x.r).map(([s, v]) => `${s.slice(0, 3)} ` + YEARS.map(Y => `${String(v.y[Y].n).padStart(3)}v ${String(f0(v.y[Y].pnl)).padStart(5)}`).join(' ') + ` latent ${String(f0(v.latent)).padStart(6)} bloqué max ${f0(v.maxDays)} j`).join(' | ');
const tot = x => Object.values(x.r).reduce((a, v) => a + v.realized + v.latent, 0);
const worst = x => Math.min(...Object.values(x.r).map(v => v.realized + v.latent));
console.log('Par année : ventes (v) et € réalisés · latent = position encore ouverte au 16/12/2026');
const bh = s => C * (cs[s][cs[s].length - 1].close / cs[s][start].open - 1);
console.log('Buy & hold 5 000 € début 2023 → aujourd\'hui : BTC', f0(bh('BTCUSDT')), '€ · ETH', f0(bh('ETHUSDT')), '€\n');
console.log('== 20 meilleurs (pire des deux actifs, réalisé + latent) ==');
rows.slice().sort((a, b) => worst(b) - worst(a)).slice(0, 20).forEach(x => console.log(line(x), '| total', f0(tot(x))));
console.log('\n== zones de l\'app (sans stop) ==');
rows.filter(x => x.name.startsWith('Zones')).forEach(x => console.log(line(x), '| total', f0(tot(x))));
console.log('\n== moyenne selon la tendance de fond ==');
for (const td of [0, 14, 50]) { const g = rows.filter(x => x.name.endsWith('tend' + td) || x.name.includes('tend' + td + ' ')); console.log(`tend${td}: total moyen ${f0(g.reduce((a, x) => a + tot(x), 0) / g.length)} € · positifs sur les 2 : ${g.filter(x => worst(x) > 0).length}/${g.length} · bloqué max moyen ${f0(g.reduce((a, x) => a + Math.max(...Object.values(x.r).map(v => v.maxDays)), 0) / g.length)} j`); }
