// Calibration de la « chance de gain » de l'app : probabilité annoncée (winStats) vs résultat réel (+2 % avant −3 %)
const fs = require('fs');
const L = require('/home/user/Trade/levels.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).filter(e => !e.ctl && e.done);
const cs = { BTCUSDT: JSON.parse(fs.readFileSync(D + 'BTCUSDT15m.json')), ETHUSDT: JSON.parse(fs.readFileSync(D + 'ETHUSDT15m.json')) };
const s = { lookback: 500, stopPct: 3, confirm: 'none' };
const H = 400;
const rows = [];
for (const e of E) {
  const c = cs[e.sym], level = { top: e.entry, bottom: e.bottom };
  const target = e.entry * 1.02 / 0.998;
  const w = L.winStats(c, level, target, s, e.j - 1);
  // résultat réel avec les mêmes règles que winStats (objectif, stop 3 %, ou clôture sous la zone)
  let res = null;
  if (c[e.j].close < level.bottom) res = 0;
  for (let k = e.j + 1, last = Math.min(c.length - 1, e.j + 300); k <= last && res == null; k++) {
    if (c[k].low <= e.entry * 0.97) res = 0; else if (c[k].high >= target) res = 1; else if (c[k].close < level.bottom) res = 0;
  }
  if (res == null) continue;
  rows.push({ p: w.prob, cases: w.cases, wins: w.wins, y: res });
}
const base = rows.reduce((s, r) => s + r.y, 0) / rows.length;
console.log('événements', rows.length, '· taux réel moyen', (100 * base).toFixed(1), '%');
const show = (name, f) => {
  console.log('\n' + name);
  for (const [lo, hi] of [[0, 35], [35, 45], [45, 55], [55, 65], [65, 75], [75, 101]]) {
    const g = rows.filter(r => f(r) >= lo && f(r) < hi);
    if (g.length) console.log(`  annoncé ${String(lo).padStart(2)}–${hi} % : n=${String(g.length).padStart(5)} · annoncé moyen ${(g.reduce((s, r) => s + f(r), 0) / g.length).toFixed(1)} % · réel ${(100 * g.reduce((s, r) => s + r.y, 0) / g.length).toFixed(1)} %`);
  }
  const brier = rows.reduce((s, r) => s + (f(r) / 100 - r.y) ** 2, 0) / rows.length;
  console.log(`  score de Brier ${brier.toFixed(4)} (plus bas = mieux ; prédire toujours la moyenne : ${(base * (1 - base)).toFixed(4)})`);
};
show('Actuel : (gains + 1) / (cas + 2)', r => r.p);
for (const k of [5, 10, 20, 40]) show(`Ramené vers ${(100 * base).toFixed(0)} % avec un poids de ${k} cas`, r => 100 * (r.wins + k * base) / (r.cases + k));
show('Toujours la moyenne', () => 100 * base);
