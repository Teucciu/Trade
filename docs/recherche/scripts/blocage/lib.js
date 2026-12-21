// Banc d'essai paliers (mêmes règles que Ladder.backtest de l'app), généralisé :
// v = { steps: [s1, s2, s3…] % (s1 = sous le plus haut 24 h, sN = sous le palier le plus bas) | stepFn(i, n) ;
//       w: poids des tranches (P1, P2, …) ; gain ; topGain ; startOk(i) filtre de nouveau cycle }
const fs = require('fs');
const D = process.env.DATA || './'; // dossier contenant data9/ (bougies OKX 1h)
const FEE = 0.001, TOTAL = 5500;
function load(sym) {
  const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json'));
  const n = h.length;
  const hi24 = new Float64Array(n), vol24 = new Float64Array(n);
  for (let i = 24; i < n; i++) {
    let m = -Infinity, v = 0;
    for (let q = i - 24; q < i; q++) { m = Math.max(m, h[q].high); v += (h[q].high - h[q].low) / h[q].close; }
    hi24[i] = m; vol24[i] = v / 24 * 100;
  }
  // bougies jour (UTC) à partir des 1h ; pour chaque bougie 1h : dernier jour clôturé
  const days = []; const dayIdx = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const d = Math.floor(h[i].time / 86400);
    if (!days.length || days[days.length - 1].d !== d) days.push({ d, open: h[i].open, high: h[i].high, low: h[i].low, close: h[i].close });
    else { const x = days[days.length - 1]; x.high = Math.max(x.high, h[i].high); x.low = Math.min(x.low, h[i].low); x.close = h[i].close; }
    dayIdx[i] = days.length - 2; // dernier jour clôturé
  }
  const tr = (i, nd) => { const j = dayIdx[i]; return j - nd >= 0 ? (days[j].close / days[j - nd].close - 1) * 100 : null; };
  const vold = i => { const j = dayIdx[i]; if (j < 31) return null; const r = []; for (let q = j - 29; q <= j; q++) r.push(Math.log(days[q].close / days[q - 1].close)); const m = r.reduce((a, x) => a + x, 0) / r.length; return Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / (r.length - 1)) * 100; };
  const ema200 = new Float64Array(days.length); { const k = 2 / 201; let e = days[0].close; for (let q = 0; q < days.length; q++) { e = q ? days[q].close * k + e * (1 - k) : e; ema200[q] = e; } }
  const sma = (j, p) => { if (j - p + 1 < 0) return null; let s = 0; for (let q = j - p + 1; q <= j; q++) s += days[q].close; return s / p; };
  const tr50 = new Float64Array(n).fill(NaN), tr200 = new Float64Array(n).fill(NaN), vd = new Float64Array(n).fill(NaN), ab200 = new Int8Array(n), ab50 = new Int8Array(n);
  const cacheV = {}, cacheS = {};
  for (let i = 0; i < n; i++) {
    const j = dayIdx[i];
    const a = tr(i, 50); if (a != null) tr50[i] = a;
    const b = tr(i, 200); if (b != null) tr200[i] = b;
    if (!(j in cacheV)) cacheV[j] = vold(i); if (cacheV[j] != null) vd[i] = cacheV[j];
    if (j >= 200) ab200[i] = days[j].close >= sma(j, 200) ? 1 : -1;
    if (j >= 50) { if (!(j in cacheS)) cacheS[j] = sma(j, 50); ab50[i] = days[j].close >= cacheS[j] ? 1 : -1; }
  }
  return { sym, h, n, hi24, vol24, tr50, tr200, vd, ab200, ab50 };
}
function sim(X, k0, k1, v) {
  const h = X.h, w = v.w || [1, 1, 1], parts = w.length, wsum = w.reduce((a, x) => a + x, 0);
  const amt = w.map(x => TOTAL * x / wsum);
  const gain = (v.gain || 2) / 100, topGain = (v.topGain || v.gain || 2) / 100, topOn = topGain > gain;
  const sp = (e, g) => e * (1 + g) / (1 - FEE) ** 2;
  const stepAt = (i, n) => (v.stepFn ? v.stepFn(X, i, n) : (v.steps || [2, 2, 2, 2, 2])[n - 1]) / 100;
  let bagSells = 0, held = [], sells = 0, realized = 0, worst = 0, full = 0, inm = 0, skipped = 0, starts = 0, blockRun = 0, maxBlock = 0;
  for (let i = k0; i < k1; i++) {
    const c = h[i], pc = h[i - 1].close;
    for (let j = held.length - 1; j >= 0; j--) {
      const t = held[j]; if (t.i >= i) continue;
      const px = sp(t.e, t.top && topOn ? topGain : gain);
      if (c.high >= px) { realized += t.q * px * (1 - FEE) - t.a; sells++; held.splice(j, 1); }
    }
    if (v.bag && held.length >= v.bag.m) {
      const q = held.reduce((a, t) => a + t.q, 0), cost = held.reduce((a, t) => a + t.a, 0), old = held.every(t => t.i < i);
      const px = cost / ((1 - FEE) * q) * (1 + v.bag.g / 100); // revente du tout : coût total + g % net de frais
      if (old && c.high >= px) { realized += q * px * (1 - FEE) - cost; sells += held.length; bagSells++; held = []; }
    }
    const free = t => t.top && topOn && pc >= sp(t.e, gain);
    let lad = held.filter(t => !free(t));
    if (!lad.length && held.length < parts) {
      const lvl = X.hi24[i] * (1 - stepAt(i, 1));
      if (c.low <= lvl) {
        if (v.startOk && !v.startOk(X, i)) { /* cycle non lancé */ if (!v._sk) skipped++; v._sk = true; }
        else { const e = Math.min(c.open, lvl), a = amt[held.length]; held.push({ e, q: a * (1 - FEE) / e, a, i, top: true, n: 1 }); starts++; v._sk = false; }
      } else v._sk = false;
    }
    for (;;) {
      if (held.length >= parts) break;
      lad = held.filter(t => !free(t)); if (!lad.length) break;
      const lvl = Math.min(...lad.map(t => t.e)) * (1 - stepAt(i, lad.length + 1));
      if (c.low > lvl) break;
      const e = Math.min(c.open, lvl), a = amt[held.length];
      held.push({ e, q: a * (1 - FEE) / e, a, i, top: false, n: lad.length + 1 });
    }
    if (held.length >= parts) { full++; blockRun++; maxBlock = Math.max(maxBlock, blockRun); } else blockRun = 0;
    if (held.length) inm++;
    const lat = held.reduce((s, t) => s + t.q * c.close * (1 - FEE) - t.a, 0);
    worst = Math.min(worst, lat);
  }
  const last = h[k1 - 1].close, latent = held.reduce((s, t) => s + t.q * last * (1 - FEE) - t.a, 0);
  return { total: realized + latent, realized, latent, sells, worst, full: full / (k1 - k0), inm: inm / (k1 - k0), skipped, starts, maxBlock };
}
const WIN = 24 * 182, STEPW = 24 * 3;
function windows(X, from) { const out = []; const kA = X.h.findIndex(c => c.time >= (from || Date.UTC(2023, 5, 1) / 1000)); for (let k0 = kA; k0 + WIN <= X.n; k0 += STEPW) out.push(k0); return { kA, out }; }
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const med = a => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
const f0 = x => (x > 0 ? '+' : '') + Math.round(x).toLocaleString('fr-FR');
// évalue des variantes : renvoie lignes { name, mean, med, win, dmean, dmed, train, test, btc, eth, worst, full, sells, fullPeriod }
function evaluate(Xs, V, baseName, from) {
  const res = {}, meta = [];
  for (const X of Xs) { const { kA, out } = windows(X, from); for (const k0 of out) meta.push({ sym: X.sym, t: X.h[k0].time }); }
  for (const [name, v] of Object.entries(V)) {
    const r = [], full = [];
    for (const X of Xs) { const { kA, out } = windows(X, from); for (const k0 of out) r.push(sim(X, k0, k0 + WIN, v)); full.push(sim(X, kA, X.n, v)); }
    res[name] = { r, full };
  }
  const base = res[baseName].r, cut = Date.UTC(2025, 0, 1) / 1000;
  const rows = [];
  for (const name of Object.keys(V)) {
    const r = res[name].r, d = r.map((x, i) => x.total - base[i].total);
    const part = f => { const s = d.filter((_, i) => f(meta[i])), tt = r.filter((_, i) => f(meta[i])); return { win: 100 * s.filter(x => x > 0.5).length / s.length, dmean: mean(s), mean: mean(tt.map(x => x.total)) }; };
    rows.push({ name, mean: mean(r.map(x => x.total)), med: med(r.map(x => x.total)), win: 100 * d.filter(x => x > 0.5).length / d.length, dmean: mean(d), dmed: med(d),
      train: part(m => m.t < cut), test: part(m => m.t >= cut), btc: part(m => m.sym === 'BTCUSDT'), eth: part(m => m.sym === 'ETHUSDT'),
      worst: mean(r.map(x => x.worst)), full: 100 * mean(r.map(x => x.full)), sells: mean(r.map(x => x.sells)), maxBlockD: mean(r.map(x => x.maxBlock)) / 24,
      neg: 100 * r.filter(x => x.total < 0).length / r.length, fullPeriod: res[name].full.reduce((a, x) => a + x.total, 0) });
  }
  return rows;
}
function print(rows) {
  console.log('variante'.padEnd(34), 'moy'.padStart(6), 'méd'.padStart(6), '| bat base', 'Δmoy', 'Δméd', '| 23-24: gagne Δ', '| 25-26: gagne Δ', '| BTC Δ', 'ETH Δ', '| fenêtres<0', '| pire lat', '| 3 achetés', 'bloc max j', '| ventes', '| 2023→2026');
  for (const x of rows) console.log(x.name.padEnd(34), f0(x.mean).padStart(6), f0(x.med).padStart(6), '|', (x.win.toFixed(0) + ' %').padStart(5), f0(x.dmean).padStart(5), f0(x.dmed).padStart(5),
    '|', (x.train.win.toFixed(0) + ' %').padStart(5), f0(x.train.dmean).padStart(5), '|', (x.test.win.toFixed(0) + ' %').padStart(5), f0(x.test.dmean).padStart(5), '|', f0(x.btc.dmean).padStart(5), f0(x.eth.dmean).padStart(5),
    '|', (x.neg.toFixed(0) + ' %').padStart(5), '|', f0(x.worst).padStart(6), '|', (x.full.toFixed(0) + ' %').padStart(4), x.maxBlockD.toFixed(0).padStart(4), '|', x.sells.toFixed(0).padStart(4), '|', f0(x.fullPeriod).padStart(7));
}
module.exports = { load, sim, evaluate, print, windows, WIN, mean, med, f0 };
