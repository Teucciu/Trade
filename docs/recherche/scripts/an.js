const fs = require('fs');
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).map(e => Object.assign(e, { up: e.up.map(v => (v == null ? Infinity : v)), dn: e.dn.map(v => (v == null ? Infinity : v)) }));
const ts = E.map(e => e.time).sort((a, b) => a - b);
const CUT = ts[Math.floor(ts.length * 0.62)]; // ~8 mois d'entraînement, ~5 mois de test
const UPS = [0.5, 1, 1.5, 2, 3, 5], DN = [0.5, 1, 1.5, 2, 3, 5];
const win = (e, u, d) => e.up[UPS.indexOf(u)] < e.dn[DN.indexOf(d)];
const M = [['±1 %', 1, 1], ['±1,5 %', 1.5, 1.5], ['+2 % / −3 %', 2, 3], ['+3 % / −3 %', 3, 3]];
const rate = (xs, u, d) => { const v = xs.filter(e => e.done); return v.length ? (100 * v.filter(e => win(e, u, d)).length / v.length) : NaN; };
function row(name, xs) {
  const tr = xs.filter(e => e.time < CUT), te = xs.filter(e => e.time >= CUT);
  return name.padEnd(34) + String(xs.length).padStart(6) + '  ' + M.map(([, u, d]) => `${rate(tr, u, d).toFixed(1).padStart(5)}/${rate(te, u, d).toFixed(1).padStart(5)}`).join('  ');
}
console.log('CUT', new Date(CUT * 1000).toISOString().slice(0, 10));
console.log(''.padEnd(34) + '     n  ' + M.map(m => m[0].padEnd(11)).join('  ') + '   (entraînement/test)');
const ev = E.filter(e => !e.ctl), ct = E.filter(e => e.ctl);
console.log(row('Témoins (niveaux au hasard)', ct));
console.log(row('Tous supports', ev));
const groups = {
  'touches 2': e => e.touches === 2, 'touches 3': e => e.touches === 3, 'touches 4-5': e => e.touches >= 4 && e.touches <= 5, 'touches 6+': e => e.touches >= 6,
  'rebonds passés 0 test': e => e.tests === 0, 'taux rebond < 40%': e => e.tests >= 2 && e.bounces / e.tests < 0.4, 'taux rebond ≥ 60%': e => e.tests >= 2 && e.bounces / e.tests >= 0.6,
  'âge < 50 bougies': e => e.age < 50, 'âge 50-200': e => e.age >= 50 && e.age < 200, 'âge ≥ 200': e => e.age >= 200,
  'rôle inversé (hauts+bas)': e => e.highs > 0 && e.lows > 0, 'seulement des bas': e => e.highs === 0, 'seulement des hauts': e => e.lows === 0,
  'chiffre rond (gros)': e => e.round1, 'chiffre rond (moyen)': e => e.round2 && !e.round1, 'pas de chiffre rond': e => !e.round2 && !e.round1,
  'volume profile ≥ 1,5': e => e.vp >= 1.5, 'volume profile < 0,8': e => e.vp < 0.8,
  'niveau 1h aussi': e => e.mtf1, 'niveau 4h aussi': e => e.mtf4, '1h et 4h': e => e.mtf1 && e.mtf4, 'aucun niveau 1h/4h': e => !e.mtf1 && !e.mtf4,
  'long terme': e => e.lt,
  'tendance 15m up': e => e.trend === 'up', 'tendance 15m range': e => e.trend === 'range', 'tendance 15m down': e => e.trend === 'down',
  'tendance 4h up': e => e.trend4 === 'up', 'tendance 4h range': e => e.trend4 === 'range', 'tendance 4h down': e => e.trend4 === 'down',
  'RSI < 30': e => e.rsi < 30, 'RSI 30-45': e => e.rsi >= 30 && e.rsi < 45, 'RSI ≥ 45': e => e.rsi >= 45,
  'chute 8 bougies > 3 ATR': e => e.drop8 > 3, 'chute 8 < 1 ATR': e => e.drop8 < 1,
  'volume arrivée ≥ 2× moy': e => e.volArr >= 2, 'volume arrivée < 1×': e => e.volArr < 1,
  'zone large (>1 ATR)': e => e.width > 1, 'zone étroite (<0,6 ATR)': e => e.width < 0.6,
  'prix > EMA200': e => e.ema200 > 0, 'prix < EMA200 −5 ATR': e => e.ema200 < -5,
  'volatilité haute (ATR>0,5%)': e => e.atrPct > 0.5, 'volatilité basse (ATR<0,25%)': e => e.atrPct < 0.25,
};
for (const [k, f] of Object.entries(groups)) console.log(row(k, ev.filter(f)));
console.log('--- témoins, mêmes filtres de contexte ---');
for (const k of ['chiffre rond (gros)', 'volume profile ≥ 1,5', 'niveau 4h aussi', 'long terme', 'tendance 4h down', 'tendance 4h up', 'RSI < 30', 'chute 8 bougies > 3 ATR', 'volume arrivée ≥ 2× moy'])
  console.log(row('T: ' + k, ct.filter(groups[k])));
