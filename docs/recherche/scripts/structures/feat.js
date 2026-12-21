// variables connues à la clôture de la bougie i (rien du futur)
function ema(a, p) { const k = 2 / (p + 1), o = new Float64Array(a.length); o[0] = a[0]; for (let i = 1; i < a.length; i++) o[i] = a[i] * k + o[i - 1] * (1 - k); return o; }
function rsi(cl, p) { const o = new Float64Array(cl.length).fill(50); let g = 0, l = 0; for (let i = 1; i < cl.length; i++) { const d = cl[i] - cl[i - 1]; const up = Math.max(d, 0), dn = Math.max(-d, 0); if (i <= p) { g += up / p; l += dn / p; } else { g = (g * (p - 1) + up) / p; l = (l * (p - 1) + dn) / p; } o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return o; }
function rollMin(a, w) { const n = a.length, o = new Float64Array(n), dq = []; for (let i = 0; i < n; i++) { while (dq.length && a[dq[dq.length - 1]] >= a[i]) dq.pop(); dq.push(i); while (dq[0] <= i - w) dq.shift(); o[i] = a[dq[0]]; } return o; }
function rollMax(a, w) { const n = a.length, o = new Float64Array(n), dq = []; for (let i = 0; i < n; i++) { while (dq.length && a[dq[dq.length - 1]] <= a[i]) dq.pop(); dq.push(i); while (dq[0] <= i - w) dq.shift(); o[i] = a[dq[0]]; } return o; }
function rollMean(a, w) { const n = a.length, o = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) { s += a[i]; if (i >= w) s -= a[i - w]; o[i] = s / Math.min(i + 1, w); } return o; }
function build(c) {
  const n = c.length, cl = c.map(k => k.close), lo = c.map(k => k.low), hi = c.map(k => k.high), vo = c.map(k => k.volume);
  const F = { n, cl, lo, hi, vo };
  F.ret = k => i => (i >= k ? cl[i] / cl[i - k] - 1 : 0);
  F.ema200 = ema(cl, 200); F.ema50 = ema(cl, 50); F.ema20 = ema(cl, 20);
  F.ema200d = ema(cl, 200 * 24);
  F.rsi14 = rsi(cl, 14); F.rsi56 = rsi(cl, 56);
  F.min24 = rollMin(lo, 24); F.max24 = rollMax(hi, 24); F.min168 = rollMin(lo, 168); F.max168 = rollMax(hi, 168); F.max720 = rollMax(hi, 720); F.min720 = rollMin(lo, 720);
  const rng = c.map(k => k.high / k.low - 1); F.rng = rng;
  F.rng24 = new Float64Array(n); for (let i = 0; i < n; i++) F.rng24[i] = F.max24[i] / F.min24[i] - 1;
  F.rng24m = rollMean(F.rng24, 720);
  F.vm = rollMean(vo, 720); F.vratio = vo.map((v, i) => v / (F.vm[i] || 1));
  F.atr = rollMean(rng, 24); F.atr30 = rollMean(rng, 720);
  F.hour = c.map(k => new Date(k.time * 1000).getUTCHours());
  F.wd = c.map(k => new Date(k.time * 1000).getUTCDay());
  F.dom = c.map(k => new Date(k.time * 1000).getUTCDate());
  F.mon = c.map(k => new Date(k.time * 1000).getUTCMonth());
  // jour précédent (UTC) : plus bas / plus haut
  F.pdl = new Float64Array(n).fill(NaN); F.pdh = new Float64Array(n).fill(NaN); F.dayLo = new Float64Array(n); F.dayOpen = new Float64Array(n);
  { let curLo = Infinity, curHi = -Infinity, pl = NaN, ph = NaN, day = -1, open = 0;
    for (let i = 0; i < n; i++) { const d = Math.floor(c[i].time / 86400); if (d !== day) { if (day >= 0) { pl = curLo; ph = curHi; } curLo = Infinity; curHi = -Infinity; day = d; open = c[i].open; } curLo = Math.min(curLo, lo[i]); curHi = Math.max(curHi, hi[i]); F.pdl[i] = pl; F.pdh[i] = ph; F.dayLo[i] = curLo; F.dayOpen[i] = open; } }
  // bougies rouges consécutives
  F.reds = new Int16Array(n); for (let i = 1; i < n; i++) F.reds[i] = c[i].close < c[i].open ? F.reds[i - 1] + 1 : 0;
  F.greens = new Int16Array(n); for (let i = 1; i < n; i++) F.greens[i] = c[i].close > c[i].open ? F.greens[i - 1] + 1 : 0;
  F.lwick = c.map(k => (Math.min(k.open, k.close) - k.low) / ((k.high - k.low) || 1e-9));
  F.body = c.map(k => (k.close - k.open) / ((k.high - k.low) || 1e-9));
  return F;
}
module.exports = { build, ema, rsi, rollMin, rollMax, rollMean };
