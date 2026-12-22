/*
 * Chance de rebond : pour chaque prix sous le marché, probabilité que le prix remonte de +2 % net en 72 h au plus
 * s'il est touché dans les 24 h. La ZONE est le prix le plus haut où cette chance atteint 80 %.
 * Régression logistique à 8 variables apprise sur 9 ans de BTC / ETH (docs/memoire.md §19), toujours notée sur des
 * bougies TERMINÉES. `MODELS` : à chaque date, le modèle appris seulement sur ce qui précède (backtest honnête).
 * La strategy unique : 3 paliers à partir de la zone, espacés de 2 %, chacun revendu à +2 % net,
 * ou au prix du marché au bout de 7 jours.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./phase.js'), require('./ladder.js'));
  else root.Rebound = factory(root.Phase, root.Ladder);
})(typeof window !== 'undefined' ? window : globalThis, function (Phase, Ladder) {
  'use strict';

  const MIN = 80;            // % : chance exigée pour ouvrir un cycle
  const STEP = 0.25, MAX = 15; // prix examinés : de 0 à 15 % sous le marché
  const WARM = 720;          // bougies 1h nécessaires avant la première note (volume habituel sur 30 jours)
  const DAILY = Phase.DAILY; // bougies jour à charger

  // w = [constante, ln(repli + 1), ln(écart + 1), ln(agitation 24 h), ln(agitation 30 j), repli / agitation, ln(volume), RSI jour, acheteurs]
  const MODELS = [
    { from: 1577836800, w: [0.1081, 0.1515, 0.1003, 1.7263, 0.0626, 0.2148, 0.0531, -0.1911, 1.4684] },
    { from: 1593561600, w: [0.1476, 0.0416, 0.0219, 1.7075, 0.2055, 0.3141, -0.0392, -0.0018, 1.8621] },
    { from: 1609459200, w: [0.497, 0.0471, 0.1068, 1.6956, -0.0095, 0.1632, -0.1215, 0.1744, 1.3984] },
    { from: 1625097600, w: [0.356, 0.2193, 0.1341, 1.5532, -0.0712, 0.0132, -0.1717, 0.3076, 1.1959] },
    { from: 1640995200, w: [0.5506, 0.1727, 0.1141, 1.7086, -0.1337, 0.1402, -0.1973, 0.4644, 0.0837] },
    { from: 1656633600, w: [0.7577, 0.0296, 0.1746, 1.9072, -0.2092, 0.1913, -0.3503, 0.3884, 0.0654] },
    { from: 1672531200, w: [0.7105, 0.0326, 0.1575, 1.8279, -0.1508, 0.2012, -0.3445, 0.2878, 0.064] },
    { from: 1688169600, w: [0.7817, 0.0225, 0.1629, 1.7558, -0.1775, 0.219, -0.3029, 0.2994, 0.0086] },
    { from: 1704067200, w: [0.9264, -0.0049, 0.1591, 1.7512, -0.2594, 0.2857, -0.3361, 0.2944, 0.0255] },
    { from: 1719792000, w: [0.9824, 0.0139, 0.1695, 1.7695, -0.3261, 0.2844, -0.3713, 0.3334, 0.0427] },
    { from: 1735689600, w: [1.0568, -0.0404, 0.1891, 1.8209, -0.3502, 0.3457, -0.3976, 0.3197, 0.0955] },
    { from: 1751328000, w: [1.1487, -0.0947, 0.1903, 1.9082, -0.388, 0.4467, -0.4527, 0.2805, -0.0325] },
    { from: 1767225600, w: [1.1742, -0.1215, 0.1868, 1.9497, -0.4021, 0.5309, -0.4627, 0.2732, -0.0454] },
    { from: 1782864000, w: [1.0975, -0.1201, 0.1849, 1.9553, -0.3635, 0.5588, -0.5094, 0.2556, -0.0591] },
    { from: 1797811200, w: [1.0308, -0.1112, 0.1847, 1.9137, -0.3119, 0.5648, -0.4997, 0.3223, -0.5156] }, // toutes les données
  ];
  function modelAt(t) {
    let m = MODELS[0];
    for (const x of MODELS) if (x.from <= t) m = x;
    return m.w;
  }

  const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  /** Chance (%) au prix `level` ; f : variables de l'heure (each / now), w : modèle. */
  function chance(f, level, w) {
    const drop = Math.max(0, (1 - level / f.open) * 100), dep = Math.max(0.1, (1 - level / f.hi24) * 100), v = Math.max(0.1, f.vol24);
    const z = w[0] + w[1] * Math.log(dep + 1) + w[2] * Math.log(drop + 1) + w[3] * Math.log(v) + w[4] * Math.log(Math.max(0.3, f.vold))
      + w[5] * Math.min(25, dep / v) / 10 + w[6] * Math.log(clip(f.volr, 0.2, 6)) + w[7] * (f.rsi / 50 - 1) + w[8] * f.flow;
    return 100 / (1 + Math.exp(-z));
  }

  /** Prix le plus haut (pas de 0,25 %) où la chance atteint `min` ; null si aucun jusqu'à −15 %. */
  function zone(f, w, min) {
    const m = min || MIN;
    for (let k = 0; k * STEP <= MAX; k++) {
      const p = f.open * (1 - (k * STEP) / 100), c = chance(f, p, w);
      if (c >= m) return { price: p, chance: c, drop: k * STEP };
    }
    return null;
  }

  /** Variables connues à l'ouverture de chaque bougie 1h : fn(i, f) ; f = null tant qu'il manque de l'historique (objet réutilisé). */
  function each(h1, daily, fn) {
    const n = h1.length, rsi = Phase.rsi(daily, 14), vold = new Float64Array(daily.length).fill(NaN);
    const r = daily.map((k, i) => (i ? Math.log(k.close / daily[i - 1].close) : NaN));
    for (let i = 30; i < daily.length; i++) {
      let m = 0, s = 0;
      for (let q = i - 29; q <= i; q++) m += r[q] / 30;
      for (let q = i - 29; q <= i; q++) s += (r[q] - m) ** 2;
      vold[i] = Math.sqrt(s / 29) * 100;
    }
    const rng = k => ((k.high - k.low) / k.close) * 100;
    const clv = k => (k.high > k.low ? ((k.close - k.low) - (k.high - k.close)) / (k.high - k.low) : 0) * (k.volume || 0);
    let d = -1, v24 = 0, vol24 = 0, vol720 = 0, num = 0, den = 0;
    const f = {};
    for (let i = 0; i < n; i++) {
      const t = h1[i].time;
      while (d + 1 < daily.length && daily[d + 1].time + 86400 <= t) d++;
      let ok = false;
      if (i >= WARM && d >= 45 && vold[d] > 0 && vol720 > 0 && den > 0) {
        let hi = -Infinity;
        for (let q = i - 24; q < i; q++) hi = Math.max(hi, h1[q].high);
        f.open = h1[i].open; f.hi24 = hi; f.vol24 = v24 / 24; f.vold = vold[d]; f.volr = (vol24 / 24) / (vol720 / WARM); f.rsi = rsi[d]; f.flow = num / den; f.time = t;
        ok = true;
      }
      fn(i, ok ? f : null);
      const k = h1[i], v = k.volume || 0;
      v24 += rng(k); vol24 += v; vol720 += v; num += clv(k); den += v;
      if (i >= 24) { v24 -= rng(h1[i - 24]); vol24 -= h1[i - 24].volume || 0; }
      if (i >= 168) { num -= clv(h1[i - 168]); den -= h1[i - 168].volume || 0; }
      if (i >= WARM) vol720 -= h1[i - WARM].volume || 0;
    }
  }

  /** Prix de la zone connu à l'ouverture de chaque bougie 1h (NaN : pas de zone, rien à acheter). */
  function levels(h1, daily, min) {
    const out = new Float64Array(h1.length).fill(NaN);
    each(h1, daily, (i, f) => { const z = f && zone(f, modelAt(f.time), min); if (z) out[i] = z.price; });
    return out;
  }

  /**
   * État actuel. h1 : la dernière bougie est l'heure en cours ; daily : jours terminés ; price : prix en direct.
   * → { f, zone, now (chance au prix actuel), profile: [{ price, drop, chance }], best } ou null.
   */
  function now(h1, daily, price) {
    if (!h1 || !daily || h1.length <= WARM) return null;
    let f = null;
    const from = h1.length - WARM - 1; // une seule note à calculer : la dernière
    each(h1.slice(from), daily, (i, x) => { if (i === WARM && x) f = Object.assign({}, x); });
    if (!f) return null;
    const w = modelAt(f.time), p = price > 0 ? price : f.open, profile = [];
    for (let k = 0; k * STEP <= MAX; k++) { const q = f.open * (1 - (k * STEP) / 100); profile.push({ price: q, drop: k * STEP, chance: chance(f, q, w) }); }
    return { f, w, zone: zone(f, w), now: chance(f, Math.min(p, f.open), w), profile, best: profile.reduce((a, x) => (x.chance > a.chance ? x : a)) };
  }

  /**
   * Verdict : 'buy' (prix dans la zone ou plus bas), 'order' (zone plus bas : ordre limite à poser), 'wait' (aucune zone).
   * near : la zone est à moins de 1 %.
   */
  function verdict(s, price) {
    if (!s || !(price > 0)) return null;
    if (!s.zone) return { kind: 'wait' };
    const dist = (price / s.zone.price - 1) * 100;
    if (dist <= 0) return { kind: 'buy', price, chance: s.now, dist };
    return { kind: 'order', price: s.zone.price, chance: s.zone.chance, dist, near: dist <= 1 };
  }

  /**
   * Rejoue la strategy sur des bougies 1h. lv : levels(h1, daily). o : { startIndex, endIndex, always } ; always : 1er achat à −2 %
   * sous le plus haut 24 h sans condition ; maxHours : 0 = jamais de sortie forcée (comparaisons). Aucun achat et vente du même palier dans la même bougie.
   * → { trades, equity, held, stats } en € (capital totalEur coupé en parts).
   */
  function backtest(h1, lv, c, o) {
    o = o || {};
    const start = Math.max(o.startIndex || 0, 24), end = Math.min(o.endIndex || h1.length, h1.length), fee = 1 - c.feePct / 100, hold = (o.maxHours == null ? c.maxDays * 24 : o.maxHours) || Infinity, part = Ladder.trancheEur(c), k = 1 - c.stepPct / 100;
    const held = [], trades = [], equity = [];
    let realized = 0, worst = 0, full = 0, inMarket = 0, cycles = 0, lastSell = -1, peak = c.totalEur, maxDd = 0, zoned = 0;
    const value = p => held.reduce((a, x) => a + (part * fee / x.entry) * p * fee - part, 0);
    const buy = (i, price) => held.push({ entry: price, i, time: h1[i].time, n: held.length + 1, sell: Ladder.sellPrice(c, price) });
    for (let i = start; i < end; i++) {
      const q = h1[i];
      for (let j = held.length - 1; j >= 0; j--) {
        const x = held[j];
        const late = i - x.i >= hold; // 7 jours passés : vente au marché à l'ouverture
        if (x.i >= i || (!late && q.high < x.sell)) continue;
        const exit = late ? q.open : x.sell, pnl = part * ((exit / x.entry) * fee * fee - 1);
        realized += pnl; lastSell = i;
        trades.push({ entry: x.entry, exit, entryTime: x.time, exitTime: q.time, netPct: (pnl / part) * 100, pnlEur: pnl, n: x.n, bars: i - x.i, outcome: late ? 'time' : 'target' });
        held.splice(j, 1);
      }
      let l = lv[i];
      if (o.always) { l = -Infinity; for (let z = i - 24; z < i; z++) l = Math.max(l, h1[z].high); l *= k; }
      if (l > 0) zoned++;
      if (!held.length && lastSell < i && q.low <= l) { buy(i, Math.min(q.open, l)); cycles++; }
      while (held.length && held.length < c.parts) {
        const next = Math.min(...held.map(x => x.entry)) * k;
        if (q.low > next) break;
        buy(i, Math.min(q.open, next));
      }
      const lat = value(q.close), v = c.totalEur + realized + lat;
      equity.push({ time: q.time, value: v });
      worst = Math.min(worst, lat); peak = Math.max(peak, v); maxDd = Math.max(maxDd, ((peak - v) / peak) * 100);
      if (held.length >= c.parts) full++;
      if (held.length) inMarket++;
    }
    const n = end - start, bars = trades.map(x => x.bars).sort((a, b) => a - b), last = n > 0 ? h1[end - 1].close : 0, latent = n > 0 ? value(last) : 0;
    const stats = n > 0 ? {
      profitEur: realized + latent, realizedEur: realized, latentEur: latent, returnPct: ((realized + latent) / c.totalEur) * 100, sells: trades.length, wins: trades.filter(x => x.pnlEur > 0).length, cycles,
      medianHours: bars.length ? bars[bars.length >> 1] : 0, worstLatentEur: worst, maxDrawdownPct: maxDd, fullPct: (full / n) * 100, inMarketPct: (inMarket / n) * 100,
      zonePct: (zoned / n) * 100, holdPct: (last / h1[start].open - 1) * 100,
    } : null;
    return { trades, equity, held, stats };
  }

  return { MIN, STEP, MAX, WARM, DAILY, MODELS, modelAt, chance, zone, each, levels, now, verdict, backtest };
});
