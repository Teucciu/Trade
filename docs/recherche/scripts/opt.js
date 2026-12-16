// Réglages des paliers : choisis sur 2023-24, vérifiés sur 2025-26 (capital neuf 5 500 € par période, latent compté à la fin).
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data9/';
const FEE = 0.001, C = 5500;
const cs = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) cs[s] = JSON.parse(fs.readFileSync(D + s + '1h.json'));
const idx = (c, t) => { let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m].time < t) lo = m + 1; else hi = m; } return lo; };
const T = { train: [Date.UTC(2023, 0, 1) / 1e3, Date.UTC(2025, 0, 1) / 1e3], test: [Date.UTC(2025, 0, 1) / 1e3, Date.UTC(2027, 0, 1) / 1e3] };
function run(c, a, b, o) {
  const N = o.N, tranche = C / N; let open = [], sales = 0, realized = 0, stuckH = 0;
  for (let j = a; j < b; j++) {
    const k = c[j];
    open = open.filter(p => { if (j > p.j && k.high >= p.target) { realized += p.qty * p.target * (1 - FEE) - tranche; sales++; return false; } return true; });
    if (open.length < N) {
      let ref;
      if (open.length) ref = Math.min(...open.map(p => p.entry));
      else { ref = 0; for (let i = j - o.refH; i < j; i++) ref = Math.max(ref, c[i].high); }
      const lvl = ref * (1 - o.step / 100);
      if (k.low <= lvl && (open.length || !o.gate || o.gate(c, j))) {
        const fill = Math.min(k.open, lvl);
        open.push({ j, entry: fill, qty: tranche * (1 - FEE) / fill, target: fill * (1 + o.gain / 100) / (1 - FEE) ** 2 });
      }
    }
    if (open.length === N) stuckH++;
  }
  const last = c[b - 1].close;
  const latent = open.reduce((s, p) => s + p.qty * last * (1 - FEE) - tranche, 0);
  return { sales, realized, latent, total: realized + latent, full: stuckH / (b - a) };
}
function evalCfg(o) {
  const r = {};
  for (const per of ['train', 'test']) { r[per] = { total: 0, sales: 0, latent: 0, full: 0 };
    for (const s of Object.keys(cs)) { const c = cs[s]; const x = run(c, Math.max(idx(c, T[per][0]), 201 * 24), idx(c, T[per][1]) || c.length, o); r[per].total += x.total; r[per].sales += x.sales; r[per].latent += x.latent; r[per].full += x.full / 2; r[per][s] = x.total; } }
  return r;
}
module.exports = { evalCfg, cs, run };
if (require.main === module) {
  const res = [];
  for (const N of [2, 3, 4, 5]) for (const step of [1, 1.5, 2, 3, 4, 5]) for (const gain of [1, 1.5, 2, 3, 4]) for (const refH of [12, 24, 72])
    res.push({ o: { N, step, gain, refH }, r: evalCfg({ N, step, gain, refH }) });
  const f0 = Math.round, line = x => `N=${x.o.N} écart ${x.o.step}% gain ${x.o.gain}% réf ${x.o.refH}h | 2023-24 : ${String(f0(x.r.train.total)).padStart(6)} € ${String(x.r.train.sales).padStart(4)} ventes (latent ${f0(x.r.train.latent)}) | 2025-26 : ${String(f0(x.r.test.total)).padStart(6)} € ${String(x.r.test.sales).padStart(4)} ventes (latent ${f0(x.r.test.latent)}, tout acheté ${f0(100 * x.r.test.full)}% du temps)`;
  console.log('== actuel ==');
  res.filter(x => x.o.N === 3 && x.o.step === 2 && x.o.gain === 2 && x.o.refH === 24).forEach(x => console.log(line(x)));
  console.log('\n== 12 meilleurs sur 2023-24 (choisis sans voir 2025-26) ==');
  res.slice().sort((a, b) => b.r.train.total - a.r.train.total).slice(0, 12).forEach(x => console.log(line(x)));
  console.log('\n== 3 paliers, 24 h, selon écart et gain : total 2023-24 / 2025-26 ==');
  for (const step of [1, 1.5, 2, 3, 4, 5]) console.log(`écart ${String(step).padEnd(3)}`, [1, 1.5, 2, 3, 4].map(g => { const x = res.find(r => r.o.N === 3 && r.o.step === step && r.o.gain === g && r.o.refH === 24); return `g${g}: ${f0(x.r.train.total)}/${f0(x.r.test.total)}`; }).join('  '));
  console.log('\n== classement par rang moyen sur les 2 périodes, 12 premiers ==');
  const rk = k => { const s = res.slice().sort((a, b) => b.r[k].total - a.r[k].total); return x => s.indexOf(x); };
  const r1 = rk('train'), r2 = rk('test');
  res.slice().sort((a, b) => (r1(a) + r2(a)) - (r1(b) + r2(b))).slice(0, 12).forEach(x => console.log(line(x)));
  fs.writeFileSync('opt.json', JSON.stringify(res));
}
