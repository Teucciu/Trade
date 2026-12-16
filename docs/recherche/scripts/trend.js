// Strategy de tendance (time-series momentum) : détenir si clôture > clôture d'il y a L jours, sinon USDT.
// Décision à chaque clôture de bougie (1D ou 4h), frais 0,1 % par ordre. Résultat mois par mois avec 5 000 €.
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const load = (s, iv) => JSON.parse(fs.readFileSync(D + s + iv + '.json'));
const months = [];
for (let m = 0; m < 13; m++) months.push([Date.UTC(2025, 11 + m, 1) / 1000, Date.UTC(2025, 12 + m, 1) / 1000]);
function run(cs, L, barSec, opts = {}) {
  const lb = Math.round(L * 86400 / barSec);
  const band = (opts.band || 0) / 100;
  let inPos = false;
  const rets = [];   // [time, rendement de la bougie suivante en multiplicatif, y compris frais]
  for (let i = lb; i < cs.length - 1; i++) {
    const ref = cs[i - lb].close, c = cs[i].close;
    let want = inPos ? c > ref * (1 - band) : c > ref * (1 + band);
    let f = 1;
    if (want !== inPos) { f = 0.999; inPos = want; }
    rets.push([cs[i + 1].time, (inPos ? cs[i + 1].close / c : 1) * f, inPos]);
  }
  return rets;
}
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  console.log(`\n${sym} — strategy de tendance, profit en € par mois (5 000 € au début de chaque mois)`);
  console.log(''.padEnd(16) + months.map(([a]) => new Date(a * 1000).toISOString().slice(2, 7).padStart(6)).join('') + '   total mois+ jours-in');
  for (const [iv, sec] of [['1d', 86400], ['4h', 14400]]) {
    const cs = load(sym, iv);
    for (const L of [7, 14, 21, 28, 50]) for (const band of [0, 2]) {
      const r = run(cs, L, sec, { band });
      const eur = months.map(([a, b]) => 5000 * (r.filter(x => x[0] >= a && x[0] < b).reduce((p, x) => p * x[1], 1) - 1));
      const tot = eur.reduce((s, x) => s + x, 0);
      const inShare = r.filter(x => x[0] >= months[0][0]).filter(x => x[2]).length / r.filter(x => x[0] >= months[0][0]).length;
      console.log(`${iv} L=${L}j b${band}`.padEnd(16) + eur.map(x => Math.round(x).toString().padStart(6)).join('') + Math.round(tot).toString().padStart(8) + String(eur.filter(x => x > 0).length).padStart(5) + (Math.round(inShare * 100) + '%').padStart(8));
    }
  }
  const d = load(sym, '1d');
  const bh = months.map(([a, b]) => { const xs = d.filter(k => k.time >= a - 86400 && k.time < b); return xs.length > 1 ? 5000 * (xs[xs.length - 1].close / xs[0].close - 1) : 0; });
  console.log('Buy & hold'.padEnd(16) + bh.map(x => Math.round(x).toString().padStart(6)).join('') + Math.round(bh.reduce((s, x) => s + x, 0)).toString().padStart(8));
}
