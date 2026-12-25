// Écrit ../../../../allin.js : résultats du mode ALL IN (Rebound.rule, moteur de l'app) de juillet 2020 à décembre 2026, après zones.js.
// node preuve.js   (OUT = dossier de zones.js)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../../../../'), R = require(root + 'rebound.js'), L = require(root + 'ladder.js');
const D = 86400, N = 365, STEP = 5, all = L.normalize({ totalEur: 5500, allIn: true }), steps = L.normalize({ totalEur: 5500 }), from = Date.UTC(2020, 6, 1) / 1000;
const Z = {}; for (const s of ['BTC', 'ETH']) { const b = fs.readFileSync((process.env.OUT || './') + `z-${s}.bin`), v = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); Z[s] = Array.from({ length: v.length / 9 }, (_, i) => v.slice(9 * i, 9 * i + 9)); }
const H = {}; for (const s in Z) H[s] = Z[s].map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
const markets = (col, calm) => Object.keys(Z).map(s => { const lv = Float64Array.from(Z[s], r => (calm && r[8] ? NaN : r[col])); lv.next = Float64Array.from(Z[s], r => r[5]); return { sym: s + 'USDT', h1: H[s], lv }; });
const cut = (ms, to) => ms.map(m => { const e = m.h1.findIndex(k => k.time >= to); return e < 0 ? m : { sym: m.sym, h1: m.h1.slice(0, e), lv: m.lv }; });
const M = { rule: [markets(7, true), all], old: [markets(6, false), all], early: [markets(5, false), all], steps: [markets(6, false), steps] };
const run = (k, a, to) => R.account(cut(M[k][0], to || Infinity), M[k][1], a), end = H.BTC[H.BTC.length - 1].time, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sum = a => { const b = a.slice().sort((x, y) => x - y); return { mean: Math.round(mean(a)), lose: Math.round((100 * a.filter(x => x < 0).length) / a.length), bad: Math.round(b[Math.floor(b.length * 0.05)]) }; };
const r = run('rule', from), m = new Map(); for (const x of r.equity) m.set(new Date(x.time * 1000).toISOString().slice(0, 7), Math.round(x.value - all.totalEur));
const hours = r.trades.map(x => x.bars).sort((a, b) => a - b), waits = hours.concat(r.held.map(x => Math.round((end - x.time) / 3600)));
const out = { from: '2020-07', capital: 5500, months: [...m.keys()], equity: [...m.values()], sells: r.trades.length, profit: Math.round(r.stats.profitEur), median: r.stats.medianHours, in720: Math.round((100 * hours.filter(x => x <= 720).length) / hours.length), longest: Math.max(...waits), worst: Math.round(r.stats.worstLatentEur), full: Math.round(r.stats.fullPct), windows: {}, patience: {} };
const W = { rule: [], old: [], steps: [], hold: [] }, at = (s, t) => { const i = H[s].findIndex(k => k.time >= t); return H[s][i < 0 ? H[s].length - 1 : i].open; };
for (let a = from; a + 182 * D <= end; a += 7 * D) { for (const k of ['rule', 'old', 'steps']) W[k].push(run(k, a, a + 182 * D).stats.profitEur); W.hold.push(mean(['BTC', 'ETH'].map(s => (at(s, a + 182 * D) / at(s, a)) * 0.998 - 1)) * all.totalEur); }
for (const k in W) out.windows[k] = sum(W[k]); out.windows.n = W.rule.length;
const P = { wait: [], now: [] };
for (let a = from; a + N * D <= end; a += 7 * D) for (const [k, q] of [['wait', 'rule'], ['now', 'early']]) { const v = new Array(N + 1).fill(0); for (const e of run(q, a, a + N * D).equity) v[Math.min(N, Math.floor((e.time - a) / D) + 1)] = e.value - all.totalEur; P[k].push(v); }
const pt = out.patience = { capital: 5500, step: STEP, n: P.wait.length }; for (const k in P) pt[k] = { curve: Array.from({ length: N / STEP + 1 }, (_, i) => Math.round(mean(P[k].map(v => v[i * STEP])))), lose: Math.round(100 * mean(P[k].map(v => +(v[N] < 0)))) };
pt.better = Math.round(100 * mean(P.wait.map((v, i) => +(v[N] > P.now[i][N]))));
fs.writeFileSync(root + 'allin.js', '/* Mode ALL IN : résultats de 2020 à 2026, calculés par docs/recherche/scripts/allin/preuve.js (ne pas modifier à la main). */\n(function (root, p) { if (typeof module !== \'undefined\' && module.exports) module.exports = p; else root.AllIn = p; })(typeof window !== \'undefined\' ? window : globalThis,\n' + JSON.stringify(out) + ');\n');
const year = k => { const o = []; for (let y = 2020; y < 2027; y++) o.push(Math.round(run(k, y === 2020 ? from : Date.UTC(y, 0, 1) / 1000, Date.UTC(y + 1, 0, 1) / 1000).stats.profitEur)); return o; };
for (const k in M) { const x = run(k, from).stats; console.log(k.padEnd(6), 'par année', year(k).join(' '), '| en continu', Math.round(x.profitEur), 'pire creux', Math.round(x.worstLatentEur), 'ventes', x.sells, 'capital placé', Math.round(x.fullPct) + ' %'); }
console.log(JSON.stringify(out.windows), '\n12 mois : attendre', pt.wait.curve.at(-1), pt.wait.lose + ' %', '| dès 75 %', pt.now.curve.at(-1), pt.now.lose + ' %', '| mieux', pt.better + ' %', '|', out.sells, out.median, out.in720, out.longest, r.held.length);
