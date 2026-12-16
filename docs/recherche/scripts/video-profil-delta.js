// Variables « profil de volume » (veille, semaine) et « delta / CVD » (Binance spot 15m) pour chaque cycle de cycles.json
const fs = require('fs'), D = '/tmp/claude-0/s/593371116599/scratchpad/';
const E = require('./cycles.json');
const BIN = 0.001; // 0,1 % de prix par case
function profile(cs, a, b) { // bougies [a, b) → { lo, bins, tot, poc, vah, val, max }
  let lo = Infinity, hi = -Infinity; for (let i = a; i < b; i++) { lo = Math.min(lo, cs[i].low); hi = Math.max(hi, cs[i].high); }
  const n = Math.max(1, Math.ceil(Math.log(hi / lo) / Math.log(1 + BIN))), bins = new Float64Array(n + 1);
  const idx = p => Math.min(n, Math.max(0, Math.floor(Math.log(p / lo) / Math.log(1 + BIN))));
  let tot = 0;
  for (let i = a; i < b; i++) { const c = cs[i], i0 = idx(c.low), i1 = idx(c.high), v = c.volume / (i1 - i0 + 1); for (let k = i0; k <= i1; k++) bins[k] += v; tot += c.volume; }
  let poc = 0; for (let k = 1; k <= n; k++) if (bins[k] > bins[poc]) poc = k;
  let l = poc, h = poc, acc = bins[poc];
  while (acc < 0.7 * tot && (l > 0 || h < n)) { const dn = l > 0 ? bins[l - 1] : -1, up = h < n ? bins[h + 1] : -1; if (up >= dn) acc += bins[++h]; else acc += bins[--l]; }
  const px = k => lo * (1 + BIN) ** (k + 0.5);
  return { lo, hi, n, bins, tot, idx, poc: px(poc), vah: px(h), val: px(l) };
}
// densité relative du profil entre deux prix (1 = moyenne du profil ; hors du profil = 0)
function dens(P, a, b) {
  const avg = P.tot / (P.n + 1); let v = 0, c = 0;
  for (let p = a; p < b; p *= 1 + BIN) { c++; if (p >= P.lo && p <= P.hi) v += P.bins[P.idx(p)]; }
  return c ? v / c / avg : 0;
}
const data = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) data[s] = JSON.parse(fs.readFileSync(D + 'data10/' + s + '15m.json'));
const find = (cs, t) => { let lo = 0, hi = cs.length - 1, r = cs.length; while (lo <= hi) { const m = (lo + hi) >> 1; if (cs[m].time >= t) { r = m; hi = m - 1; } else lo = m + 1; } return r; };
let skip = 0;
for (const e of E) {
  const cs = data[e.sym], k = find(cs, e.t); // première bougie 15m de l'heure du contact (exclue)
  const day0 = Math.floor(e.t / 86400) * 86400;
  const iDay = find(cs, day0), iPrevDay = find(cs, day0 - 86400), iWeek = find(cs, day0 - 7 * 86400), iMonth = find(cs, day0 - 30 * 86400);
  if (iMonth < 1 || k - 96 * 30 < 0) { e.v = null; skip++; continue; }
  const tg = e.p1 * 1.02 / 0.998001;
  const v = {};
  for (const [name, a, b] of [['day', iPrevDay, iDay], ['week', iWeek, iDay], ['month', iMonth, iDay]]) {
    const P = profile(cs, a, b);
    v[name + 'Route'] = dens(P, e.p1, tg);           // volume à traverser jusqu'à la revente (creux = rapide ?)
    v[name + 'Below'] = dens(P, e.p1 * 0.96, e.p1);  // volume sous P1 jusqu'à P3 (zone pleine = soutien ?)
    v[name + 'Val'] = (e.p1 / P.val - 1) * 100;      // écart au bas de la zone de valeur
    v[name + 'Poc'] = (e.p1 / P.poc - 1) * 100;
    v[name + 'PocAbove'] = P.poc > e.p1 && P.poc <= tg ? 1 : 0; // POC entre l'achat et la revente
  }
  // delta (achats au marché − ventes au marché) / volume, sur 4 h et 24 h ; prix sur 4 h ; volume 24 h vs moyenne 30 j
  const sum = (a, b, f) => { let s = 0; for (let i = a; i < b; i++) s += f(cs[i]); return s; };
  const dl = (n) => sum(k - n, k, c => 2 * c.buy - c.volume) / sum(k - n, k, c => c.volume);
  v.d4 = dl(16); v.d24 = dl(96); v.d1 = dl(4);
  v.r4 = (cs[k - 1].close / cs[k - 17].close - 1) * 100;
  v.absorb = v.r4 < 0 ? v.d4 : 0;                     // poussée acheteuse pendant que le prix baisse
  v.volRel = sum(k - 96, k, c => c.volume) / (sum(k - 96 * 30, k, c => c.volume) / 30);
  v.vol4Rel = sum(k - 16, k, c => c.volume) / (sum(k - 96 * 30, k, c => c.volume) / 180);
  // CVD 7 j : pente du delta cumulé vs pente du prix (divergence)
  v.cvd7 = sum(k - 96 * 7, k, c => 2 * c.buy - c.volume) / sum(k - 96 * 7, k, c => c.volume);
  e.v = v;
}
fs.writeFileSync('cycles-vp.json', JSON.stringify(E));
console.log('ok', E.length, 'sans données', skip);
