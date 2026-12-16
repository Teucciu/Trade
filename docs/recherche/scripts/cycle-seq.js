// Stratégie jouée en continu (1h, juil. 2024 → déc. 2026), 5 500 € / 3 paliers par actif, 1er palier acheté seulement si score ≥ seuil.
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/';
const E = require('./cycles.json') /* produit par cycle-cycles.js */;
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const lab = e => (e.closeH != null && e.closeH <= 168 ? 1 : e.avail >= 168 ? 0 : null);
const rows = E.filter(e => lab(e) != null && e.avail >= 720);
const up = (1.02 / 0.998001 - 1) * 100;
const lrv = v => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * v * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const X = f => [lrv(f.vol24), f.tr200 / 100, Math.log(f.vold), f.btc50 / 100];
const sig = z => 1 / (1 + Math.exp(-z));
function train(Xs, y, l2 = 0.02) { const n = Xs[0].length; let w = new Array(n + 1).fill(0); for (let it = 0; it < 3000; it++) { const g = new Array(n + 1).fill(0); Xs.forEach((x, i) => { const r = sig(w[0] + x.reduce((a, v, k) => a + v * w[k + 1], 0)) - y[i]; g[0] += r; x.forEach((v, k) => g[k + 1] += r * v); }); w = w.map((v, k) => v - 0.5 * (g[k] / Xs.length + (k ? l2 * v : 0))); } return w; }
const T0 = Date.UTC(2024, 6, 1) / 1000, HALF = 182.5 * 86400, W = [];
for (let t = T0; t < E.at(-1).t; t += HALF) { const trn = rows.filter(e => e.t < t - 30 * 86400); W.push({ t, w: train(trn.map(e => X(e.f)), trn.map(lab)) }); }
const WF = process.env.FINAL ? process.env.FINAL.split(",").map(Number) : null;
const wAt = t => WF || W.filter(x => x.t <= t).at(-1).w;
const FEE = 0.001, TR = 5500 / 3, STEP = 0.02, tgt = e => e * 1.02 / (1 - FEE) ** 2;
const bd = JSON.parse(fs.readFileSync(D + 'data8/BTCUSDT1d.json'));
const dayIdx = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].time + 86400 <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
function feat(h, d, k, price, h24) {
  const di = dayIdx(d, h[k].time), cl = h.slice(k - 24, k);
  const vol24 = cl.reduce((a, c) => a + (c.high - c.low) / c.close, 0) / 24 * 100;
  const rets = []; for (let i = di - 29; i <= di; i++) rets.push(Math.log(d[i].close / d[i - 1].close));
  const m = rets.reduce((a, x) => a + x, 0) / 30, vold = Math.sqrt(rets.reduce((a, x) => a + (x - m) ** 2, 0) / 29) * 100;
  const bdi = dayIdx(bd, h[k].time);
  return { vol24, vold, tr200: (price / d[di - 199].close - 1) * 100, btc50: (bd[bdi].close / bd[bdi - 49].close - 1) * 100 };
}
const out = {};
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json')), d = JSON.parse(fs.readFileSync(D + 'data8/' + sym + '1d.json'));
  const k0 = h.findIndex(c => c.time >= T0);
  for (const gate of (process.env.G || "0,70,75,80,85").split(",").map(Number)) {
    let held = [], sells = 0, realized = 0, worst = 0, cycles = 0, skipped = 0, lastSkip = -1;
    for (let k = k0; k < h.length; k++) {
      const c = h[k];
      held = held.filter(t => { if (t.j < k && c.high >= tgt(t.e)) { sells++; realized += TR * (1 - FEE) / t.e * tgt(t.e) * (1 - FEE) - TR; return false; } return true; });
      if (!held.length) {
        let h24 = 0; for (let i = k - 24; i < k; i++) h24 = Math.max(h24, h[i].high);
        const lvl = h24 * (1 - STEP);
        if (c.low <= lvl) {
          const p = Math.min(c.open, lvl);
          const s = gate ? 100 * sig(wAt(c.time).reduce((a, v, i) => a + v * (i ? X(feat(h, d, k, p, h24))[i - 1] : 1), 0)) : 100;
          if (s >= gate) { held.push({ e: p, j: k }); cycles++; } else if (k - lastSkip > 24) { skipped++; lastSkip = k; }
        }
      }
      while (held.length && held.length < 3) { const l = Math.min(...held.map(t => t.e)) * (1 - STEP); if (c.low > l) break; held.push({ e: Math.min(c.open, l), j: k }); }
      const lat = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0);
      worst = Math.min(worst, lat);
    }
    const last = h.at(-1).close, latent = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * last * (1 - FEE) - TR, 0);
    const months = (h.length - k0) / 24 / 30.4;
    (out[gate] = out[gate] || {})[sym] = { sells, perMonth: sells / months, realized, latent, total: realized + latent, worst, held: held.length, cycles, skipped };
  }
}
const f0 = x => Math.round(x).toLocaleString('fr-FR');
const bh = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) { const h = JSON.parse(fs.readFileSync(D + 'data9/' + s + '1h.json')); const k0 = h.findIndex(c => c.time >= T0); bh[s] = 5500 * (h.at(-1).close / h[k0].close - 1); }
console.log(`Acheter et garder (juil. 2024 → déc. 2026, 5 500 €) : BTC ${f0(bh.BTCUSDT)} € · ETH ${f0(bh.ETHUSDT)} €`);
for (const [g, o] of Object.entries(out)) {
  const L = s => `${s.slice(0, 3)} ${o[s].sells} ventes (${o[s].perMonth.toFixed(1)}/mois) réalisé ${f0(o[s].realized)} € latent ${f0(o[s].latent)} € = ${f0(o[s].total)} € · pire latent ${f0(o[s].worst)} €`;
  console.log(`${g === '0' ? 'sans filtre    ' : 'score ≥ ' + g + ' %    '} | ${L('BTCUSDT')} | ${L('ETHUSDT')} | total ${f0(o.BTCUSDT.total + o.ETHUSDT.total)} €`);
}
