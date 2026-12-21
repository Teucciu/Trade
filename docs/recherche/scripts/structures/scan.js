// Balayage : chaque structure, IS (2017-2022) et OOS (2023-2026), BTC et ETH.
const L = require('./lib'), { build } = require('./feat');
const A = {};
for (const s of ['BTC', 'ETH']) { const c = L.load(s); A[s] = { c, o: L.outcomes(c), F: build(c) }; }
const btcR1 = (() => { const c = A.BTC.c; return i => (i ? c[i].close / c[i - 1].close - 1 : 0); })();
const S = {};
const add = (name, fn, gap = 24) => { S[name] = { fn, gap }; };
// --- calendrier
for (let h = 0; h < 24; h += 1) add(`heure ${String(h).padStart(2, '0')}h UTC`, (F, i) => F.hour[i] === h, 1);
const WD = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
for (let d = 0; d < 7; d++) add(`jour ${WD[d]} (clôture 23h)`, (F, i) => F.wd[i] === d && F.hour[i] === 23, 1);
add('début de mois (j1-3, 0h)', (F, i) => F.dom[i] <= 3 && F.hour[i] === 0, 1);
add('fin de mois (j28+, 0h)', (F, i) => F.dom[i] >= 28 && F.hour[i] === 0, 1);
add('week-end : sam 0h', (F, i) => F.wd[i] === 6 && F.hour[i] === 0, 1);
add('lundi 0h (après week-end)', (F, i) => F.wd[i] === 1 && F.hour[i] === 0, 1);
// --- séquences de bougies
for (const k of [3, 4, 5, 6, 8]) add(`${k} bougies 1h rouges d'affilée`, (F, i) => F.reds[i] === k);
for (const k of [4, 6, 8]) add(`${k} bougies 1h vertes d'affilée`, (F, i) => F.greens[i] === k);
for (const [k, d] of [[4, -0.02], [24, -0.03], [24, -0.05], [24, -0.08], [72, -0.1], [168, -0.15]]) add(`chute ${d * 100} % en ${k} h`, (F, i) => F.ret(k)(i) <= d && F.ret(k)(i - 1) > d);
for (const [k, d] of [[24, 0.05], [72, 0.1]]) add(`hausse +${d * 100} % en ${k} h`, (F, i) => F.ret(k)(i) >= d && F.ret(k)(i - 1) < d);
add('marteau (mèche basse > 60 %, après −2 % en 12h)', (F, i) => F.lwick[i] > 0.6 && F.rng[i] > F.atr30[i] && F.ret(12)(i) < -0.02);
add('englobante haussière après 3 rouges', (F, i) => F.reds[i - 1] >= 3 && F.body[i] > 0.6 && F.cl[i] > F.hi[i - 1] - 0 && A0(F, i));
function A0(F, i) { return true; }
// --- structures de prix
add('balayage du plus bas de la veille puis reprise', (F, i) => F.lo[i] < F.pdl[i] && F.cl[i] > F.pdl[i] && !(F.lo[i - 1] < F.pdl[i - 1]));
add('balayage du plus bas 7 j puis reprise', (F, i) => F.lo[i] < F.min168[i - 1] && F.cl[i] > F.min168[i - 1]);
add('nouveau plus bas 7 j (clôture dessous)', (F, i) => F.cl[i] < F.min168[i - 1]);
add('nouveau plus bas 30 j (clôture dessous)', (F, i) => F.cl[i] < F.min720[i - 1]);
add('cassure du plus haut 7 j', (F, i) => F.cl[i] > F.max168[i - 1] && F.cl[i - 1] <= F.max168[i - 2]);
add('cassure du plus haut 30 j', (F, i) => F.cl[i] > F.max720[i - 1] && F.cl[i - 1] <= F.max720[i - 2]);
add('double creux (plus bas ±0,5 % d\'il y a 12-72 h, rebond > 2 % entre)', (F, i) => {
  if (i < 80) return false; let m = Infinity, mi = -1; for (let j = i - 72; j <= i - 12; j++) if (F.lo[j] < m) { m = F.lo[j]; mi = j; }
  if (Math.abs(F.lo[i] / m - 1) > 0.005 || F.cl[i] < m) return false; let mx = 0; for (let j = mi; j < i; j++) mx = Math.max(mx, F.hi[j]); return mx / m - 1 > 0.02 && F.lo[i] <= F.min24[i - 1] * 1.003;
});
add('creux plus haut (plus bas 24 h > plus bas 24 h d\'avant, après −5 % en 72h)', (F, i) => F.min24[i] > F.min24[i - 24] * 1.005 && F.ret(72)(i) < -0.05 && F.min24[i - 1] <= F.min24[i - 25] * 1.005);
add('prix 10 % sous le plus haut 30 j', (F, i) => F.cl[i] / F.max720[i] - 1 <= -0.10 && F.cl[i - 1] / F.max720[i - 1] - 1 > -0.10);
add('prix 20 % sous le plus haut 30 j', (F, i) => F.cl[i] / F.max720[i] - 1 <= -0.20 && F.cl[i - 1] / F.max720[i - 1] - 1 > -0.20);
add('nombre rond (milliers BTC / centaines ETH) touché par le bas', (F, i) => { const u = F.cl[i] > 5000 ? 1000 : 100; const r = Math.round(F.lo[i] / u) * u; return F.lo[i] <= r && F.cl[i] > r && F.cl[i - 1] > r * 1.005; });
// --- indicateurs
add('RSI 1h < 25', (F, i) => F.rsi14[i] < 25 && F.rsi14[i - 1] >= 25);
add('RSI 1h < 20', (F, i) => F.rsi14[i] < 20 && F.rsi14[i - 1] >= 20);
add('RSI 4h (≈56) < 30', (F, i) => F.rsi56[i] < 30 && F.rsi56[i - 1] >= 30);
add('RSI 1h > 75', (F, i) => F.rsi14[i] > 75 && F.rsi14[i - 1] <= 75);
add('prix 5 % sous EMA200 1h', (F, i) => F.cl[i] / F.ema200[i] - 1 < -0.05 && F.cl[i - 1] / F.ema200[i - 1] - 1 >= -0.05);
add('prix sous EMA 200 jours', (F, i) => F.cl[i] < F.ema200d[i] && F.hour[i] === 0, 1);
add('prix au-dessus EMA 200 jours', (F, i) => F.cl[i] > F.ema200d[i] && F.hour[i] === 0, 1);
add('EMA50 croise EMA200 vers le haut (1h)', (F, i) => F.ema50[i] > F.ema200[i] && F.ema50[i - 1] <= F.ema200[i - 1]);
add('EMA50 croise EMA200 vers le bas (1h)', (F, i) => F.ema50[i] < F.ema200[i] && F.ema50[i - 1] >= F.ema200[i - 1]);
// --- volatilité / volume
add('compression : amplitude 24 h < 40 % de la normale', (F, i) => F.rng24[i] < 0.4 * F.rng24m[i] && F.rng24[i - 1] >= 0.4 * F.rng24m[i - 1]);
add('compression puis cassure vers le haut', (F, i) => F.rng24[i - 1] < 0.5 * F.rng24m[i - 1] && F.cl[i] > F.max24[i - 1]);
add('compression puis cassure vers le bas', (F, i) => F.rng24[i - 1] < 0.5 * F.rng24m[i - 1] && F.cl[i] < F.min24[i - 1]);
add('pic de volume ×4 sur bougie rouge (capitulation)', (F, i) => F.vratio[i] > 4 && F.body[i] < -0.3);
add('pic de volume ×4 sur bougie verte', (F, i) => F.vratio[i] > 4 && F.body[i] > 0.3);
add('marché endormi (amplitude 1h moyenne 24 h < 50 % de 30 j)', (F, i) => F.atr[i] < 0.5 * F.atr30[i] && F.atr[i - 1] >= 0.5 * F.atr30[i - 1]);
add('marché agité (amplitude 1h moyenne 24 h > 2× 30 j)', (F, i) => F.atr[i] > 2 * F.atr30[i] && F.atr[i - 1] <= 2 * F.atr30[i - 1]);
module.exports = { A, S, btcR1 };
if (require.main === module) {
  const per = { IS: i => A.BTC.c[i].time < L.SPLIT, OOS: i => A.BTC.c[i].time >= L.SPLIT };
  const base = {};
  for (const s of ['BTC', 'ETH']) for (const p of ['IS', 'OOS']) { const idx = []; for (let i = 0; i < A[s].c.length; i++) if (per[p](i)) idx.push(i); base[s + p] = L.stats(idx, A[s].o); }
  const rows = [];
  for (const [name, { fn, gap }] of Object.entries(S)) {
    const r = { name };
    for (const s of ['BTC', 'ETH']) {
      const { F, o, c } = A[s];
      const ev = []; for (let i = 800; i < c.length; i++) { let v = false; try { v = fn(F, i); } catch (e) { v = false; } if (v) ev.push(i); }
      const d = L.declust(ev, gap);
      for (const p of ['IS', 'OOS']) {
        const idx = d.filter(per[p]), st = L.stats(idx, o), b = base[s + p];
        r[s + p] = st.n ? { n: st.n, d: (st.rate - b.rate) * 100, z: L.z(st.rate, st.n, b.rate), f24: (st.f24 - b.f24) * 1e4, full: (st.full - b.full) * 100 } : { n: 0 };
      }
    }
    const k = ['BTCIS', 'BTCOOS', 'ETHIS', 'ETHOOS'];
    const sg = k.map(x => Math.sign(r[x].d || 0));
    r.same = sg.every(v => v === sg[0] && v !== 0);
    r.robust = r.same && Math.abs(r.BTCOOS.z) > 2 && Math.abs(r.ETHOOS.z) > 2;
    rows.push(r);
  }
  const f = x => x.n ? `${(x.d >= 0 ? '+' : '') + x.d.toFixed(1).padStart(5)} pts z${x.z.toFixed(1).padStart(5)} n${String(x.n).padStart(5)} 24h${(x.f24 >= 0 ? '+' : '') + x.f24.toFixed(0).padStart(4)}bp` : '—';
  console.log('Base revente +2 % en 7 j :', Object.entries(base).map(([k, v]) => k + ' ' + (v.rate * 100).toFixed(1) + ' %').join(' · '));
  console.log('Colonnes : écart du taux de revente +2 % en 7 j vs base (points), z, nb d\'événements, écart du rendement 24 h (bp)\n');
  for (const r of rows) console.log((r.robust ? '★ ' : r.same ? '= ' : '  ') + r.name.padEnd(62) + ' | BTC IS ' + f(r.BTCIS) + ' | BTC OOS ' + f(r.BTCOOS) + ' | ETH IS ' + f(r.ETHIS) + ' | ETH OOS ' + f(r.ETHOOS));
}
