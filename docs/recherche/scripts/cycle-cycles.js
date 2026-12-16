// Cycles complets des paliers (3 × 1 833 €, −2 %, +2 % net) à partir de chaque contact de la zone du 1er palier.
// Variables mesurées avec le passé seulement ; la suite (cycle) est déroulée sur les bougies 1h réelles.
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/';
const FEE = 0.001, N = 3, STEP = 0.02, GAIN = 0.02, TR = 5500 / 3, MAXH = 24 * 120;
const tgt = e => e * (1 + GAIN) / (1 - FEE) ** 2;
const out = [];
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json'));
  const d = JSON.parse(fs.readFileSync(D + 'data8/' + sym + '1d.json'));
  const bd = JSON.parse(fs.readFileSync(D + 'data8/BTCUSDT1d.json'));
  const dayIdx = (arr, t) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].time + 86400 <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }; // dernière bougie jour CLOSE avant t
  let lastEv = -1e9;
  for (let k = 24 * 30; k < h.length; k++) {
    let h24 = 0; for (let i = k - 24; i < k; i++) h24 = Math.max(h24, h[i].high);
    const lvl = h24 * (1 - STEP);
    if (h[k].low > lvl || h[k].time - lastEv < 86400) continue;
    const di = dayIdx(d, h[k].time); if (di < 200) continue;
    lastEv = h[k].time;
    const p1 = Math.min(h[k].open, lvl);
    // --- variables (passé) ---
    const cl = h.slice(k - 24, k), price = p1;
    const vol24 = cl.reduce((a, c) => a + (c.high - c.low) / c.close, 0) / 24 * 100;
    const c720 = h.slice(k - 720, k), vol30h = c720.reduce((a, c) => a + (c.high - c.low) / c.close, 0) / 720 * 100;
    const ago = n => d[di - n + 1].close, dd = n => (price / Math.max(...d.slice(di - n + 1, di + 1).map(c => c.high), h24) - 1) * 100;
    const rets = []; for (let i = di - 29; i <= di; i++) rets.push(Math.log(d[i].close / d[i - 1].close));
    const m = rets.reduce((a, x) => a + x, 0) / 30, vold = Math.sqrt(rets.reduce((a, x) => a + (x - m) ** 2, 0) / 29) * 100;
    let ema = d[di - 299 < 0 ? 0 : di - 299].close; for (let i = Math.max(1, di - 298); i <= di; i++) ema += (d[i].close - ema) * 2 / 201;
    const bdi = dayIdx(bd, h[k].time);
    const f = {
      vol24, volRatio: vol24 / vol30h, vold,
      tr200: (price / ago(200) - 1) * 100, tr50: (price / ago(50) - 1) * 100, tr7: (price / ago(7) - 1) * 100,
      dd30: dd(30), dd90: dd(90), ema200: (price / ema - 1) * 100,
      r24: (price / h[k - 24].close - 1) * 100, r72: (price / h[k - 72].close - 1) * 100,
      btc50: (bd[bdi].close / bd[bdi - 49].close - 1) * 100,
    };
    // --- suite : cycle complet ---
    let held = [{ e: p1, j: k }], sells = 0, realized = 0, maxHeld = 1, minLow = h[k].low, closeH = null, firstFull = null;
    const lat = {}; const checks = { 7: 168, 14: 336, 30: 720, 60: 1440, 90: 2160 };
    for (let j = k; j < h.length && j - k <= MAXH; j++) {
      const c = h[j];
      held = held.filter(t => { if (t.j < j && c.high >= tgt(t.e)) { sells++; realized += TR * (1 - FEE) / t.e * tgt(t.e) * (1 - FEE) - TR; return false; } return true; });
      if (!held.length) { closeH = j - k; break; }
      while (held.length < N) { const l = Math.min(...held.map(t => t.e)) * (1 - STEP); if (c.low > l) break; held.push({ e: Math.min(c.open, l), j }); }
      maxHeld = Math.max(maxHeld, held.length); if (held.length === N && firstFull == null) firstFull = j - k;
      minLow = Math.min(minLow, c.low);
      for (const [n, hh] of Object.entries(checks)) if (j - k === hh) lat[n] = realized + held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0);
    }
    const avail = (h.length - 1 - k);
    out.push({ sym, t: h[k].time, year: new Date(h[k].time * 1000).getUTCFullYear(), p1, f, closeH, avail, sells, realized, maxHeld, firstFull, mae: (minLow / p1 - 1) * 100, lat });
  }
}
fs.writeFileSync('cycles.json', JSON.stringify(out));
console.log('cycles', out.length, out.filter(e => e.sym === 'BTCUSDT').length, 'BTC', new Date(out[0].t * 1000).toISOString());
