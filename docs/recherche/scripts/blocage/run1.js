const B = require('./lib.js');
const Xs = ['BTCUSDT', 'ETHUSDT'].map(B.load);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const V = {
  'classique (−2 %, +2 %, 3 parts)': {},
  'actuel app (P1 +5 % hors cycle)': { topGain: 5 },
};
for (const s of [1.5, 2.5, 3, 4]) V[`écart fixe ${s} %`] = { steps: [s, s, s] };
for (const st of [[2, 2, 4], [2, 3, 4], [2, 3, 5], [2, 4, 6], [1.5, 3, 5], [3, 3, 5], [2, 4, 8]]) V[`écarts ${st.join('/')}`] = { steps: st };
for (const m of [1.5, 2, 2.5, 3, 4]) V[`écart = ${m}×agitation 24h`] = { stepFn: (X, i) => clamp(m * X.vol24[i], 1, 8) };
for (const m of [0.5, 0.75, 1, 1.5]) V[`écart = ${m}×volat. 30j`] = { stepFn: (X, i) => clamp(m * (X.vd[i] || 3), 1, 8) };
for (const m of [1, 1.5, 2]) V[`P1 −2 %, suivants ${m}×volat30`] = { stepFn: (X, i, n) => n === 1 ? 2 : clamp(m * (X.vd[i] || 3), 1, 10) };
for (const w of [[1, 1.5, 2], [1, 2, 3], [2, 1, 1], [1, 1, 2]]) V[`tailles ${w.join(':')}`] = { w };
for (const p of [4, 5]) { V[`${p} parts, −2 %`] = { w: Array(p).fill(1) }; V[`${p} parts, −1,5 %`] = { w: Array(p).fill(1), steps: Array(p).fill(1.5) }; }
V['2 parts, −2 %'] = { w: [1, 1] };
for (const x of [-30, -20, -10, 0]) V[`filtre : 50 j > ${x} %`] = { startOk: (X, i) => !(X.tr50[i] < x) };
V['filtre : prix > moy. 200 j'] = { startOk: (X, i) => X.ab200[i] >= 0 };
V['filtre : prix > moy. 50 j'] = { startOk: (X, i) => X.ab50[i] >= 0 };
for (const g of [1.5, 2.5, 3]) V[`gain +${g} %`] = { gain: g };
B.print(B.evaluate(Xs, V, 'classique (−2 %, +2 %, 3 parts)'));
