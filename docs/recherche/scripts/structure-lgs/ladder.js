// Les structures trouvées, ajoutées au filtre score ≥ 80 % (walk-forward) des paliers : est-ce que ça aide ?
const lib = require('../blocage/lib.js'), Lad = require('../../../../ladder.js');
const Phi = Lad.normCdf, sig = z => 1 / (1 + Math.exp(-z));
const up = (1.02 / 0.998001 - 1) * 100;
const lrf = v24 => { const r = Math.min(0.999, Math.max(0.001, 2 * (1 - Phi(up / (0.85 * v24 * Math.sqrt(168)))))); return Math.log(r / (1 - r)); };
const feat = f => [lrf(f.vol24), f.tr200 / 100, Math.log(Math.max(0.1, f.vold)), f.btc50 / 100];
const models = Lad.MODEL_WF.map(m => ({ t: m.from, w: m.w }));
const Xs = ['BTCUSDT', 'ETHUSDT'].map(lib.load), btc = Xs[0];
function scoreAt(X, i, price) {
  const m = models.filter(m => m.t <= X.h[i].time).pop(); if (!m) return null;
  const tr200 = (price / X.h[i - 1].close) * (1 + X.tr200[i] / 100) * 100 - 100, b50 = btc.tr50[i];
  if (!Number.isFinite(tr200) || !Number.isFinite(X.vd[i]) || !Number.isFinite(b50)) return null;
  const x = feat({ vol24: X.vol24[i], tr200, vold: X.vd[i], btc50: b50 });
  return 100 * sig(m.w[0] + x.reduce((a, v, k) => a + v * m.w[k + 1], 0));
}
// variables supplémentaires (connues avant la bougie i)
for (const X of Xs) {
  const h = X.h, n = X.n; X.atr24 = new Float64Array(n); X.atr720 = new Float64Array(n); X.r24 = new Float64Array(n); X.r72 = new Float64Array(n); X.wd = new Int8Array(n);
  let s24 = 0, s720 = 0; const r = h.map(c => c.high / c.low - 1);
  for (let i = 0; i < n; i++) { s24 += r[i]; s720 += r[i]; if (i >= 24) s24 -= r[i - 24]; if (i >= 720) s720 -= r[i - 720]; X.atr24[i + 1 < n ? i + 1 : i] = s24 / 24; X.atr720[i + 1 < n ? i + 1 : i] = s720 / 720; }
  for (let i = 73; i < n; i++) { X.r24[i] = h[i - 1].close / h[i - 25].close - 1; X.r72[i] = h[i - 1].close / h[i - 73].close - 1; X.wd[i] = new Date(h[i].time * 1000).getUTCDay(); }
}
const { onHourly } = require('./structure');
for (const X of Xs) { X.S = { 1: onHourly(X.h, 1), 4: onHourly(X.h, 4), 24: onHourly(X.h, 24) }; }
const T0 = Date.UTC(2024, 6, 1) / 1000;
const sc = (th, p1 = 2) => (X, i) => { const s = scoreAt(X, i, X.hi24[i] * (1 - p1 / 100)); return s == null || s >= th; };
const and = (a, b) => (X, i) => a(X, i) && b(X, i);
const S80 = sc(80);
const V = { 'classique (sans filtre)': {}, 'score ≥ 80 (actuel)': { startOk: S80 } };
for (const tf of [1, 4, 24]) {
  const lab = tf === 24 ? '1D' : tf + 'h';
  V[`score ≥ 80 + structure ${lab} haussière`] = { startOk: and(S80, (X, i) => X.S[tf].dir[i - 1] === 1) };
  V[`score ≥ 80 + structure ${lab} pas baissière`] = { startOk: and(S80, (X, i) => X.S[tf].dir[i - 1] !== -1) };
  V[`structure ${lab} haussière seule (sans score)`] = { startOk: (X, i) => X.S[tf].dir[i - 1] === 1 };
  // P1 sur la Structure Low si elle est entre −1 % et −6 % sous le plus haut 24 h, sinon −2 %
  const p1 = (X, i) => { const lo = X.S[tf].lo[i - 1], d = (1 - lo / X.hi24[i]) * 100; return Number.isFinite(d) && d >= 1 && d <= 6 ? d : 2; };
  V[`score ≥ 80, P1 sur la Structure Low ${lab}`] = { stepFn: (X, i, n) => (n === 1 ? p1(X, i) : 2), startOk: (X, i) => { const s = scoreAt(X, i, X.hi24[i] * (1 - p1(X, i) / 100)); return s == null || s >= 80; } };
}
lib.print(lib.evaluate(Xs, V, 'score ≥ 80 (actuel)', T0));
