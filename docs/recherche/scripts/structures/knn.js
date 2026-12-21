// « Structures qui se répètent » : pour chaque moment, on cherche dans le passé les 50 formes de prix les plus proches
// (24 rendements 4h sur 4 jours + 14 rendements jour), normalisées, et on prédit la revente +2 % en 7 j.
// Appris uniquement sur le passé (BTC + ETH), testé de 2023 à 2026.
const L = require('./lib');
const A = ['BTC', 'ETH'].map(s => { const c = L.load(s); return { s, c, o: L.outcomes(c) }; });
const STEP = 12;
function vec(c, i) {
  if (i < 24 * 15) return null;
  const v = [];
  for (let k = 24; k >= 1; k--) v.push(Math.log(c[i - 4 * (k - 1)].close / c[i - 4 * k].close));
  const d = []; for (let k = 14; k >= 1; k--) d.push(Math.log(c[i - 24 * (k - 1)].close / c[i - 24 * k].close));
  const z = a => { const m = a.reduce((x, y) => x + y, 0) / a.length, sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) || 1e-9; return a.map(x => (x - m) / sd); };
  return Float32Array.from(z(v).concat(z(d)));
}
const pts = [];
for (const a of A) for (let i = 24 * 15; i < a.c.length - 1; i += STEP) { if (!a.o.valid[i]) continue; const v = vec(a.c, i); pts.push({ t: a.c[i].time, s: a.s, v, y: a.o.hit7[i], i }); }
pts.sort((p, q) => p.t - q.t);
const K = 50, res = [];
for (let q = 0; q < pts.length; q++) {
  const p = pts[q]; if (p.t < L.SPLIT) continue;
  const best = []; // [dist, y]
  for (let r = 0; r < q; r++) {
    const o = pts[r]; if (o.t + 8 * 86400 > p.t) break; // issue connue (7 j) avant p
    let d = 0; for (let k = 0; k < 38; k++) { const e = p.v[k] - o.v[k]; d += e * e; }
    if (best.length < K) { best.push([d, o.y]); if (best.length === K) best.sort((a, b) => b[0] - a[0]); }
    else if (d < best[0][0]) { best[0] = [d, o.y]; best.sort((a, b) => b[0] - a[0]); }
  }
  const pred = best.reduce((s, x) => s + x[1], 0) / best.length;
  res.push({ s: p.s, t: p.t, pred, y: p.y });
}
function auc(r) { const s = r.slice().sort((a, b) => a.pred - b.pred); let rank = 0, pos = 0, sum = 0; s.forEach((x, k) => { if (x.y) { pos++; sum += k + 1; } }); const neg = s.length - pos; return (sum - pos * (pos + 1) / 2) / (pos * neg); }
for (const s of ['BTC', 'ETH', 'tous']) {
  const r = res.filter(x => s === 'tous' || x.s === s);
  const base = r.reduce((a, x) => a + x.y, 0) / r.length;
  const srt = r.slice().sort((a, b) => a.pred - b.pred), dec = k => srt.slice(Math.floor(k * srt.length / 5), Math.floor((k + 1) * srt.length / 5));
  console.log(s, 'n', r.length, 'base', (base * 100).toFixed(1) + ' %', 'AUC', auc(r).toFixed(3), '| quintiles de prédiction → revente réelle :', [0, 1, 2, 3, 4].map(k => { const d = dec(k); return (100 * d.reduce((a, x) => a + x.y, 0) / d.length).toFixed(1) + ' %'; }).join(' · '));
}
