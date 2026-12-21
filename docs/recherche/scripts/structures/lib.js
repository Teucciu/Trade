// Banc r11 : structures récurrentes BTC/ETH 1h, 2017-2026.
// IS = découverte (2017-08 → 2022-12), OOS = validation (2023-01 → 2026-12).
const fs = require('fs');
const SPLIT = Date.UTC(2023, 0, 1) / 1000;
const TGT = 1.02 * 1.001 / 0.999; // +2 % net après 0,1 % de frais à l'achat et à la vente
function load(sym) {
  const c = JSON.parse(fs.readFileSync((process.env.DATA11 || __dirname + '/data') + `/${sym}USDT1h.json`));
  // trous : on garde tel quel, l'horizon est compté en bougies
  return c;
}
function outcomes(c) {
  const n = c.length, hit7 = new Int8Array(n), hit30 = new Int8Array(n), full = new Int8Array(n), mae7 = new Float32Array(n), tHit = new Float32Array(n), f1 = new Float32Array(n), f4 = new Float32Array(n), f24 = new Float32Array(n), valid = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const p = c[i].close, T = p * TGT;
    let lo = p, h7 = 0, h30 = 0, t = -1;
    const end = Math.min(n - 1, i + 720);
    for (let j = i + 1; j <= end; j++) {
      if (c[j].high >= T) { t = j - i; break; }
      if (c[j].low < lo) lo = c[j].low;
    }
    valid[i] = i + 720 < n ? 1 : 0;
    if (t > 0 && t <= 168) h7 = 1;
    if (t > 0) h30 = 1;
    hit7[i] = h7; hit30[i] = h30; tHit[i] = t;
    // MAE avant la revente (ou dans les 7 jours)
    let lo7 = p; for (let j = i + 1; j <= Math.min(n - 1, i + (t > 0 ? Math.min(t, 168) : 168)); j++) if (c[j].low < lo7) lo7 = c[j].low;
    mae7[i] = lo7 / p - 1;
    full[i] = (t > 0 ? lo : lo) / p - 1 <= -0.0396 ? 1 : 0; // P3 acheté avant la revente de P1 (cycle complet engagé)
    f1[i] = i + 1 < n ? c[i + 1].close / p - 1 : NaN;
    f4[i] = i + 4 < n ? c[i + 4].close / p - 1 : NaN;
    f24[i] = i + 24 < n ? c[i + 24].close / p - 1 : NaN;
  }
  return { hit7, hit30, full, mae7, tHit, f1, f4, f24, valid };
}
// événements dégroupés : après un événement on ignore les `gap` bougies suivantes
function declust(idx, gap = 24) { const out = []; let last = -1e9; for (const i of idx) if (i - last >= gap) { out.push(i); last = i; } return out; }
function stats(idx, o, key = 'hit7') {
  const a = idx.filter(i => o.valid[i]);
  const n = a.length; if (!n) return { n: 0 };
  let s = 0, full = 0, f24 = 0, mae = 0; for (const i of a) { s += o[key][i]; full += o.full[i]; f24 += o.f24[i]; mae += o.mae7[i]; }
  return { n, rate: s / n, full: full / n, f24: f24 / n, mae: mae / n };
}
// z du taux par rapport au taux de base
const z = (r, n, b) => (r - b) / Math.sqrt(b * (1 - b) / n);
module.exports = { SPLIT, TGT, load, outcomes, declust, stats, z };
