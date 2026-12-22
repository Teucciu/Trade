// Écrit ../../../../proof.js : la strategy unique rejouée par le moteur de l'app (rebound.js), modèles appris seulement sur le passé.
// node preuve.js   (DATA = dossier contenant data9/BTCUSDT1h.json et ETHUSDT1h.json, bougies 1h Binance depuis 2017)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../../../../');
const R = require(root + 'rebound.js'), L = require(root + 'ladder.js'), D = 86400, H = 24 * 182;
R.MODELS.splice(0, R.MODELS.length, ...require('./modeles-v29.js').m); // l'app ne garde que les modèles utiles (30 mois)
const toDays = a => { const m = new Map(); for (const k of a) { const t = Math.floor(k.time / D) * D, y = m.get(t); if (!y) m.set(t, Object.assign({}, k, { time: t })); else { y.high = Math.max(y.high, k.high); y.low = Math.min(y.low, k.low); y.close = k.close; y.volume += k.volume; } } return [...m.values()]; };
const c = L.normalize({ totalEur: 5500 }), out = { from: '2020-07', capital: 5500, months: [], syms: {} }, eq = {}, wins = [], winsNo = [], winsBase = [], winsHold = [], winsStep = [];
const load = s => JSON.parse(fs.readFileSync((process.env.DATA || './') + 'data9/' + s + '1h.json')), b0 = load('BTCUSDT'), btc = { h1: b0, daily: toDays(b0) };
for (const s of ['BTCUSDT', 'ETHUSDT']) {
  const h = load(s), lv = R.levels(h, toDays(h), s === 'BTCUSDT' ? null : btc), lv77 = R.levels(h, toDays(h), s === 'BTCUSDT' ? null : btc, 77); // lv77 : règle d'avant (zone à 77 %, vente au marché après 7 jours)
  const k = h.findIndex(x => x.time >= Date.UTC(2020, 6, 1) / 1000), r = R.backtest(h, lv, c, { startIndex: k });
  const m = new Map(); for (const x of r.equity) m.set(new Date(x.time * 1000).toISOString().slice(0, 7), Math.round(x.value - c.totalEur));
  eq[s] = [...m.values()]; out.months = [...m.keys()];
  const hours = r.trades.map(x => x.bars).sort((a, b) => a - b), q = p => +(100 * hours.filter(x => x <= p).length / hours.length).toFixed(0);
  out.syms[s] = { equity: eq[s], sells: r.trades.length, cycles: r.stats.cycles, profit: Math.round(r.stats.profitEur), median: r.stats.medianHours, in72: q(72), in720: q(720), longest: Math.max(...hours, ...r.held.map(x => Math.round((h[h.length - 1].time - x.time) / 3600))), held: r.held.length, worst: Math.round(r.stats.worstLatentEur), full: Math.round(r.stats.fullPct), zone: Math.round(r.stats.zonePct), dd: Math.round(r.stats.maxDrawdownPct) };
  for (let a = k; a + H <= h.length; a += 168) { const w = { startIndex: a, endIndex: a + H }; wins.push(R.backtest(h, lv, c, w).stats.profitEur); winsStep.push(R.backtest(h, lv, c, Object.assign({ fixed: true }, w)).stats.profitEur); winsNo.push(R.backtest(h, lv77, c, Object.assign({ maxHours: 168, fixed: true }, w)).stats.profitEur); winsBase.push(R.backtest(h, lv, c, Object.assign({ always: true, fixed: true }, w)).stats.profitEur); winsHold.push(5500 * (h[a + H - 1].close / h[a].open - 1)); }
}
const sum = a => { const b = a.slice().sort((x, y) => x - y); return { mean: Math.round(a.reduce((x, y) => x + y, 0) / a.length), lose: Math.round(100 * a.filter(x => x < 0).length / a.length), bad: Math.round(b[Math.floor(b.length * 0.05)]) }; };
out.windows = { n: wins.length, zone: sum(wins), limit: sum(winsNo), classic: sum(winsBase), hold: sum(winsHold) };
fs.writeFileSync(root + 'proof.js', '/* Résultats de la strategy sur 6,5 ans, calculés par docs/recherche/scripts/rebond/preuve.js (ne pas modifier à la main). */\n(function (root, p) { if (typeof module !== \'undefined\' && module.exports) module.exports = p; else root.Proof = p; })(typeof window !== \'undefined\' ? window : globalThis,\n' + JSON.stringify(out) + ');\n');
console.log('paliers tous les 2 % (v27)', JSON.stringify(sum(winsStep)));
console.log(JSON.stringify(out.windows), Object.entries(out.syms).map(([k, v]) => [k, v.sells, v.cycles, v.profit, v.median, v.in72, v.worst, v.full, v.in720, v.longest, v.held].join(' ')));
