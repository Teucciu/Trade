// Strategies de l'app sur 13 mois, mois par mois (5 000 € au début de chaque mois), avec/sans tendance de fond
const fs = require('fs');
const SB = require('/home/user/Trade/spot-backtest.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const cache = {};
const load = (s, iv) => cache[s + iv] || (cache[s + iv] = JSON.parse(fs.readFileSync(D + s + iv + '.json')));
const months = [];
for (let m = 0; m < 13; m++) { const a = Date.UTC(2025, 11 + m, 1) / 1000, b = Date.UTC(2025, 12 + m, 1) / 1000; months.push([a, b]); }
function monthRun(sym, iv, strat, a, b) {
  const cs = load(sym, iv);
  let end = cs.length; while (end > 0 && cs[end - 1].time >= b) end--;
  let start = 0; while (start < cs.length && cs[start].time < a) start++;
  if (start >= end) return null;
  return SB.runSpotBacktest(cs.slice(0, end), Object.assign({}, SB.DEFAULT_SPOT, strat), { startIndex: start, capital: 5000 });
}
const B = SB.PRESETS[0], C = SB.PRESETS[1];
const variants = (process.env.V ? JSON.parse(process.env.V) : null) || [
  ['B', B, '15m'], ['B tend.14j', Object.assign({}, B, { trendDays: 14 }), '15m'], ['B tend.28j', Object.assign({}, B, { trendDays: 28 }), '15m'], ['B tend.50j', Object.assign({}, B, { trendDays: 50 }), '15m'],
  ['C', C, '15m'], ['C tend.14j', Object.assign({}, C, { trendDays: 14 }), '15m'], ['C tend.28j', Object.assign({}, C, { trendDays: 28 }), '15m'],
];
const out = {};
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  console.log(`\n${sym} — profit en € par mois (déc. 2025 → déc. 2026), mise 5 000 €`);
  console.log(''.padEnd(13) + months.map(([a]) => new Date(a * 1000).toISOString().slice(2, 7)).map(x => x.padStart(6)).join('') + '   total  mois+  trades');
  for (const [name, st, iv] of variants) {
    const row = months.map(([a, b]) => monthRun(sym, iv, Object.assign({}, st, { interval: iv }), a, b));
    const eur = row.map(r => (r ? 50 * r.stats.returnPct : 0));
    const tot = eur.reduce((s, x) => s + x, 0), pos = eur.filter(x => x > 0).length, n = row.reduce((s, r) => s + (r ? r.stats.trades : 0), 0);
    out[sym + name] = eur;
    console.log(name.padEnd(13) + eur.map(x => Math.round(x).toString().padStart(6)).join('') + Math.round(tot).toString().padStart(8) + String(pos).padStart(6) + String(n).padStart(8));
  }
  const bh = months.map(([a, b]) => { const r = monthRun(sym, '15m', B, a, b); return r ? 50 * r.stats.buyHoldPct : 0; });
  console.log('Buy & hold'.padEnd(13) + bh.map(x => Math.round(x).toString().padStart(6)).join('') + Math.round(bh.reduce((s, x) => s + x, 0)).toString().padStart(8));
}
fs.writeFileSync(__dirname + '/bt8-out.json', JSON.stringify(out));
