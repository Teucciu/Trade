const E = require('./cycles.json') /* produit par cycle-cycles.js */;
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const H = +(process.argv[2] || 168);
const lab = e => (e.closeH != null && e.closeH <= H ? 1 : e.avail >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null && e.avail >= 720);
const up = (1.02 / 0.998001 - 1) * 100;
const lr = e => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const SETS = {
  ancien: e => [lr(e), e.f.tr200 / 100],
  'ancien+dd30': e => [lr(e), e.f.tr200 / 100, e.f.dd30 / 10],
  crash1: e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100],
  crash2: e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100, (e.f.btc50 / 100) ** 2],
  crash3: e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100, (e.f.btc50 / 100) ** 2, e.f.tr50 / 100, e.f.dd90 / 100],
  tout: e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100, (e.f.btc50 / 100) ** 2, e.f.tr50 / 100, e.f.dd90 / 100, e.f.dd30 / 100, e.f.ema200 / 100, Math.log(e.f.volRatio), e.f.r72 / 10, e.f.r24 / 10, e.f.tr7 / 10],
};
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.02) {
  const n = Xs[0].length; let w = new Array(n + 1).fill(0);
  for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); }
  return w;
}
const pr = (w, x) => sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0));
function auc(p, y) { const pos = [], neg = []; p.forEach((v, i) => (y[i] ? pos : neg).push(v)); let s = 0; for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0; return s / pos.length / neg.length; }
// walk-forward : pour chaque semestre à partir de 2024-07, entraîné sur tout ce qui précède (moins 30 j d'écart)
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400;
const res = {};
for (const [name, X] of Object.entries(SETS)) {
  const P = [], Y = [], R = [];
  for (let t = T0; t < E.at(-1).t; t += HALF) {
    const trn = rows.filter(e => e.t < t - 30 * 86400), tst = rows.filter(e => e.t >= t && e.t < t + HALF);
    if (!tst.length) continue;
    const w = train(trn.map(X), trn.map(lab));
    tst.forEach(e => { P.push(pr(w, X(e))); Y.push(lab(e)); R.push(e); });
  }
  res[name] = { P, Y, R };
  const bands = [[0, 60], [60, 70], [70, 80], [80, 101]].map(([lo, hi]) => { const ii = P.map((p, i) => i).filter(i => P[i] * 100 >= lo && P[i] * 100 < hi); return `${lo}-${hi}: n=${String(ii.length).padStart(3)} réel ${ii.length ? (100 * ii.reduce((a, i) => a + Y[i], 0) / ii.length).toFixed(0) : '-'}% bloqué30 ${ii.length ? (100 * ii.filter(i => !(R[i].closeH != null && R[i].closeH <= 720)).length / ii.length).toFixed(0) : '-'}%`; });
  console.log(name.padEnd(12), 'AUC hors échantillon', auc(P, Y).toFixed(3), '|', bands.join(' | '));
}
require('fs').writeFileSync('wf-' + H + '.json', JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.P]))));
