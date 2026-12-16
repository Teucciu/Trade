// Paliers : capital C découpé en N tranches. Achat quand le prix baisse de g % (sous le plus haut 24 h, puis sous le dernier achat),
// chaque tranche revendue à +t % net de son prix d'achat. Pas de stop. 15m, 13 mois.
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const FEE = 0.001, C = 5000;
function run(cs, N, g, t, start, trendDays) {
  const tranche = C / N; let cash = C, open = [], trades = [], fullBars = 0, maxOpen = 0, realized = 0;
  const DAYB = 96, dayIdx = trendDays ? trendDays * 96 : 0;
  for (let j = start; j < cs.length; j++) {
    const k = cs[j];
    // ventes
    open = open.filter(p => { if (k.high >= p.target) { const pr = p.qty * p.target * (1 - FEE); cash += pr; realized += pr - tranche; trades.push({ t: k.time, bars: j - p.j, pnl: pr - tranche }); return false; } return true; });
    // achats
    if (open.length < N && (!trendDays || cs[j - 1].close >= cs[j - 1 - dayIdx].close)) {
      let ref;
      if (open.length) ref = Math.min(...open.map(p => p.entry));
      else { ref = 0; for (let i = j - DAYB; i < j; i++) ref = Math.max(ref, cs[i].high); }
      const lvl = ref * (1 - g / 100);
      if (k.low <= lvl) {
        const fill = Math.min(k.open, lvl);
        const qty = tranche * (1 - FEE) / fill;
        open.push({ j, entry: fill, qty, target: fill * (1 + t / 100) / (1 - FEE) ** 2 });
        cash -= tranche;
      }
    }
    if (open.length === N) fullBars++;
    maxOpen = Math.max(maxOpen, open.length);
  }
  const last = cs[cs.length - 1].close;
  const latent = open.reduce((a, p) => a + p.qty * last * (1 - FEE) - tranche, 0);
  const months = (cs.length - start) / 96 / 30.4;
  return { trades: trades.length, perMonth: trades.length / months, realized, latent, total: realized + latent, openN: open.length,
    fullPct: 100 * fullBars / (cs.length - start), maxBarsDays: Math.max(0, ...trades.map(x => x.bars)) / 96 };
}
const res = [];
for (const s of ['BTCUSDT', 'ETHUSDT']) {
  const cs = JSON.parse(fs.readFileSync(D + s + '15m.json')), start = 51 * 96;
  for (const N of [1, 2, 3, 5, 10]) for (const g of [0.5, 1, 1.5, 2, 3, 5]) for (const t of [0.5, 1, 1.5, 2, 3]) for (const td of [0, 14, 50])
    res.push({ s, N, g, t, td, ...run(cs, N, g, t, start, td) });
}
fs.writeFileSync('ladder.json', JSON.stringify(res));
const key = r => `${r.N}|${r.g}|${r.t}|${r.td}`;
const by = {}; for (const r of res) (by[key(r)] = by[key(r)] || {})[r.s] = r;
const rows = Object.values(by);
const f0 = Math.round, f1 = x => x.toFixed(1);
const line = o => { const b = o.BTCUSDT, e = o.ETHUSDT; return `N=${String(b.N).padStart(2)} baisse ${b.g}% gain ${b.t}% tend${String(b.td).padStart(2)} | BTC ${f1(b.perMonth)}/mois réalisé ${f0(b.realized)} € latent ${f0(b.latent)} € = ${f0(b.total)} € (tout bloqué ${f0(b.fullPct)}% du temps) | ETH ${f1(e.perMonth)}/mois réalisé ${f0(e.realized)} € latent ${f0(e.latent)} € = ${f0(e.total)} € (bloqué ${f0(e.fullPct)}%)`; };
console.log('Buy & hold 13 mois ≈ −2 500 € (BTC et ETH)\n== 15 meilleurs (pire des deux actifs, réalisé + latent) ==');
rows.sort((a, b) => Math.min(b.BTCUSDT.total, b.ETHUSDT.total) - Math.min(a.BTCUSDT.total, a.ETHUSDT.total)).slice(0, 15).forEach(o => console.log(line(o)));
console.log('\n== le plus de ventes par mois avec total > 0 sur les deux ==');
rows.filter(o => o.BTCUSDT.total > 0 && o.ETHUSDT.total > 0).sort((a, b) => (b.BTCUSDT.perMonth + b.ETHUSDT.perMonth) - (a.BTCUSDT.perMonth + a.ETHUSDT.perMonth)).slice(0, 10).forEach(o => console.log(line(o)));
console.log('\n== référence : 1 tranche (tout d\'un coup) ==');
rows.filter(o => o.BTCUSDT.N === 1 && o.BTCUSDT.td === 0 && [1, 2].includes(o.BTCUSDT.t) && [1, 2].includes(o.BTCUSDT.g)).forEach(o => console.log(line(o)));
console.log('\n== 5 tranches, baisse 2 %, selon le gain visé ==');
rows.filter(o => o.BTCUSDT.N === 5 && o.BTCUSDT.g === 2 && o.BTCUSDT.td === 0).forEach(o => console.log(line(o)));
