// Calibration v2 : règles de la strategy (stop 3 %, pas de sortie sur clôture sous la zone), taux de base = tous les supports récents
const fs = require('fs');
const L = require('/home/user/Trade/levels.js'), Z = require('/home/user/Trade/zones.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).filter(e => !e.ctl && e.done);
const cs = { BTCUSDT: JSON.parse(fs.readFileSync(D + 'BTCUSDT15m.json')), ETHUSDT: JSON.parse(fs.readFileSync(D + 'ETHUSDT15m.json')) };
const STOP = 0.03, UP = 1.02 / 0.998, H = 300;
// arrivée à j sur une zone → 1 gain, 0 perte, null indécis (stop seulement, comme le backtest avec stop)
function outcome(c, j, top, end) {
  const target = top * UP, stop = top * (1 - STOP);
  for (let k = j, last = Math.min(end, j + H); k <= last; k++) {
    if (c[k].low <= stop) return 0;
    if (k > j && c[k].high >= target) return 1;
  }
  return j + H <= end ? 0 : null; // horizon dépassé sans conclusion : compté perdu (capital bloqué)
}
// historique d'une zone : arrivées passées (bougies ≤ end)
function history(c, z, end, lookback) {
  let cases = 0, wins = 0;
  for (let j = Math.max(1, end - lookback); j <= end; j++) {
    if (!(c[j].low <= z.top && c[j - 1].low > z.top)) continue;
    const r = outcome(c, j, z.top, end);
    if (r == null) continue;
    cases++; wins += r;
  }
  return { cases, wins };
}
// taux de base : toutes les arrivées sur n'importe quel creux récent (prix touchant un plus bas de pivot), approximé par
// toutes les arrivées sur les supports de l'événement et de ses voisins : on utilise le marché lui-même → arrivées sur
// tous les niveaux trouvés à end
const piv = {}, atr = {};
for (const s of Object.keys(cs)) { piv[s] = L.pivots(cs[s]); atr[s] = Z.atr(cs[s]); }
const rows = [];
let n = 0;
for (const e of E) {
  if (n++ % 3) continue; // 1 événement sur 3 (temps de calcul)
  const c = cs[e.sym], end = e.j - 1;
  const y = outcome(c, e.j, e.entry, c.length - 1);
  if (y == null) continue;
  const own = history(c, { top: e.entry }, end, 500);
  const levels = L.levelsAt(piv[e.sym], end, atr[e.sym][end], { lookback: 500, minTouches: 2, tolerance: 'wide' });
  let pc = 0, pw = 0;
  for (const l of levels) { const h = history(c, l, end, 500); pc += h.cases; pw += h.wins; }
  rows.push({ y, own, pool: pc ? pw / pc : 0.5, pc, time: e.time });
}
const base = rows.reduce((s, r) => s + r.y, 0) / rows.length;
console.log('événements', rows.length, '· taux réel moyen', (100 * base).toFixed(1), '%');
const show = (name, f) => {
  const lines = [];
  for (const [lo, hi] of [[0, 40], [40, 50], [50, 55], [55, 60], [60, 65], [65, 70], [70, 101]]) {
    const g = rows.filter(r => f(r) >= lo && f(r) < hi);
    if (g.length >= 10) lines.push(`${lo}–${hi}: n=${g.length} annoncé ${(g.reduce((s, r) => s + f(r), 0) / g.length).toFixed(0)} → réel ${(100 * g.reduce((s, r) => s + r.y, 0) / g.length).toFixed(0)}`);
  }
  const brier = rows.reduce((s, r) => s + (f(r) / 100 - r.y) ** 2, 0) / rows.length;
  console.log(`\n${name} · Brier ${brier.toFixed(4)}\n  ` + lines.join('\n  '));
};
show('Actuel, règles de la strategy : (gains + 1) / (cas + 2)', r => 100 * (r.own.wins + 1) / (r.own.cases + 2));
show('Taux de base seul (tous les supports récents)', r => 100 * r.pool);
for (const k of [10, 20, 40]) show(`Zone ramenée vers le taux de base, poids ${k}`, r => 100 * (r.own.wins + k * r.pool) / (r.own.cases + k));
show('Constante (moyenne globale, triche : connue après coup)', () => 100 * base);
