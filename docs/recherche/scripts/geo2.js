// Sans stop : P(atteindre +a % en T bougies) vs formule de réflexion 2(1 − Φ(a / (c·ATR%·√T)))
const E = require('./events.json').filter(e => e.done && !e.ctl);
const TH = [0.5, 1, 1.5, 2, 3, 5];
const Phi = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const inf = v => v == null ? Infinity : v;
for (const c of [0.6, 0.7, 0.8, 0.9]) {
  let brier = 0, n = 0; const out = [];
  for (const T of [100, 300]) for (const ia of [1, 2, 3, 4]) {
    let w = 0, m = 0, pe = 0;
    for (const e of E) { const hit = inf(e.up[ia]) <= T ? 1 : 0; const p = 2 * (1 - Phi(TH[ia] / (c * e.atrPct * Math.sqrt(T)))); m++; w += hit; pe += p; brier += (p - hit) ** 2; n++; }
    out.push(`+${TH[ia]}%/${T}b réel ${(100*w/m).toFixed(0)} prévu ${(100*pe/m).toFixed(0)}`);
  }
  console.log(`c=${c} Brier ${(brier/n).toFixed(4)} | ` + out.join(' · '));
}
