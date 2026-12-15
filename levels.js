/*
 * Analyse Spot : supports, résistances, zones de stagnation, tendance, conseil d'entrée.
 * Logique pure (navigateur : objet global `Levels` ; Node : module.exports).
 *
 * - Pivot = plus haut (ou plus bas) local, confirmé seulement K bougies plus tard.
 * - Niveau = pivots proches regroupés (tolérance × ATR) ; plus il y a de touches, plus il est solide.
 * - Stagnation = période où l'amplitude reste faible par rapport à la volatilité habituelle.
 */
(function (root) {
  'use strict';

  const Z = typeof module !== 'undefined' && module.exports ? require('./zones.js') : root.Zones;
  const K = 3;
  const TOL = { tight: 0.25, normal: 0.4, wide: 0.6 };
  const MIN_CANDLES = 30;

  function pivots(candles, k = K) {
    const out = [];
    for (let i = k; i < candles.length - k; i++) {
      let hi = true, lo = true;
      for (let j = i - k; j <= i + k && (hi || lo); j++) {
        if (j === i) continue;
        const before = j < i;
        if (before ? candles[j].high >= candles[i].high : candles[j].high > candles[i].high) hi = false;
        if (before ? candles[j].low <= candles[i].low : candles[j].low < candles[i].low) lo = false;
      }
      if (hi) out.push({ index: i, confirm: i + k, kind: 'high', price: candles[i].high });
      if (lo) out.push({ index: i, confirm: i + k, kind: 'low', price: candles[i].low });
    }
    return out;
  }

  /** Niveaux à la bougie `end` à partir de pivots déjà calculés (aucun pivot non confirmé). */
  function levelsAt(piv, end, atrValue, s) {
    const lookback = s.lookback || 300;
    const tol = (TOL[s.tolerance] || TOL.normal) * atrValue;
    const pts = piv.filter(p => p.confirm <= end && p.index >= end - lookback).sort((a, b) => a.price - b.price);
    const clusters = [];
    for (const p of pts) {
      const c = clusters[clusters.length - 1];
      if (c && p.price - c.sum / c.n <= tol) { c.sum += p.price; c.n++; c.pts.push(p); } else clusters.push({ sum: p.price, n: 1, pts: [p] });
    }
    const minW = 0.25 * atrValue;
    return clusters
      .filter(c => c.n >= (s.minTouches || 2))
      .map(c => {
        const price = c.sum / c.n;
        let bottom = Math.min(...c.pts.map(p => p.price)), top = Math.max(...c.pts.map(p => p.price));
        if (top - bottom < minW) { bottom = Math.min(bottom, price - minW / 2); top = Math.max(top, price + minW / 2); }
        return {
          price, top, bottom, touches: c.n,
          highs: c.pts.filter(p => p.kind === 'high').length,
          lows: c.pts.filter(p => p.kind === 'low').length,
          firstIndex: Math.min(...c.pts.map(p => p.index)),
          lastIndex: Math.max(...c.pts.map(p => p.index)),
        };
      });
  }

  function findLevels(candles, s, end) {
    if (!candles || candles.length < MIN_CANDLES) return [];
    end = end == null ? candles.length - 1 : end;
    const a = Z.atr(candles)[end];
    if (!(a > 0)) return [];
    return levelsAt(pivots(candles), end, a, s || {});
  }

  function ema(values, period) {
    const out = new Array(values.length);
    const m = 2 / (period + 1);
    let e = values[0];
    for (let i = 0; i < values.length; i++) { e = i ? values[i] * m + e * (1 - m) : values[0]; out[i] = e; }
    return out;
  }

  /** Tendance : pente de l'EMA 50 sur 20 bougies, rapportée à l'ATR. */
  function trendAt(emaArr, atrArr, end) {
    if (end < 70 || !(atrArr[end] > 0)) return 'range';
    const slope = (emaArr[end] - emaArr[end - 20]) / atrArr[end];
    return slope > 3 ? 'up' : slope < -3 ? 'down' : 'range';
  }
  function trend(candles, end) {
    end = end == null ? candles.length - 1 : end;
    return trendAt(ema(candles.map(k => k.close), 50), Z.atr(candles), end);
  }

  /** Zones de stagnation : fenêtres de `window` bougies dont l'amplitude ≤ maxAtr × ATR médian. */
  function consolidations(candles, opts) {
    const o = Object.assign({ window: 12, maxAtr: 1.5, lookback: 300, max: 5 }, opts || {});
    const n = candles.length;
    if (n < MIN_CANDLES) return [];
    const from = Math.max(0, n - o.lookback);
    const a = Z.atr(candles).slice(from).filter(x => x > 0).sort((x, y) => x - y);
    if (!a.length) return [];
    const limit = o.maxAtr * a[Math.floor(a.length / 2)];
    const boxes = [];
    for (let i = from + o.window - 1; i < n; i++) {
      let hi = -Infinity, lo = Infinity;
      for (let j = i - o.window + 1; j <= i; j++) { hi = Math.max(hi, candles[j].high); lo = Math.min(lo, candles[j].low); }
      if (hi - lo > limit) continue;
      const start = i - o.window + 1, last = boxes[boxes.length - 1];
      if (last && start <= last.endIndex + 1) {
        last.endIndex = i; last.top = Math.max(last.top, hi); last.bottom = Math.min(last.bottom, lo);
      } else boxes.push({ startIndex: start, endIndex: i, top: hi, bottom: lo });
    }
    // bords : on retire les bougies d'arrivée et de sortie (clôture loin du centre de la zone)
    for (const bx of boxes) {
      const closes = candles.slice(bx.startIndex, bx.endIndex + 1).map(k => k.close).sort((x, y) => x - y);
      const mid = closes[Math.floor(closes.length / 2)], tol = limit * 0.25;
      while (bx.endIndex - bx.startIndex > o.window && Math.abs(candles[bx.startIndex].close - mid) > tol) bx.startIndex++;
      while (bx.endIndex - bx.startIndex > o.window && Math.abs(candles[bx.endIndex].close - mid) > tol) bx.endIndex--;
      bx.top = -Infinity; bx.bottom = Infinity;
      for (let j = bx.startIndex; j <= bx.endIndex; j++) { bx.top = Math.max(bx.top, candles[j].high); bx.bottom = Math.min(bx.bottom, candles[j].low); }
    }
    return boxes.slice(-o.max);
  }

  /**
   * Conseil Spot (achat seulement).
   * Sans position : entrée = haut du support le plus proche sous le prix, objectif = bas de la résistance au-dessus.
   *   états : buy (prix dans la zone d'achat), wait, tooNarrow (gain net < minimum), downtrend, none.
   * Avec position {entry} : prix de revente minimum (frais + gain minimum) ; états : hold, sell. Jamais de vente à perte.
   */
  function advise(candles, price, s, position) {
    s = s || {};
    const fee = (s.feePct == null ? 0.1 : s.feePct) / 100;
    const minProfit = (s.minProfitPct == null ? 1 : s.minProfitPct) / 100;
    const base = { state: 'none', trend: 'range', levels: [], boxes: [], support: null, resistance: null, entry: null, target: null, stop: null, netPct: null, distancePct: null };
    if (!candles || candles.length < MIN_CANDLES || !(price > 0)) return base;

    const end = candles.length - 1;
    const atrArr = Z.atr(candles);
    const a = atrArr[end];
    const levels = levelsAt(pivots(candles), end, a, s);
    const tr = trendAt(ema(candles.map(k => k.close), 50), atrArr, end);
    const out = Object.assign(base, { trend: tr, levels, boxes: consolidations(candles, { lookback: s.lookback || 300 }) });

    const support = levels.filter(l => l.bottom <= price).sort((x, y) => y.price - x.price)[0] || null;
    out.support = support;

    if (position && position.entry > 0) {
      const breakEven = (position.entry * (1 + fee)) / (1 - fee);
      const minSell = breakEven * (1 + minProfit);
      const resistance = levels.filter(l => l.bottom > price).sort((x, y) => x.price - y.price)[0] || null;
      const target = resistance ? Math.max(resistance.bottom, minSell) : minSell;
      return Object.assign(out, {
        resistance, breakEven, minSell, target, entry: position.entry,
        pnlPct: ((price * (1 - fee)) / (position.entry * (1 + fee)) - 1) * 100,
        distancePct: ((target - price) / price) * 100,
        state: price >= target ? 'sell' : 'hold',
      });
    }

    if (!support) return out;
    const entry = support.top;
    const resistance = levels.filter(l => l.bottom > Math.max(price, entry)).sort((x, y) => x.price - y.price)[0] || null;
    const target = resistance ? resistance.bottom : entry + 3 * a;
    const netPct = ((target * (1 - fee)) / (entry * (1 + fee)) - 1) * 100;
    Object.assign(out, {
      resistance, entry, target, netPct,
      stop: s.stopPct > 0 ? entry * (1 - s.stopPct / 100) : null,
      distancePct: Math.max(0, ((price - entry) / price) * 100),
    });
    if (tr === 'down' && s.avoidDowntrend) out.state = 'downtrend';
    else if (netPct < minProfit * 100) out.state = 'tooNarrow';
    else if (price <= entry) out.state = 'buy';
    else out.state = 'wait';
    return out;
  }

  const api = { K, TOL, pivots, levelsAt, findLevels, ema, trendAt, trend, consolidations, advise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);
