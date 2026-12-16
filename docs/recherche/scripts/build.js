// Banc d'essai v8 : événements « le prix arrive sur un support » + niveaux au hasard (témoins), avec leurs caractéristiques
const fs = require('fs');
const L = require('/home/user/Trade/levels.js'), Z = require('/home/user/Trade/zones.js');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data8/';
const load = (s, iv) => JSON.parse(fs.readFileSync(D + s + iv + '.json'));
const UPS = [0.5, 1, 1.5, 2, 3, 5], DOWNS = [0.5, 1, 1.5, 2, 3, 5], H = 400;
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

function rsi(cs, p = 14) {
  const out = new Array(cs.length).fill(50); let g = 0, l = 0;
  for (let i = 1; i < cs.length; i++) {
    const d = cs[i].close - cs[i - 1].close, up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= p) { g += up / p; l += dn / p; } else { g = (g * (p - 1) + up) / p; l = (l * (p - 1) + dn) / p; }
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
// premier dépassement de chaque seuil après l'entrée (perte vérifiée dès la bougie d'arrivée, gain à partir de la suivante)
function excursion(cs, j, entry) {
  const up = UPS.map(() => Infinity), dn = DOWNS.map(() => Infinity);
  for (let k = j, last = Math.min(cs.length - 1, j + H); k <= last; k++) {
    for (let i = 0; i < DOWNS.length; i++) if (dn[i] === Infinity && cs[k].low <= entry * (1 - DOWNS[i] / 100)) dn[i] = k - j;
    if (k > j) for (let i = 0; i < UPS.length; i++) if (up[i] === Infinity && cs[k].high >= entry * (1 + UPS[i] / 100)) up[i] = k - j;
  }
  return { up, dn, done: j + H < cs.length };
}
function levelsCache(cs, s, step) {
  const piv = L.pivots(cs), atr = Z.atr(cs), cache = new Map();
  return end => {
    end = end - (end % step);
    if (!cache.has(end)) cache.set(end, atr[end] > 0 ? L.levelsAt(piv, end, atr[end], s) : []);
    return cache.get(end);
  };
}
const idxAtTime = (cs, t) => { let lo = 0, hi = cs.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (cs[m].time <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const overlap = (a, b, pad) => a.bottom - pad <= b.top && b.bottom - pad <= a.top;

function build(sym) {
  const cs = load(sym, '15m'), h1 = load(sym, '1h'), h4 = load(sym, '4h'), d1 = load(sym, '1d');
  const atr = Z.atr(cs), R = rsi(cs);
  const closes = cs.map(k => k.close), e50 = L.ema(closes, 50), e200 = L.ema(closes, 200);
  const s = { lookback: 500, minTouches: 2, tolerance: 'wide', minProfitPct: 1, feePct: 0.1 };
  const lv = levelsCache(cs, s, 4);
  const lv1 = levelsCache(h1, { lookback: 500, minTouches: 2, tolerance: 'normal' }, 1);
  const lv4 = levelsCache(h4, { lookback: 300, minTouches: 2, tolerance: 'normal' }, 1);
  const ltc = new Map();
  const ltAt = t => { const i = idxAtTime(d1, t - 86400); if (i < 60) return []; if (!ltc.has(i)) ltc.set(i, L.longTermLevels(d1.slice(0, i + 1), d1[i].close)); return ltc.get(i); };
  const roundStep = sym === 'BTCUSDT' ? [1000, 500] : [100, 50];
  const atr1 = Z.atr(h1), atr4 = Z.atr(h4);
  function features(j, z, isControl) {
    const t = cs[j].time, a = atr[j - 1], p = cs[j - 1].close, pad = p * 0.001;
    const f = {};
    f.width = (z.top - z.bottom) / a;
    f.dist = (p - z.top) / a;                       // distance au moment de l'arrivée (bougie d'avant)
    // chiffres ronds
    const nearRound = st => { const r = Math.round(((z.top + z.bottom) / 2) / st) * st; return r >= z.bottom - pad * 3 && r <= z.top + pad * 3 ? 1 : 0; };
    f.round1 = nearRound(roundStep[0]); f.round2 = nearRound(roundStep[1]);
    // volume profile sur 500 bougies : densité de volume dans la zone / densité moyenne
    let vz = 0, vt = 0, lo = Infinity, hi = -Infinity;
    for (let k = Math.max(0, j - 500); k < j; k++) {
      const c = cs[k], w = Math.max(c.high - c.low, 1e-9);
      vt += c.volume; lo = Math.min(lo, c.low); hi = Math.max(hi, c.high);
      const ov = Math.min(c.high, z.top) - Math.max(c.low, z.bottom);
      if (ov > 0) vz += c.volume * ov / w;
    }
    f.vp = (vz / Math.max(z.top - z.bottom, 1e-9)) / (vt / Math.max(hi - lo, 1e-9));
    // multi-timeframe
    const i1 = idxAtTime(h1, t - 3600), i4 = idxAtTime(h4, t - 14400);
    f.mtf1 = i1 > 50 ? (lv1(i1).some(l => overlap(l, z, pad)) ? 1 : 0) : 0;
    f.mtf4 = i4 > 50 ? (lv4(i4).some(l => overlap(l, z, pad)) ? 1 : 0) : 0;
    f.lt = ltAt(t).some(l => overlap(l, z, pad)) ? 1 : 0;
    // contexte
    f.trend = L.trendAt(e50, e200, atr, j - 1); // 'up' | 'down' | 'range'
    f.ema200 = (p - e200[j - 1]) / a;
    f.ema50 = (p - e50[j - 1]) / a;
    f.rsi = R[j - 1];
    f.drop8 = (cs[j - 9].close - p) / a;
    f.drop32 = (cs[j - 33].close - p) / a;
    let vs = 0; for (let k = j - 21; k < j - 1; k++) vs += cs[k].volume;
    f.vol = cs[j - 1].volume / (vs / 20);
    f.volArr = cs[j].volume / (vs / 20);
    f.hour = new Date(t * 1000).getUTCHours();
    f.atrPct = a / p * 100;
    // 1h / 4h tendance
    if (i4 > 210) { const c4 = h4.slice(0, i4 + 1).map(k => k.close); const a50 = L.ema(c4, 50), a200 = L.ema(c4, 200); f.trend4 = L.trendAt(a50, a200, atr4, i4); } else f.trend4 = 'range';
    if (!isControl) {
      f.touches = z.touches; f.lows = z.lows; f.highs = z.highs;
      f.age = j - z.lastIndex; f.span = z.lastIndex - z.firstIndex;
      const st = L.bounceStats(cs, z, { lookback: 500, minProfitPct: 1, feePct: 0.1 }, j - 1);
      f.tests = st.tests; f.bounces = st.bounces;
    }
    return f;
  }
  const ev = [], ctl = [];
  const lastArrival = new Map();
  for (let j = 1100; j < cs.length; j++) {
    const levels = lv(j - 1);
    const p = cs[j - 1].close;
    for (const z of levels) {
      if (!(z.top < p)) continue;                                   // support seulement (au-dessus : résistance)
      if (!(cs[j].low <= z.top && cs[j - 1].low > z.top)) continue; // arrivée
      const key = Math.round(z.price / (atr[j] || 1));
      if (lastArrival.has(key) && j - lastArrival.get(key) < 12) continue;
      lastArrival.set(key, j);
      const x = excursion(cs, j, z.top);
      ev.push(Object.assign({ sym, j, time: cs[j].time, entry: z.top, bottom: z.bottom, ctl: 0 }, features(j, z, false), x));
      // témoin : niveau au hasard sous le prix, touché par une bougie choisie au hasard
      for (let tries = 0; tries < 50; tries++) {
        const k = 1100 + Math.floor(rnd() * (cs.length - 1200));
        const pk = cs[k - 1].close, lowk = cs[k].low;
        if (!(lowk < pk) || cs[k - 1].low <= lowk) continue;
        const top = lowk + rnd() * (Math.min(pk, cs[k - 1].low) - lowk);
        const w = z.top - z.bottom, zz = { top, bottom: top - w };
        const xx = excursion(cs, k, top);
        ctl.push(Object.assign({ sym, j: k, time: cs[k].time, entry: top, bottom: top - w, ctl: 1 }, features(k, zz, true), xx));
        break;
      }
    }
  }
  return ev.concat(ctl);
}
const all = [];
for (const sym of ['BTCUSDT', 'ETHUSDT']) { const t = Date.now(); const r = build(sym); all.push(...r); console.log(sym, r.filter(x => !x.ctl).length, 'événements,', r.filter(x => x.ctl).length, 'témoins', (Date.now() - t) + 'ms'); }
fs.writeFileSync('/tmp/claude-0/s/593371116599/scratchpad/r8/events.json', JSON.stringify(all));
