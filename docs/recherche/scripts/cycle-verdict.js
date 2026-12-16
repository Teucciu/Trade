// Walk-forward (modèle « crash1 », entraîné uniquement sur le passé) → verdict des cycles 3 paliers selon le score annoncé
const E = require('./cycles.json') /* produit par cycle-cycles.js */;
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const H = 168, lab = e => (e.closeH != null && e.closeH <= H ? 1 : e.avail >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null && e.avail >= 720);
const up = (1.02 / 0.998001 - 1) * 100;
const lr = e => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * e.f.vol24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const X = e => [lr(e), e.f.tr200 / 100, Math.log(e.f.vold), e.f.btc50 / 100];
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const pr = (w, x) => sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0));
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400, R = [];
for (let t = T0; t < E.at(-1).t; t += HALF) {
  const trn = rows.filter(e => e.t < t - 30 * 86400), tst = E.filter(e => e.t >= t && e.t < t + HALF && e.avail >= 24 * 7);
  const w = train(trn.map(X), trn.map(lab));
  tst.forEach(e => { e.score = 100 * pr(w, X(e)); R.push(e); });
}
require('fs').writeFileSync('verdict.json', JSON.stringify(R));
const f0 = x => Math.round(x).toLocaleString('fr-FR');
const pc = (g, f) => g.length ? Math.round(100 * g.filter(f).length / g.length) + ' %' : '-';
const closed = (e, d) => e.closeH != null && e.closeH <= d * 24;
function table(g, title) {
  const full = g.filter(e => e.avail >= 720);
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
  const ch = g.filter(e => e.closeH != null).map(e => e.closeH / 24);
  console.log(`\n== ${title} : ${g.length} moments (${g.filter(e => e.sym === 'BTCUSDT').length} BTC, ${g.filter(e => e.sym === 'ETHUSDT').length} ETH) ==`);
  console.log(`  revendu avec le 1er palier seul : ${pc(g, e => e.maxHeld === 1)} · a eu besoin du 2e (lissage) : ${pc(g, e => e.maxHeld === 2)} · les 3 achetés : ${pc(g, e => e.maxHeld === 3)}`);
  console.log(`  cycle entièrement revendu en gain : ≤ 1 j ${pc(g, e => closed(e, 1))} · ≤ 3 j ${pc(g, e => closed(e, 3))} · ≤ 7 j ${pc(g, e => closed(e, 7))} · ≤ 30 j ${pc(full, e => closed(e, 30))} · durée médiane ${med(ch).toFixed(1)} j`);
  for (const m of [2, 3]) { const s = g.filter(e => e.maxHeld === m); console.log(`  quand ${m} paliers achetés : revendus ≤ 7 j ${pc(s, e => closed(e, 7))} · ≤ 30 j ${pc(s.filter(e => e.avail >= 720), e => closed(e, 30))}`); }
  const stuck = full.filter(e => !closed(e, 30));
  console.log(`  crash (toujours pas revendu après 30 j) : ${pc(full, e => !closed(e, 30))} · baisse max moyenne de ces cas ${(stuck.reduce((a, e) => a + e.mae, 0) / (stuck.length || 1)).toFixed(1)} % sous le 1er achat · latent à 30 j ${stuck.length ? f0(stuck.reduce((a, e) => a + e.lat[30], 0) / stuck.length) : '-'} €`);
  const won = g.filter(e => closed(e, 7));
  console.log(`  gain moyen d'un cycle revendu ≤ 7 j : +${(won.reduce((a, e) => a + e.realized, 0) / (won.length || 1)).toFixed(0)} € (${(won.reduce((a, e) => a + e.sells, 0) / (won.length || 1)).toFixed(1)} ventes)`);
  const at30 = full.map(e => e.closeH != null && e.closeH <= 720 ? e.realized : e.lat[30]);
  console.log(`  résultat moyen à 30 j (réalisé, ou latent si bloqué) : ${f0(at30.reduce((a, x) => a + x, 0) / (at30.length || 1))} € par cycle · pire ${f0(Math.min(...at30))} €`);
}
console.log('Période testée (le modèle ne voit jamais la suite) : juil. 2024 → déc. 2026');
table(R.filter(e => e.score >= 80), 'Score annoncé 80-100 %');
table(R.filter(e => e.score >= 70 && e.score < 80), 'Score 70-80 %');
table(R.filter(e => e.score < 70), 'Score < 70 %');
for (const y of [2024, 2025, 2026]) table(R.filter(e => e.score >= 80 && e.year === y), `Score 80-100 %, année ${y}`);
