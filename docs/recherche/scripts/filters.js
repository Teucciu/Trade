// Filtres simples : taux de gain et espérance nette (frais 0,2 % aller-retour) par trimestre et par actif
const fs = require('fs');
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).map(e => Object.assign(e, { up: e.up.map(v => (v == null ? Infinity : v)), dn: e.dn.map(v => (v == null ? Infinity : v)) })).filter(e => e.done);
const UPS = [0.5, 1, 1.5, 2, 3, 5], DN = [0.5, 1, 1.5, 2, 3, 5];
const ts = E.map(e => e.time).sort((a, b) => a - b), t0 = ts[0], t1 = ts[ts.length - 1];
const Q = 4, qOf = e => Math.min(Q - 1, Math.floor((e.time - t0) / ((t1 - t0) / Q)));
const TG = (process.env.T || '2,3;3,3;1.5,1.5;3,1.5;5,3').split(';').map(x => x.split(',').map(Number));
const res = (e, u, d) => (e.up[UPS.indexOf(u)] < e.dn[DN.indexOf(d)] ? u : -d) - 0.2;
const F = {
  'tous supports': e => !e.ctl,
  'témoins (hasard)': e => e.ctl,
  'prix > EMA50': e => !e.ctl && e.ema50 > 0,
  'prix > EMA200': e => !e.ctl && e.ema200 > 0,
  'tendance 15m up': e => !e.ctl && e.trend === 'up',
  'tendance 4h pas down': e => !e.ctl && e.trend4 !== 'down',
  'volume profile ≥ 1,2': e => !e.ctl && e.vp >= 1.2,
  'RSI < 40': e => !e.ctl && e.rsi < 40,
  'ancienne résistance': e => !e.ctl && e.lows === 0,
  'EMA50 & VP': e => !e.ctl && e.ema50 > 0 && e.vp >= 1.2,
  'EMA200 & VP': e => !e.ctl && e.ema200 > 0 && e.vp >= 1.2,
  'up15 & VP': e => !e.ctl && e.trend === 'up' && e.vp >= 1.2,
  'EMA50 & 4h pas down': e => !e.ctl && e.ema50 > 0 && e.trend4 !== 'down',
  'T: prix > EMA50': e => e.ctl && e.ema50 > 0,
  'T: tendance 15m up': e => e.ctl && e.trend === 'up',
  'T: EMA200 ': e => e.ctl && e.ema200 > 0,
};
for (const [u, d] of TG) {
  console.log(`\n=== +${u} % avant −${d} % (espérance nette par trade, %, et taux de gain) — Q1..Q4 · BTC · ETH ===`);
  for (const [name, f] of Object.entries(F)) {
    const xs = E.filter(f);
    const cell = ys => ys.length ? `${(ys.reduce((s, e) => s + res(e, u, d), 0) / ys.length).toFixed(2).padStart(6)}/${(100 * ys.filter(e => res(e, u, d) > 0).length / ys.length).toFixed(0).padStart(3)}%` : '     —     ';
    const cols = [];
    for (let q = 0; q < Q; q++) cols.push(cell(xs.filter(e => qOf(e) === q)));
    cols.push(cell(xs.filter(e => e.sym === 'BTCUSDT')), cell(xs.filter(e => e.sym === 'ETHUSDT')));
    console.log(name.padEnd(22) + String(xs.length).padStart(6) + ' ' + cols.join(' '));
  }
}
