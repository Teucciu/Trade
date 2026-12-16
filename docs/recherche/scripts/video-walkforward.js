// Walk-forward : le modèle actuel (crash1) + chaque idée des vidéos, AUC hors échantillon (juil. 2024 → déc. 2026)
const E = require('./cycles-vp2.json');
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const H = +(process.argv[2] || 168);
const lab = e => (e.closeH != null && e.closeH <= H ? 1 : e.avail >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null);
const up = (1.02 / 0.998001 - 1) * 100;
const lr = e => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const base = e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100];
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
const ADD = {
  actuel: () => [],
  'POC semaine entre achat et revente': e => [e.v.weekPocAbove],
  'POC veille entre achat et revente': e => [e.v.dayPocAbove],
  'POC veille + semaine': e => [e.v.dayPocAbove, e.v.weekPocAbove],
  'route creuse (veille)': e => [cl(e.v.dayRoute, 0, 3)],
  'route creuse (semaine)': e => [cl(e.v.weekRoute, 0, 3)],
  'delta 24 h': e => [cl(e.v.d24 * 10, -2, 2)],
  'delta 1 h': e => [cl(e.v.d1 * 5, -2, 2)],
  'absorption 4 h': e => [cl(e.v.absorb * 10, -2, 2)],
  'volume 4 h relatif': e => [Math.log(e.v.vol4Rel)],
  'écart VAL semaine': e => [cl(e.v.weekVal / 10, -2, 2)],
  'POC sem. + route veille + delta 24 h': e => [e.v.weekPocAbove, cl(e.v.dayRoute, 0, 3), cl(e.v.d24 * 10, -2, 2)],
};
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const pr = (w, x) => sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0));
function auc(p, y) { const pos = [], neg = []; p.forEach((v, i) => (y[i] ? pos : neg).push(v)); let s = 0; for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0; return s / pos.length / neg.length; }
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400;
for (const [name, add] of Object.entries(ADD)) {
  const X = e => base(e).concat(add(e)); const P = [], Y = [], R = []; let wl;
  for (let t = T0; t < E.at(-1).t; t += HALF) {
    const trn = rows.filter(e => e.t < t - 30 * 86400 && e.avail >= 720), tst = rows.filter(e => e.t >= t && e.t < t + HALF && e.avail >= 720);
    if (!tst.length) continue; const w = train(trn.map(X), trn.map(lab)); wl = w;
    tst.forEach(e => { P.push(pr(w, X(e))); Y.push(lab(e)); R.push(e); });
  }
  const g = R.filter((e, i) => P[i] >= 0.8), crash = g.length ? Math.round(100 * g.filter(e => !(e.closeH != null && e.closeH <= 720)).length / g.length) : '-';
  console.log(name.padEnd(38), 'AUC', auc(P, Y).toFixed(3), '| ≥80 % : n', String(g.length).padStart(3), 'fini', Math.round(100 * g.filter(e => lab(e)).length / g.length) + ' %', 'crash', crash + ' %', '| poids ajoutés (dernier)', wl.slice(5).map(x => x.toFixed(2)).join(' '));
}
