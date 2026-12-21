// Filtre par score, en walk-forward : pour chaque semestre (dès juil. 2024), modèle entraîné seulement sur les cycles
// connus 30 jours avant ; testé sur toutes les fenêtres de 6 mois (départ tous les 3 jours) qui commencent après juil. 2024.
const B = require('./lib.js'), L = require('../../../../ladder.js');
const E = require(process.env.CYCLES || './cycles.json') // cycles notés (scripts/cycle-cycles.js);
const Phi = L.normCdf, sig = z => 1 / (1 + Math.exp(-z));
const H = 168, lab = e => (e.closeH != null && e.closeH <= H ? 1 : e.avail >= H ? 0 : null);
const up = (1.02 / 0.998001 - 1) * 100;
const lrf = v24 => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * v24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const feat = f => [lrf(f.vol24), f.tr200 / 100, Math.log(Math.max(0.1, f.vold)), f.btc50 / 100];
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400;
const rows = E.filter(e => lab(e) != null);
const models = [];
for (let t = T0; t < Date.UTC(2027, 0, 1) / 1000; t += HALF) {
  const trn = rows.filter(e => e.t < t - 30 * 86400); // étiquette (7 j) connue avant t
  models.push({ t, w: train(trn.map(e => feat(e.f)), trn.map(lab)), n: trn.length });
}
console.log('modèles :', models.map(m => new Date(m.t * 1000).toISOString().slice(0, 10) + ' (' + m.n + ' cycles) ' + m.w.map(x => x.toFixed(3)).join('/')).join('\n  '));
const Xs = ['BTCUSDT', 'ETHUSDT'].map(B.load);
const btc = Xs[0];
// score à la bougie i (données jusqu'à la bougie précédente), prix = niveau d'achat
function scoreAt(X, i, price) {
  const m = models.filter(m => m.t <= X.h[i].time).pop(); if (!m) return null;
  const j = btc.h.findIndex ? null : null;
  const close0 = X.h[i - 1].close;
  const tr200 = (price / close0) * (1 + X.tr200[i] / 100) * 100 - 100;
  const b50 = btc.tr50[i]; // même index : les deux séries ont les mêmes heures
  if (!Number.isFinite(tr200) || !Number.isFinite(X.vd[i]) || !Number.isFinite(b50)) return null;
  const x = feat({ vol24: X.vol24[i], tr200, vold: X.vd[i], btc50: b50 });
  return 100 * sig(m.w[0] + x.reduce((a, v, k) => a + v * m.w[k + 1], 0));
}
if (Xs[0].h[100].time !== Xs[1].h[100].time || Xs[0].n !== Xs[1].n) throw new Error('heures différentes');
// fenêtres : départ ≥ juil. 2024
const lib = require('./lib.js');
const V = { 'classique (sans filtre)': {}, 'actuel app (P1 +5 % hors cycle)': { topGain: 5 } };
for (const th of [70, 75, 78, 80, 82, 85]) V[`score ≥ ${th} (walk-forward)`] = { startOk: (X, i) => { const lvl = X.hi24[i] * 0.98, s = scoreAt(X, i, lvl); return s == null || s >= th; } };
for (const th of [78, 80, 82]) V[`score ≥ ${th} + P1 +5 % hors cycle`] = { topGain: 5, startOk: (X, i) => { const s = scoreAt(X, i, X.hi24[i] * 0.98); return s == null || s >= th; } };
const rows2 = lib.evaluate(Xs, V, 'classique (sans filtre)', T0);
lib.print(rows2);

// ventilation par semestre de départ (hors échantillon) : classique vs score ≥ 80
const cut = [Date.UTC(2024,6,1), Date.UTC(2025,0,1), Date.UTC(2025,6,1), Date.UTC(2026,0,1), Date.UTC(2026,6,1)].map(x => x / 1000);
const g80 = V['score ≥ 80 (walk-forward)'];
for (const X of Xs) {
  const { out } = lib.windows(X, T0);
  for (let q = 0; q < cut.length - 1; q++) {
    const ks = out.filter(k => X.h[k].time >= cut[q] && X.h[k].time < cut[q + 1]); if (!ks.length) continue;
    const a = ks.map(k => lib.sim(X, k, k + lib.WIN, {})), b = ks.map(k => lib.sim(X, k, k + lib.WIN, g80));
    const d = b.map((x, i) => x.total - a[i].total);
    console.log(X.sym, new Date(cut[q] * 1000).toISOString().slice(0, 7), ks.length + ' fenêtres', 'classique', lib.f0(lib.mean(a.map(x => x.total))), '· score≥80', lib.f0(lib.mean(b.map(x => x.total))), '· bat', Math.round(100 * d.filter(x => x > 0.5).length / d.length) + ' %', '· pire fenêtre', lib.f0(Math.min(...a.map(x => x.total))), '→', lib.f0(Math.min(...b.map(x => x.total))));
  }
}
