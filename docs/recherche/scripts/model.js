// Régression logistique (L2) : prédire si une arrivée sur un support gagne, entraînement avant CUT, test après.
const fs = require('fs');
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).map(e => Object.assign(e, { up: e.up.map(v => (v == null ? Infinity : v)), dn: e.dn.map(v => (v == null ? Infinity : v)) })).filter(e => !e.ctl && e.done);
const ts = E.map(e => e.time).sort((a, b) => a - b);
const CUT = +process.env.CUT || ts[Math.floor(ts.length * 0.62)];
const UPS = [0.5, 1, 1.5, 2, 3, 5], DN = [0.5, 1, 1.5, 2, 3, 5];
const [U, D] = (process.env.TARGET || '2,3').split(',').map(Number);
const y = e => (e.up[UPS.indexOf(U)] < e.dn[DN.indexOf(D)] ? 1 : 0);
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const FEATS = {
  touches: e => Math.log(e.touches), age: e => Math.log(1 + e.age), highsOnly: e => (e.lows === 0 ? 1 : 0), lowsOnly: e => (e.highs === 0 ? 1 : 0),
  round1: e => e.round1, round2: e => e.round2, vp: e => clip(Math.log(e.vp + 0.05), -3, 2), mtf1: e => e.mtf1, mtf4: e => e.mtf4, lt: e => e.lt,
  tUp: e => (e.trend === 'up' ? 1 : 0), tDown: e => (e.trend === 'down' ? 1 : 0), t4Up: e => (e.trend4 === 'up' ? 1 : 0), t4Down: e => (e.trend4 === 'down' ? 1 : 0),
  ema200: e => clip(e.ema200, -15, 15) / 5, ema50: e => clip(e.ema50, -10, 10) / 5, rsi: e => (e.rsi - 50) / 15, drop8: e => clip(e.drop8, -4, 6) / 2, drop32: e => clip(e.drop32, -8, 12) / 4,
  vol: e => clip(Math.log(e.vol + 0.05), -3, 3), volArr: e => clip(Math.log(e.volArr + 0.05), -3, 3), width: e => clip(e.width, 0, 3), atrPct: e => clip(e.atrPct, 0, 2) * 2,
  bRate: e => (e.bounces + 1) / (e.tests + 2) * 2 - 1, tests: e => Math.log(1 + e.tests),
  hs: e => Math.sin(e.hour / 24 * 2 * Math.PI), hc: e => Math.cos(e.hour / 24 * 2 * Math.PI),
};
const only = process.env.FEATS ? process.env.FEATS.split(',') : Object.keys(FEATS);
const names = only;
const X = E.map(e => names.map(n => FEATS[n](e))), Y = E.map(y);
const tr = [], te = [];
E.forEach((e, i) => (e.time < CUT ? tr : te).push(i));
// standardisation sur l'entraînement
const mu = names.map((_, k) => tr.reduce((s, i) => s + X[i][k], 0) / tr.length);
const sd = names.map((_, k) => Math.sqrt(tr.reduce((s, i) => s + (X[i][k] - mu[k]) ** 2, 0) / tr.length) || 1);
const Z = X.map(r => r.map((v, k) => (v - mu[k]) / sd[k]));
function fit(idx, lambda = +process.env.L2 || 1, iters = 600, lr = 0.5) {
  let w = new Array(names.length).fill(0), b = 0;
  for (let it = 0; it < iters; it++) {
    const g = new Array(names.length).fill(0); let gb = 0;
    for (const i of idx) { const p = 1 / (1 + Math.exp(-(b + w.reduce((s, wk, k) => s + wk * Z[i][k], 0)))); const d = p - Y[i]; gb += d; for (let k = 0; k < w.length; k++) g[k] += d * Z[i][k]; }
    for (let k = 0; k < w.length; k++) w[k] -= lr * (g[k] / idx.length + lambda * w[k] / idx.length);
    b -= lr * gb / idx.length;
  }
  return { w, b };
}
const pred = (m, i) => 1 / (1 + Math.exp(-(m.b + m.w.reduce((s, wk, k) => s + wk * Z[i][k], 0))));
function auc(idx, m) {
  const xs = idx.map(i => [pred(m, i), Y[i]]).sort((a, b) => a[0] - b[0]);
  let pos = 0, neg = 0, sum = 0; xs.forEach(([, yy], r) => { if (yy) { pos++; sum += r + 1; } else neg++; });
  return (sum - pos * (pos + 1) / 2) / (pos * neg);
}
const m = fit(tr);
const rate = idx => (100 * idx.filter(i => Y[i]).length / idx.length).toFixed(1);
const topRate = (idx, q) => { const s = idx.slice().sort((a, b) => pred(m, b) - pred(m, a)); return rate(s.slice(0, Math.max(1, Math.floor(s.length * q)))); };
console.log(`cible +${U} % avant −${D} % · CUT ${new Date(CUT * 1000).toISOString().slice(0, 10)} · entraînement ${tr.length} · test ${te.length}`);
console.log(`AUC entraînement ${auc(tr, m).toFixed(3)} · test ${auc(te, m).toFixed(3)}`);
console.log(`taux de gain test : tous ${rate(te)} % · top 50 % ${topRate(te, 0.5)} · top 30 % ${topRate(te, 0.3)} · top 15 % ${topRate(te, 0.15)} · top 5 % ${topRate(te, 0.05)}`);
console.log(`taux de gain entraînement : tous ${rate(tr)} % · top 30 % ${topRate(tr, 0.3)}`);
if (!process.env.QUIET) names.map((n, k) => [n, m.w[k]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).forEach(([n, w]) => console.log('  ' + n.padEnd(10) + (w > 0 ? '+' : '') + w.toFixed(3)));
// calibration test par déciles de proba
if (!process.env.QUIET) {
  const s = te.slice().sort((a, b) => pred(m, a) - pred(m, b));
  const out = [];
  for (let q = 0; q < 5; q++) { const g = s.slice(Math.floor(q * s.length / 5), Math.floor((q + 1) * s.length / 5)); out.push(`${(100 * g.reduce((a, i) => a + pred(m, i), 0) / g.length).toFixed(0)}→${rate(g)}`); }
  console.log('calibration test (prédit → réel, par quintile) : ' + out.join(' · '));
}
module.exports = { m, names, mu, sd };
