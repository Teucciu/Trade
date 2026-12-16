// Modèle final (4 ans, BTC + ETH) : P(1er palier revendu à +gain % net en ≤ 7 j). Variables : réflexion(volatilité 24 h, gain), tendance 200 j, écart au plus haut 30 j.
const E = [...require('./ev-2-2.json'), ...require('./ev-1.5-1.5.json'), ...require('./ev-3-3.json')];
const H = 168;
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const lab = e => (e.hours != null && e.hours <= H ? 1 : e.censoredHours >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null);
const X = e => { const up = (1 + e.gain / 100) / 0.998001 * 100 - 100; const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(H)))))); return [Math.log(r / (1 - r)), e.f.tr200 / 100, e.f.dd30 / 10]; };
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.01) { let w = [0, 0, 0, 0]; for (let it = 0; it < 4000; it++) { const g = [0, 0, 0, 0]; Xs.forEach((x, i) => { const r = sig(w[0] + x[0] * w[1] + x[1] * w[2] + x[2] * w[3]) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
function auc(p, y) { const pos = [], neg = []; p.forEach((v, i) => (y[i] ? pos : neg).push(v)); let s = 0; for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0; return s / pos.length / neg.length; }
const pr = (w, x) => sig(w[0] + x[0] * w[1] + x[1] * w[2] + x[2] * w[3]);
// validation : entraînement 2023-24 → test 2025-26
const tr = rows.filter(e => e.year <= 2024), te = rows.filter(e => e.year >= 2025);
const w1 = train(tr.map(X), tr.map(lab));
console.log('validation 2023-24 → 2025-26 : AUC test', auc(te.map(e => pr(w1, X(e))), te.map(lab)).toFixed(3), '· w', w1.map(v => v.toFixed(3)).join(' '));
const w = train(rows.map(X), rows.map(lab));
console.log('final (4 ans, gains 1,5 / 2 / 3 %) : w', w.map(v => v.toFixed(4)).join(', '), '· n', rows.length, '· AUC (dans l\'échantillon)', auc(rows.map(e => pr(w, X(e))), rows.map(lab)).toFixed(3));
// tableau par tranche de score : taux réel 7 j, médiane, bloqué > 30 j
for (const [lo, hi] of [[0, 60], [60, 70], [70, 80], [80, 90], [90, 101]]) {
  const g = rows.filter(e => { const p = 100 * pr(w, X(e)); return p >= lo && p < hi; });
  if (!g.length) continue;
  const sold = g.filter(e => e.hours != null).map(e => e.hours).sort((a, b) => a - b);
  const stuck = g.filter(e => (e.hours == null || e.hours > 720) && (e.hours != null || e.censoredHours >= 720)).length;
  console.log(`score ${lo}-${hi} % : n=${g.length} · revendu ≤ 7 j ${(100 * g.reduce((a, e) => a + lab(e), 0) / g.length).toFixed(0)} % · médiane ${(sold[sold.length >> 1] / 24).toFixed(1)} j · bloqué > 30 j ${(100 * stuck / g.length).toFixed(0)} %`);
}
for (const k of ['gain']) for (const v of [1.5, 2, 3]) { const g = rows.filter(e => e.gain === v); console.log(`gain ${v} % : réel ${(100 * g.reduce((a, e) => a + lab(e), 0) / g.length).toFixed(1)} % · moyenne prédite ${(100 * g.reduce((a, e) => a + pr(w, X(e)), 0) / g.length).toFixed(1)} %`); }
