const B = require('./lib.js');
const Xs = ['BTCUSDT', 'ETHUSDT'].map(B.load);
const V = { 'classique (−2 %, +2 %, 3 parts)': {}, 'actuel app (P1 +5 % hors cycle)': { topGain: 5 } };
for (const m of [2, 3]) for (const g of [0, 0.5, 1, 1.5, 2]) V[`panier ≥${m} : tout à moyen +${g} %`] = { bag: { m, g } };
for (const g of [0.5, 1]) { V[`panier ≥3 +${g} %, tailles 1:1.5:2`] = { bag: { m: 3, g }, w: [1, 1.5, 2] }; V[`panier ≥3 +${g} %, 4 parts`] = { bag: { m: 4, g }, w: [1, 1, 1, 1] }; V[`panier ≥2 +${g} %, 4 parts`] = { bag: { m: 2, g }, w: [1, 1, 1, 1] }; }
for (const g of [0.5, 1]) for (const st of [[2, 3, 4], [2, 2, 4], [2, 4, 6]]) V[`panier ≥2 +${g} %, écarts ${st.join('/')}`] = { bag: { m: 2, g }, steps: st };
B.print(B.evaluate(Xs, V, 'classique (−2 %, +2 %, 3 parts)'));
