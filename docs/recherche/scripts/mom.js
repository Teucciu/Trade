// 1) arrivées sur support filtrées par le momentum (tendance des jours passés), sortie à l'objectif, au stop ou à l'horizon
// 2) momentum quotidien sur 4 ans : tenir le coin seulement si le rendement des L derniers jours est positif
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const load = (s, iv) => JSON.parse(fs.readFileSync(D + s + iv + '.json'));
const E = JSON.parse(fs.readFileSync(__dirname + '/events.json')).filter(e => e.done);
const H = 400;
const cs = { BTCUSDT: load('BTCUSDT', '15m'), ETHUSDT: load('ETHUSDT', '15m') };
// résultat net exact : +u si objectif d'abord, −d si stop d'abord, sinon clôture à l'horizon ; frais 0,2 %
function outcome(e, u, d) {
  const c = cs[e.sym], entry = e.entry;
  for (let k = e.j, last = Math.min(c.length - 1, e.j + H); k <= last; k++) {
    if (c[k].low <= entry * (1 - d / 100)) return -d - 0.2;
    if (k > e.j && c[k].high >= entry * (1 + u / 100)) return u - 0.2;
  }
  return (c[Math.min(c.length - 1, e.j + H)].close / entry - 1) * 100 - 0.2;
}
const mom = (e, bars) => { const c = cs[e.sym]; return e.j - 1 - bars >= 0 ? c[e.j - 1].close / c[e.j - 1 - bars].close - 1 : 0; };
const ts = E.map(e => e.time).sort((a, b) => a - b), t0 = ts[0], t1 = ts[ts.length - 1];
const qOf = e => Math.min(3, Math.floor((e.time - t0) / ((t1 - t0) / 4)));
const cell = (xs, u, d) => xs.length ? `${(xs.reduce((s, e) => s + outcome(e, u, d), 0) / xs.length).toFixed(2).padStart(6)}(${String(xs.length).padStart(4)})` : '     —      ';
for (const [u, d] of [[2, 3], [1.5, 1.5], [3, 3], [2, 1]]) {
  console.log(`\n=== supports : +${u} % / −${d} % (sinon sortie à ${H} bougies), espérance nette % (n) — Q1..Q4 · BTC · ETH ===`);
  const F = {
    'tous supports': e => !e.ctl, 'témoins': e => e.ctl,
    'mom 1 j > 0': e => !e.ctl && mom(e, 96) > 0, 'mom 1 j < −3 %': e => !e.ctl && mom(e, 96) < -0.03,
    'mom 7 j > 0': e => !e.ctl && mom(e, 672) > 0, 'mom 7 j < 0': e => !e.ctl && mom(e, 672) < 0,
    'mom 14 j > 0': e => !e.ctl && mom(e, 1344) > 0, 'mom 28 j > 0': e => !e.ctl && mom(e, 2688) > 0,
    'mom 7 j > 0 & 28 j > 0': e => !e.ctl && mom(e, 672) > 0 && mom(e, 2688) > 0,
    'chute 4 h > 3 %': e => !e.ctl && mom(e, 16) < -0.03, 'chute 4 h > 3 % (T)': e => e.ctl && mom(e, 16) < -0.03,
    'mom 7 j > 0 (T)': e => e.ctl && mom(e, 672) > 0,
  };
  for (const [name, f] of Object.entries(F)) {
    const xs = E.filter(f);
    const cols = [0, 1, 2, 3].map(q => cell(xs.filter(e => qOf(e) === q), u, d));
    cols.push(cell(xs.filter(e => e.sym === 'BTCUSDT'), u, d), cell(xs.filter(e => e.sym === 'ETHUSDT'), u, d));
    console.log(name.padEnd(24) + cols.join(' '));
  }
}
// 2) momentum quotidien
console.log('\n=== momentum quotidien sur 4 ans (1D) : rendement par an, en % (frais 0,1 % par ordre) ===');
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const d1 = load(sym, '1d');
  const years = {};
  for (const L of [0, 3, 7, 14, 28, 50]) {
    let eq = 1, inPos = false;
    const perYear = {};
    for (let i = Math.max(L, 50); i < d1.length - 1; i++) {
      const want = L === 0 ? true : d1[i].close / d1[i - L].close > 1;
      const sw = want !== inPos;
      if (sw) { eq *= 0.999; inPos = want; }
      const r = inPos ? d1[i + 1].close / d1[i].close : 1;
      const y = new Date(d1[i + 1].time * 1000).getUTCFullYear();
      perYear[y] = (perYear[y] || 1) * r * (sw ? 0.999 : 1);
      eq *= r;
    }
    years[L] = perYear;
    console.log(sym, (L ? `L=${L} j` : 'buy & hold').padEnd(11), Object.entries(perYear).map(([y, v]) => `${y}: ${((v - 1) * 100).toFixed(0).padStart(4)} %`).join('  '), `  total ${((eq - 1) * 100).toFixed(0)} %`);
  }
}
