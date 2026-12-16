// Régression logistique : entraînement 2023-24, test 2025-26. AUC, Brier, calibration.
const E = require('./' + (process.argv[2] || 'ev-2-2.json'));
const H = 24 * +(process.argv[3] || 7), GAIN = +(process.argv[4] || 2);
const lab = e => (e.hours != null && e.hours <= H ? 1 : e.censoredHours >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null);
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const up = (1 + GAIN / 100) / 0.998001 * 100 - 100;
const refl = e => Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(H))))));
const logit = p => Math.log(p / (1 - p));
const FEATS = {
  A: e => [logit(refl(e))],
  B: e => [logit(refl(e)), e.f.tr200 / 100],
  C: e => [logit(refl(e)), e.f.tr200 / 100, e.f.dd30 / 10],
  D: e => [logit(refl(e)), e.f.tr200 / 100, e.f.dd30 / 10, e.f.tr50 / 100, e.f.up30 / 10],
  E: e => Object.values(e.f).map((v, i) => v / [10, 10, 30, 50, 10, 10, 1, 3, 1, 1, 1][i]),
};
const sig = z => 1 / (1 + Math.exp(-z));
function train(X, y, l2 = 0.01) {
  const d = X[0].length; let w = new Array(d + 1).fill(0);
  for (let it = 0; it < 3000; it++) {
    const g = new Array(d + 1).fill(0);
    for (let i = 0; i < X.length; i++) { const p = sig(w[0] + X[i].reduce((a, x, k) => a + x * w[k + 1], 0)); const r = p - y[i]; g[0] += r; X[i].forEach((x, k) => { g[k + 1] += r * x; }); }
    w = w.map((v, k) => v - 0.5 * (g[k] / X.length + (k ? l2 * v : 0)));
  }
  return w;
}
const pred = (w, x) => sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0));
function auc(p, y) { const pos = [], neg = []; p.forEach((v, i) => (y[i] ? pos : neg).push(v)); let s = 0; for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0; return s / pos.length / neg.length; }
const tr = rows.filter(e => e.year <= 2024), te = rows.filter(e => e.year >= 2025);
const ytr = tr.map(lab), yte = te.map(lab);
const base = ytr.reduce((a, b) => a + b, 0) / ytr.length;
console.log(`H=${H / 24} j gain ${GAIN} % · base train ${(100 * base).toFixed(1)} % test ${(100 * yte.reduce((a, b) => a + b, 0) / yte.length).toFixed(1)} % · Brier constante (taux train) ${(yte.reduce((a, y) => a + (base - y) ** 2, 0) / yte.length).toFixed(4)}`);
console.log(`formule seule (sans apprentissage) : AUC test ${auc(te.map(refl), yte).toFixed(3)} · Brier ${(te.reduce((a, e, i) => a + (refl(e) - yte[i]) ** 2, 0) / te.length).toFixed(4)}`);
const models = {};
for (const [k, f] of Object.entries(FEATS)) {
  const w = train(tr.map(f), ytr);
  const pt = te.map(e => pred(w, f(e)));
  models[k] = w;
  const brier = pt.reduce((a, p, i) => a + (p - yte[i]) ** 2, 0) / pt.length;
  const cal = [[0, 0.5], [0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.9], [0.9, 1.01]].map(([lo, hi]) => { const g = pt.map((p, i) => [p, yte[i]]).filter(([p]) => p >= lo && p < hi); return g.length ? `${lo * 100}-${Math.min(100, hi * 100)}:${(100 * g.reduce((a, [p]) => a + p, 0) / g.length).toFixed(0)}→${(100 * g.reduce((a, [, y]) => a + y, 0) / g.length).toFixed(0)}(${g.length})` : ''; }).filter(Boolean).join(' ');
  console.log(`${k} AUC train ${auc(tr.map(e => pred(w, f(e))), ytr).toFixed(3)} test ${auc(pt, yte).toFixed(3)} · Brier ${brier.toFixed(4)} · w ${w.map(x => x.toFixed(3)).join(' ')}\n   calibration test ${cal}`);
}
require('fs').writeFileSync('models.json', JSON.stringify(models));
