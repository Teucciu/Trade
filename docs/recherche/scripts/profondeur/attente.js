// Écrit ../../../../patience.js : attendre une chance vers 80 % ou acheter dès 75 %, sur 12 mois (moyenne des seuils voisins, moteur de l'app).
// node attente.js, après chances.js (fichiers e-*.json ; DATA = dossier contenant data9/)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../../../../'), R = require(root + 'rebound.js'), L = require(root + 'ladder.js'), GR = require(root + 'model.js').gr;
const D = 86400, N = 365, STEP = 5, G = { now: [74, 75, 76], wait: [79, 80, 81] }, S = { BTCUSDT: 'BTC', ETHUSDT: 'ETH' }, E = process.env.E || './', from = Date.parse('2020-07-01') / 1e3, end = Date.parse('2026-12-17') / 1e3, c = L.normalize({ totalEur: 5500 });
const H = {}, X = {};
for (const s in S) {
  H[s] = JSON.parse(fs.readFileSync((process.env.DATA || './') + 'data9/' + s + '1h.json')).filter(k => k.time >= from);
  X[s] = new Map([0, 1].flatMap(p => JSON.parse(fs.readFileSync(E + `e-${S[s]}-${p}.json`))).map(r => [r[0], { open: r[1], curve: r[2].map((q, i) => R.deep(q, GR[i])) }]));
}
const markets = th => Object.keys(S).map(s => {
  const lv = new Float64Array(H[s].length).fill(NaN), nx = lv.slice();
  H[s].forEach((k, i) => { const f = X[s].get(k.time), a = f && R.zone(f, th - 5), z = a && R.zone(f, th, a.drop); if (a) nx[i] = a.price; if (z) lv[i] = z.price; });
  lv.next = nx; return { sym: s, h1: H[s], lv };
});
const runs = {};
for (const k in G) runs[k] = G[k].map(th => {
  const ms = markets(th), out = [];
  for (let a = from; a + N * D <= end; a += 7 * D) {
    const v = new Array(N + 1).fill(0);
    for (const q of R.account(ms.map(m => ({ ...m, h1: m.h1.filter(x => x.time < a + N * D) })), c, a).equity) v[Math.min(N, Math.floor((q.time - a) / D) + 1)] = q.value - c.totalEur;
    out.push(v);
  }
  return out;
});
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, n = runs.now[0].length, days = Array.from({ length: N / STEP + 1 }, (_, i) => i * STEP);
const out = { capital: 5500, step: STEP, n, wait: {}, now: {} };
for (const k in G) { out[k].curve = days.map(d => Math.round(mean(runs[k].flatMap(r => r.map(v => v[d]))))); out[k].lose = Math.round(100 * mean(runs[k].flatMap(r => r.map(v => +(v[N] < 0))))); }
const at = (k, i) => mean(runs[k].map(r => r[i][N]));
out.better = Math.round(100 * mean(runs.now[0].map((_, i) => +(at('wait', i) > at('now', i)))));
fs.writeFileSync(root + 'patience.js', '/* Attendre vers 80 % ou acheter vers 75 %, sur 12 mois : calculé par docs/recherche/scripts/profondeur/attente.js (ne pas modifier à la main). */\n(function (root, p) { if (typeof module !== \'undefined\' && module.exports) module.exports = p; else root.Patience = p; })(typeof window !== \'undefined\' ? window : globalThis,\n' + JSON.stringify(out) + ');\n');
console.log(JSON.stringify(out));
