// Vérifie que rebound.js calcule les mêmes variables et les mêmes chances que la recherche en Python (parite.json).
// DATA=dossier/ node verif-v24.js
const fs = require('fs'), path = require('path'), R = require(path.join(__dirname, '../../../../rebound.js')), D = process.env.DATA || './', DAY = 86400;
R.MODELS.splice(0, R.MODELS.length, ...require('./modeles-v29.js').m);
const M = require(path.join(__dirname, '../../../../model.js'));
const toDays = a => { const m = new Map(); for (const k of a) { const t = Math.floor(k.time / DAY) * DAY, y = m.get(t); if (!y) m.set(t, Object.assign({}, k, { time: t })); else { y.high = Math.max(y.high, k.high); y.low = Math.min(y.low, k.low); y.close = k.close; y.volume += k.volume; } } return [...m.values()]; };
const W = JSON.parse(fs.readFileSync(D + (process.env.PAR || 'parite.json'))), H = {};
for (const s of ['BTC', 'ETH']) H[s] = JSON.parse(fs.readFileSync(D + 'data9/' + s + 'USDT1h.json'));
const btc = { h1: H.BTC, daily: toDays(H.BTC) };
for (const s of ['BTC', 'ETH']) {
  const w = W[s], at = new Map(w.i.map((i, k) => [i, k])), worst = {}; let dp = 0, n = 0;
  const t0 = Date.now();
  R.each(H[s], toDays(H[s]), s === 'BTC' ? null : btc, (i, f) => {
    if (!f || !at.has(i)) return;
    const k = at.get(i); n++;
    w.k.forEach((name, q) => { const e = Math.abs(f.x[M.fs.indexOf(name)] - w.x[k][q]) / (1 + Math.abs(w.x[k][q])); if (!(e <= (worst[name] || 0))) worst[name] = e; });
    M.gr.forEach((d, q) => { dp = Math.max(dp, Math.abs(R.at(f.x, f.m, d) - R.deep(w.p[k][q], d))); });
  }, w.i[0]);
  console.log(s, n, 'heures ; écart max de la chance :', dp.toFixed(4), 'point ; variables les plus éloignées :', Object.entries(worst).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + v.toExponential(1)).join(', '), Date.now() - t0, 'ms');
}
