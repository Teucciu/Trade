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

  /**
   * Tendance : EMA 50 nettement sous (ou au-dessus de) l'EMA 200 → baisse (ou hausse) durable ;
   * sinon pente de l'EMA 50 sur 20 bougies, rapportée à l'ATR (mouvement rapide).
   */
  function trendAt(e50, e200, atrArr, end) {
    const a = atrArr[end];
    if (end < 70 || !(a > 0)) return 'range';
    if (end >= 200) {
      const gap = (e50[end] - e200[end]) / a;
      if (gap < -2) return 'down';
      if (gap > 2) return 'up';
    }
    const slope = (e50[end] - e50[end - 20]) / a;
    return slope > 3 ? 'up' : slope < -3 ? 'down' : 'range';
  }
  function emas(candles) {
    const closes = candles.map(k => k.close);
    return { e50: ema(closes, 50), e200: ema(closes, 200) };
  }
  function trend(candles, end) {
    end = end == null ? candles.length - 1 : end;
    const { e50, e200 } = emas(candles);
    return trendAt(e50, e200, Z.atr(candles), end);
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
   * Côté d'un niveau par rapport au prix : 's' (support) ou 'r' (résistance).
   * Prix dans la zone : on regarde d'où il vient (dernière clôture hors de la zone, bougies ≤ end) :
   * arrivé par le haut → support ; par le bas → résistance.
   */
  function sideOf(l, price, candles, end) {
    if (l.top < price) return 's';
    if (l.bottom > price) return 'r';
    if (candles) {
      for (let k = Math.min(end, candles.length - 1), stop = Math.max(0, k - 500); k >= stop; k--) {
        const c = candles[k].close;
        if (c > l.top) return 's';
        if (c < l.bottom) return 'r';
      }
    }
    return 's';
  }
  const withSides = (levels, price, candles, end) => levels.map(l => Object.assign({}, l, { side: sideOf(l, price, candles, end) }));

  /**
   * Plan d'achat (sans position) à partir de niveaux déjà calculés. Partagé par advise() et le backtest.
   * `candles`/`end` (facultatifs) : bougies connues, pour savoir d'où vient le prix quand il est dans une zone.
   */
  function planFromLevels(levels, price, a, tr, s, candles, end) {
    const fee = (s.feePct == null ? 0.1 : s.feePct) / 100;
    const minProfit = (s.minProfitPct == null ? 1 : s.minProfitPct) / 100;
    const side = l => (l.side || sideOf(l, price, candles, end));
    let support = null;
    for (const l of levels) if (side(l) === 's' && (!support || l.price > support.price)) support = l;
    if (!support) return { state: 'none', support: null };
    const entry = support.top;
    let resistance = null;
    for (const l of levels) if (l !== support && side(l) === 'r' && l.bottom > entry && (!resistance || l.price < resistance.price)) resistance = l;
    const target = resistance ? resistance.bottom : entry + 3 * a;
    const netPct = ((target / entry) * (1 - fee) ** 2 - 1) * 100; // spot (OKX, Binance) : frais sur les coins reçus puis sur les USDT reçus
    const plan = {
      support, resistance, entry, target, netPct,
      stop: s.stopPct > 0 ? entry * (1 - s.stopPct / 100) : null,
      distancePct: Math.max(0, ((price - entry) / price) * 100),
    };
    if (tr === 'down' && s.avoidDowntrend) plan.state = 'downtrend';
    else if (netPct < minProfit * 100) plan.state = 'tooNarrow';
    else if (price <= entry) plan.state = 'buy';
    else plan.state = 'wait';
    return plan;
  }

  const HORIZON = 100; // bougies laissées à une zone pour rebondir

  /**
   * Historique d'une zone, bougies ≤ end seulement (lookback) :
   *  - arrivée = une bougie entre dans la zone alors que la précédente était entièrement au-dessus ;
   *  - rebond = le prix atteint le gain minimum net de frais (depuis le haut de la zone) avant une clôture sous la zone,
   *    dans les HORIZON bougies suivantes ; une arrivée encore indécise (trop récente) n'est pas comptée ;
   *  - rebond moyen = plus haut atteint avant cassure, en % du haut de la zone.
   */
  function bounceStats(candles, level, s, end) {
    s = s || {};
    const fee = (s.feePct == null ? 0.1 : s.feePct) / 100;
    const minProfit = (s.minProfitPct == null ? 1 : s.minProfitPct) / 100;
    const goal = (level.top * (1 + minProfit)) / (1 - fee) ** 2;
    const from = Math.max(1, end - (s.lookback || 300));
    let tests = 0, bounces = 0, sum = 0;
    for (let j = from; j <= end; j++) {
      if (!(candles[j].low <= level.top && candles[j - 1].low > level.top)) continue;
      let maxHigh = -Infinity, broken = candles[j].close < level.bottom; // traverser la zone en clôturant dessous = cassure
      const last = broken ? j : Math.min(end, j + HORIZON);
      for (let k = j + 1; k <= last; k++) {
        if (candles[k].close < level.bottom) { broken = true; break; }
        maxHigh = Math.max(maxHigh, candles[k].high);
      }
      const reached = maxHigh >= goal;
      if (!reached && !broken && j + HORIZON > end) continue; // trop récent pour conclure
      tests++;
      if (reached) bounces++;
      sum += maxHigh > -Infinity ? Math.max(0, (maxHigh / level.top - 1) * 100) : 0;
    }
    return { tests, bounces, avgBouncePct: tests ? sum / tests : 0 };
  }

  /**
   * Bougie de rebond sur une zone : elle descend dans la zone (plus bas ≤ haut) et clôture au-dessus.
   * mode 'volume' : en plus, volume ≥ moyenne des 20 bougies précédentes (sans données de volume : non).
   */
  function isRebound(candles, j, level, mode) {
    const c = candles[j];
    if (!c || !(c.low <= level.top && c.close > level.top)) return false;
    if (mode !== 'volume') return true;
    if (!(c.volume > 0)) return false;
    let sum = 0, n = 0;
    for (let k = Math.max(0, j - 20); k < j; k++) if (candles[k].volume > 0) { sum += candles[k].volume; n++; }
    return n > 0 && c.volume >= sum / n;
  }

  const WIN_HORIZON = 300; // bougies laissées à un trade pour atteindre l'objectif

  /**
   * Chance de gain d'une zone : sur les arrivées passées (bougies ≤ end), part des entrées qui ont atteint `target`
   * avant une clôture sous la zone (ou le stop), dans WIN_HORIZON bougies. Sans confirmation : achat au haut de la zone.
   * Avec confirmation (s.confirm 'candle' | 'volume') : seulement si une bougie de rebond suit l'arrivée, achat à
   * l'ouverture suivante. Trade encore indécis (trop récent) : ignoré. prob = (gains + 1) / (cas + 2), en %.
   */
  function winStats(candles, level, target, s, end) {
    s = s || {};
    const mode = s.confirm && s.confirm !== 'none' ? s.confirm : null;
    const stopPct = s.stopPct > 0 ? s.stopPct / 100 : 0;
    const from = Math.max(1, end - (s.lookback || 300));
    let cases = 0, wins = 0;
    for (let j = from; j <= end; j++) {
      if (!(candles[j].low <= level.top && candles[j - 1].low > level.top)) continue;
      let entryIdx, entry;
      if (!mode) {
        if (candles[j].close < level.bottom) { cases++; continue; } // traversée et cassée tout de suite
        entryIdx = j + 1; entry = level.top;
      } else {
        let r = -1;
        for (let k = j, last = Math.min(end, j + HORIZON); k <= last; k++) {
          if (candles[k].close < level.bottom) break;          // cassée avant tout rebond : pas d'achat
          if (isRebound(candles, k, level, mode)) { r = k; break; }
        }
        if (r < 0 || r + 1 > end) continue;                    // pas de rebond, ou achat pas encore possible
        entryIdx = r + 1; entry = candles[r + 1].open;
      }
      const stop = stopPct ? entry * (1 - stopPct) : null;
      let result = null;
      const last = Math.min(end, entryIdx + WIN_HORIZON);
      for (let k = entryIdx; k <= last && !result; k++) {
        const c = candles[k];
        if (stop && c.low <= stop) result = 'loss';            // prudent : le stop d'abord
        else if (c.high >= target) result = 'win';
        else if (c.close < level.bottom) result = 'loss';
      }
      if (!result && entryIdx + WIN_HORIZON > end) continue;   // trop récent pour conclure
      cases++;
      if (result === 'win') wins++;
    }
    return { cases, wins, prob: ((wins + 1) / (cases + 2)) * 100 };
  }

  // Φ, loi normale centrée réduite (Abramowitz-Stegun 26.2.17, erreur < 1e-7)
  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  const VOL_K = 0.85; // écart-type par bougie ≈ 0,85 × ATR (ajusté sur 11 000 arrivées BTC/ETH 15m)

  /**
   * Chance de gain honnête d'un achat à `entry` revendu à `target` (en %).
   * Mesure (docs/memoire.md) : l'historique d'une zone ne prédit rien (annoncé 84 % → réel 51 %) ; en revanche le taux réel
   * de « +a % avant −b % » suit la loi du hasard b / (a + b) à 2 points près, sur les supports comme sur des niveaux au hasard.
   * - avec stop (stopPct > 0) : stop / (gain + stop), mode 'stop' ;
   * - sans stop : chance d'atteindre l'objectif dans WIN_HORIZON bougies, 2·(1 − Φ(gain / (0,85 · ATR% · √horizon))), mode 'time'.
   * atrPct = ATR / prix × 100. Objectif ≤ entrée : null.
   */
  function chance(entry, target, stopPct, atrPct) {
    if (!(entry > 0) || !(target > entry)) return null;
    const up = (target / entry - 1) * 100;
    if (stopPct > 0) return { prob: (100 * stopPct) / (up + stopPct), mode: 'stop' };
    if (!(atrPct > 0)) return null;
    const sig = VOL_K * atrPct * Math.sqrt(WIN_HORIZON);
    return { prob: 200 * (1 - normCdf(up / sig)), mode: 'time' };
  }

  /**
   * Tendance de fond : prix actuel comparé à la clôture d'il y a `days` jours (bougies journalières clôturées, du plus ancien
   * au plus récent). Momentum temporel (Liu, Tsyvinski & Goldstein 2021) ; testé sur 4 ans de BTC/ETH : rester acheté
   * seulement quand le prix dépasse celui d'il y a 50 jours a évité l'essentiel des krachs (docs/memoire.md).
   * → { pct, days, state: 'up' | 'down' }, ou null sans assez d'historique.
   */
  function longTrend(daily, price, days) {
    days = days || 50;
    if (!daily || daily.length < days || !(price > 0)) return null;
    const ref = daily[daily.length - days].close;
    if (!(ref > 0)) return null;
    const pct = (price / ref - 1) * 100;
    return { pct, days, state: pct >= 0 ? 'up' : 'down' };
  }

  /**
   * Zones d'achat : supports sous le prix (≤ 3). Objectif = bas de la résistance suivante (comme le bandeau).
   * Classement : d'abord celles qui rapportent au moins le gain minimum, puis par solidité = (rebonds + 1) / (arrivées + 2).
   * Le support le plus proche (celui du bandeau et de la ligne Entry) est toujours dans la liste.
   */
  function buyZonesFrom(candles, levels, price, a, s, end) {
    const fee = (s.feePct == null ? 0.1 : s.feePct) / 100;
    const minProfit = s.minProfitPct == null ? 1 : s.minProfitPct;
    const supports = levels.filter(l => l.side === 's');
    const zones = supports.map(l => {
      const entry = l.top;
      let next = null;
      for (const o of levels) if (o.side === 'r' && o.bottom > entry && (!next || o.bottom < next.bottom)) next = o;
      const target = next ? next.bottom : entry + 3 * a;
      const st = bounceStats(candles, l, s, end);
      const netPct = ((target / entry) * (1 - fee) ** 2 - 1) * 100;
      return {
        level: l, entry, target, netPct, win: chance(entry, target, s.stopPct, (a / entry) * 100),
        distancePct: Math.max(0, ((price - entry) / price) * 100),
        tests: st.tests, bounces: st.bounces, avgBouncePct: st.avgBouncePct,
        solidity: (st.bounces + 1) / (st.tests + 2),
      };
    });
    const order = (x, y) => (y.netPct >= minProfit) - (x.netPct >= minProfit) ||
      y.solidity - x.solidity || y.level.touches - x.level.touches || x.distancePct - y.distancePct;
    zones.sort(order);
    const top = zones.slice(0, 3);
    let nearest = null;
    for (const z of zones) if (!nearest || z.level.price > nearest.level.price) nearest = z;
    if (nearest && !top.includes(nearest)) { top[top.length - 1] = nearest; top.sort(order); }
    return top;
  }

  /**
   * Niveaux long terme (bougies 1D) : mêmes pivots et regroupement, sur ~3 ans,
   * gardés seulement s'ils ont été touchés souvent (≥ minTouches). Triés par prix, avec leur côté.
   */
  function longTermLevels(daily, price, opts) {
    const o = Object.assign({ lookback: 1095, minTouches: 4, tolerance: 'normal' }, opts || {});
    const end = daily ? daily.length - 1 : -1;
    return withSides(findLevels(daily, o, end), price, daily, end).sort((x, y) => x.price - y.price);
  }

  /** Niveau long terme qui chevauche ce niveau (ou null). */
  function ltMatch(level, ltLevels) {
    for (const l of ltLevels || []) if (l.bottom <= level.top && l.top >= level.bottom) return l;
    return null;
  }

  /** Position avec montant investi (USDT) : quantité, valeur si on vendait maintenant, P&L en USDT. Sans montant : null. */
  function positionValue(pos, price, feePct) {
    if (!pos || !(pos.amount > 0) || !(pos.entry > 0)) return null;
    const fee = (feePct == null ? 0.1 : feePct) / 100;
    const qty = (pos.amount * (1 - fee)) / pos.entry;
    const value = qty * price * (1 - fee);
    return { qty, value, pnlUsdt: value - pos.amount, pnlPct: (value / pos.amount - 1) * 100 };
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
    const base = { state: 'none', trend: 'range', levels: [], boxes: [], buyZones: [], support: null, resistance: null, entry: null, target: null, stop: null, netPct: null, distancePct: null };
    if (!candles || candles.length < MIN_CANDLES || !(price > 0)) return base;

    const end = candles.length - 1;
    const atrArr = Z.atr(candles);
    const a = atrArr[end];
    const levels = withSides(levelsAt(pivots(candles), end, a, s), price, candles, end);
    const { e50, e200 } = emas(candles);
    const tr = trendAt(e50, e200, atrArr, end);
    const out = Object.assign(base, {
      trend: tr, levels, boxes: consolidations(candles, { lookback: s.lookback || 300 }),
      buyZones: buyZonesFrom(candles, levels, price, a, s, end),
    });

    const support = levels.filter(l => l.side === 's').sort((x, y) => y.price - x.price)[0] || null;
    out.support = support;

    if (position && position.entry > 0) {
      const breakEven = position.entry / (1 - fee) ** 2;
      const minSell = breakEven * (1 + minProfit);
      // résistance = niveau au-dessus, ou zone où le prix est entré par le bas : y entrer suffit pour vendre
      const resistance = levels.filter(l => l.side === 'r').sort((x, y) => x.price - y.price)[0] || null;
      const target = resistance ? Math.max(resistance.bottom, minSell) : minSell;
      return Object.assign(out, {
        resistance, breakEven, minSell, target, entry: position.entry,
        pnlPct: ((price / position.entry) * (1 - fee) ** 2 - 1) * 100,
        distancePct: ((target - price) / price) * 100,
        state: price >= target ? 'sell' : 'hold',
      });
    }

    const plan = planFromLevels(levels, price, a, tr, s, candles, end);
    Object.assign(out, plan);
    if (plan.support && plan.target) out.win = chance(plan.entry, plan.target, s.stopPct, (a / plan.entry) * 100);
    const mode = s.confirm && s.confirm !== 'none' ? s.confirm : null;
    if (mode && plan.support && (plan.state === 'buy' || plan.state === 'wait')) {
      // attendre une bougie de rebond : la dernière bougie clôturée doit avoir rebondi sur la zone
      if (isRebound(candles, end, plan.support, mode) && price <= plan.support.top + a) {
        const netPct = ((plan.target / price) * (1 - fee) ** 2 - 1) * 100;
        Object.assign(out, { entry: price, netPct, distancePct: 0, state: netPct >= minProfit * 100 ? 'buy' : 'tooNarrow',
          stop: s.stopPct > 0 ? price * (1 - s.stopPct / 100) : null, win: chance(price, plan.target, s.stopPct, (a / price) * 100) });
      } else if (plan.state === 'buy') out.state = 'confirm';
    }
    return out;
  }

  const api = { K, TOL, MIN_CANDLES, pivots, levelsAt, sideOf, planFromLevels, bounceStats, buyZonesFrom, positionValue, longTermLevels, ltMatch, isRebound, winStats, chance, longTrend, findLevels, ema, emas, trendAt, trend, consolidations, advise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Levels = api;
})(typeof window !== 'undefined' ? window : globalThis);
