const E = require('./cycles.json') /* produit par cycle-cycles.js */;
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const lab = e => (e.closeH != null && e.closeH <= 168 ? 1 : e.avail >= 168 ? 0 : null);
const rows = E.filter(e => lab(e) != null && e.avail >= 720);
const up = (1.02 / 0.998001 - 1) * 100;
const lr = e => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const X = e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100];
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 6000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const w = train(rows.map(X), rows.map(lab));
console.log('n', rows.length, 'poids [b0, réflexion, hausse200, ln(vol30j), btc50] =', w.map(v => v.toFixed(4)).join(', '));
const P = rows.map(e => 100 * sig(w[0] + X(e).reduce((a, v, k) => a + v * w[k + 1], 0)));
const q = P.slice().sort((a, b) => a - b); console.log('répartition des scores (4 ans) : 10 %', q[Math.floor(q.length * .1)].toFixed(0), '· médiane', q[q.length >> 1].toFixed(0), '· 90 %', q[Math.floor(q.length * .9)].toFixed(0), '· part ≥ 80', (100 * P.filter(p => p >= 80).length / P.length).toFixed(0) + ' %', '· ≥ 85', (100 * P.filter(p => p >= 85).length / P.length).toFixed(0) + ' %');
// effet de chaque variable autour de la médiane
const med = k => { const v = rows.map(e => e.f[k]).sort((a, b) => a - b); return [v[Math.floor(v.length * .1)], v[v.length >> 1], v[Math.floor(v.length * .9)]]; };
for (const k of ['vol24', 'tr200', 'vold', 'btc50']) console.log(k, 'p10/médiane/p90', med(k).map(x => x.toFixed(2)).join(' / '));
const c = (e, d) => e.closeH != null && e.closeH <= d * 24, pc = (g, f) => g.length ? Math.round(100 * g.filter(f).length / g.length) : '-';
console.log('\nTranches du modèle final (4 ans) :');
for (const [lo, hi] of [[0, 65], [65, 70], [70, 75], [75, 80], [80, 101]]) {
  const g = rows.filter((e, i) => P[i] >= lo && P[i] < hi);
  const at30 = g.map(e => c(e, 30) ? e.realized : e.lat[30]);
  const med = g.filter(e => e.closeH != null).map(e => e.closeH / 24).sort((a, b) => a - b);
  console.log(`${lo}-${hi} n=${g.length} | ≤7 j ${pc(g, e => c(e, 7))} % | ≤30 j ${pc(g, e => c(e, 30))} % | crash ${pc(g, e => !c(e, 30))} % | 3 paliers ${pc(g, e => e.maxHeld === 3)} % | 3 paliers revendus ≤30 j ${pc(g.filter(e => e.maxHeld === 3), e => c(e, 30))} % | médiane ${(med[med.length >> 1] || 0).toFixed(1)} j | moy 30 j ${Math.round(at30.reduce((a, x) => a + x, 0) / at30.length)} €`);
}
for (const y of [2023, 2024, 2025, 2026]) { const g = rows.filter((e, i) => e.year === y && P[i] >= 80); console.log(y, '≥80 : n', g.length, '≤7 j', pc(g, e => c(e, 7)), '% crash', pc(g, e => !c(e, 30)), '%'); }
console.log('\nBANDES APP :');
for (const [key, lo, hi] of [['great', 80, 101], ['good', 75, 80], ['fair', 70, 75], ['bad', 0, 70]]) {
  const g = rows.filter((e, i) => P[i] >= lo && P[i] < hi), at30 = g.map(e => c(e, 30) ? e.realized : e.lat[30]);
  const med = g.filter(e => e.closeH != null).map(e => e.closeH / 24).sort((a, b) => a - b);
  console.log(JSON.stringify({ key, lo, hi: Math.min(hi, 100), n: g.length, real: pc(g, e => c(e, 7)), real30: pc(g, e => c(e, 30)), full3: pc(g, e => e.maxHeld === 3), crash: pc(g, e => !c(e, 30)), medianDays: +(med[med.length >> 1]).toFixed(1), avg30: Math.round(at30.reduce((a, x) => a + x, 0) / at30.length) }));
}
