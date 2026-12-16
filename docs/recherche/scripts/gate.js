// Filtrer le 1er palier : n'ouvrir une nouvelle série que si les conditions sont bonnes. 3 paliers, écart 2 %, gain 2 %, réf 24 h.
const { evalCfg } = require('./opt.js');
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
function feats(c, j) {
  const p = c[j - 1].close, ago = d => c[j - 1 - d * 24].close;
  let h30 = 0; for (let i = j - 720; i < j; i++) h30 = Math.max(h30, c[i].high);
  let rng = 0; for (let i = j - 24; i < j; i++) rng += (c[i].high - c[i].low) / c[i].close; rng = rng / 24 * 100;
  return { tr14: (p / ago(14) - 1) * 100, tr50: (p / ago(50) - 1) * 100, tr200: (p / ago(200) - 1) * 100, dd30: (p / h30 - 1) * 100, vol24: rng };
}
// modèle C (entraîné 2023-24, H = 7 j) : logit(réflexion), tr200/100, dd30/10
const W = [0.693, 0.583, -0.688, -0.156];
const up = 1.02 / 0.998001 * 100 - 100;
function score(c, j) { const f = feats(c, j); const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * f.vol24 * Math.sqrt(168)))))); const z = W[0] + W[1] * Math.log(r / (1 - r)) + W[2] * f.tr200 / 100 + W[3] * f.dd30 / 10; return 1 / (1 + Math.exp(-z)); }
const gates = {
  'aucun filtre': null,
  'tendance 50 j > 0': (c, j) => feats(c, j).tr50 > 0,
  'tendance 14 j > 0': (c, j) => feats(c, j).tr14 > 0,
  'tendance 200 j < +50 %': (c, j) => feats(c, j).tr200 < 50,
  'tendance 50 j > −10 %': (c, j) => feats(c, j).tr50 > -10,
  'score ≥ 70 %': (c, j) => score(c, j) >= 0.70,
  'score ≥ 75 %': (c, j) => score(c, j) >= 0.75,
  'score ≥ 80 %': (c, j) => score(c, j) >= 0.80,
  'score ≥ 75 % et tendance 50 j > 0': (c, j) => score(c, j) >= 0.75 && feats(c, j).tr50 > 0,
};
const f0 = Math.round;
for (const [name, gate] of Object.entries(gates)) {
  const r = evalCfg({ N: 3, step: 2, gain: 2, refH: 24, gate });
  console.log(name.padEnd(34), `| 2023-24 : ${String(f0(r.train.total)).padStart(6)} € ${String(r.train.sales).padStart(4)} ventes latent ${String(f0(r.train.latent)).padStart(6)} | 2025-26 : ${String(f0(r.test.total)).padStart(6)} € ${String(r.test.sales).padStart(4)} ventes latent ${String(f0(r.test.latent)).padStart(6)} (BTC ${f0(r.test.BTCUSDT)} ETH ${f0(r.test.ETHUSDT)})`);
}
