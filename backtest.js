/*
 * Backtest d'une stratégie de zones (logique pure, sans réseau ni DOM).
 * Aucune information future : une zone n'est utilisable qu'après la clôture
 * de sa bougie de départ, et son score ne compte que les tests déjà connus.
 */
(function (root) {
  'use strict';

  const Z = typeof module !== 'undefined' && module.exports ? require('./zones.js') : root.Zones;
  const IMPULSE = { strict: 2.4, normal: 1.8, wide: 1.4 };
  const MAX_SIZE = 1; // position max = 100 % du capital (spot)

  const DEFAULT_STRATEGY = {
    name: 'Zones 2R',
    interval: '1h',
    direction: 'both',      // long | short | both
    sensitivity: 'normal',  // strict | normal | wide
    minScore: 70,
    maxTests: 0,            // tests déjà subis par la zone avant l'entrée (0 = premier toucher)
    slBufferPct: 0.2,       // marge du stop loss au-delà de la zone, en %
    rr: 2,                  // take profit en multiple du risque (R)
    riskPct: 1,             // % du capital risqué par trade
    feePct: 0.1,            // frais par côté, en %
    months: 3,
  };

  /**
   * @param candles bougies clôturées, de la plus ancienne à la plus récente
   * @param strategy voir DEFAULT_STRATEGY
   * @param opts {startIndex: première bougie où l'on peut entrer, capital}
   * @returns {trades, stats, equity: [{time, value}]}
   */
  function runBacktest(candles, strategy, opts) {
    const s = Object.assign({}, DEFAULT_STRATEGY, strategy);
    const o = Object.assign({ startIndex: 0, capital: 10000 }, opts || {});
    const zones = Z.zoneHistory(candles, { impulse: IMPULSE[s.sensitivity] || IMPULSE.normal });
    const allowLong = s.direction !== 'short', allowShort = s.direction !== 'long';

    // entrées possibles indexées par bougie
    const touchesAt = new Map();
    for (const z of zones) {
      if (z.type === 'demand' ? !allowLong : !allowShort) continue;
      z.touches.forEach((j, n) => {
        if (n > s.maxTests) return;
        if (!touchesAt.has(j)) touchesAt.set(j, []);
        touchesAt.get(j).push(z);
      });
    }

    const buf = s.slBufferPct / 100, fee = s.feePct / 100;
    const trades = [];
    let equity = o.capital;
    const curve = [{ time: candles.length ? candles[Math.min(o.startIndex, candles.length - 1)].time : 0, value: equity }];
    let pos = null;

    const close = (k, exitPrice, outcome) => {
      const dir = pos.side === 'long' ? 1 : -1;
      const feeR = (fee * (pos.entryPrice + exitPrice)) / pos.risk;
      const r = (dir * (exitPrice - pos.entryPrice)) / pos.risk - feeR;
      // gain/perte réel du capital = R × part du capital engagée × distance au stop
      equity *= 1 + r * pos.size * (pos.risk / pos.entryPrice);
      trades.push(Object.assign({}, pos, { exitTime: k.time, exitPrice, outcome, r, feeR }));
      curve.push({ time: k.time, value: equity });
      pos = null;
    };

    for (let j = Math.max(1, o.startIndex); j < candles.length; j++) {
      const k = candles[j];

      if (pos) {
        const L = pos.side === 'long';
        if (L ? k.open <= pos.sl : k.open >= pos.sl) close(k, k.open, 'sl');
        else if (L ? k.low <= pos.sl : k.high >= pos.sl) close(k, pos.sl, 'sl');
        else if (L ? k.high >= pos.tp : k.low <= pos.tp) close(k, pos.tp, 'tp'); // TP jamais meilleur que prévu (prudent)
        continue;
      }

      const cands = touchesAt.get(j);
      if (!cands) continue;
      let best = null, bestScore = -1;
      for (const z of cands) {
        if (z.departIndex >= j) continue;
        const sc = Z.scoreAt(z, j);
        if (sc >= s.minScore && sc > bestScore) { best = z; bestScore = sc; }
      }
      if (!best) continue;

      const long = best.type === 'demand';
      const entry = long ? Math.min(k.open, best.top) : Math.max(k.open, best.bottom);
      const sl = long ? best.bottom * (1 - buf) : best.top * (1 + buf);
      if (long ? entry <= sl : entry >= sl) continue; // ouverture au-delà du stop : pas de trade
      const risk = Math.abs(entry - sl);
      // taille de position (part du capital) pour risquer riskPct ; plafonnée à 100 % (spot, sans levier)
      const wanted = s.riskPct / 100 / (risk / entry);
      const size = Math.min(MAX_SIZE, wanted);
      pos = {
        size, sizePct: size * 100, capped: wanted > MAX_SIZE,
        side: long ? 'long' : 'short', zoneTop: best.top, zoneBottom: best.bottom, score: bestScore,
        entryTime: k.time, entryPrice: entry, sl, tp: long ? entry + s.rr * risk : entry - s.rr * risk, risk,
      };
      // bougie d'entrée : SL d'abord (prudent). Le TP n'est compté que si la clôture l'a dépassé :
      // le prix est alors forcément passé par le TP après l'entrée. Le plus haut seul ne suffit pas.
      if (long ? k.low <= sl : k.high >= sl) close(k, sl, 'sl');
      else if (long ? k.close >= pos.tp : k.close <= pos.tp) close(k, pos.tp, 'tp');
    }

    return { trades, stats: stats(trades, curve, o.capital, !!pos), equity: curve };
  }

  function stats(trades, curve, capital, openAtEnd) {
    const n = trades.length;
    const wins = trades.filter(t => t.r > 0);
    const gw = wins.reduce((a, t) => a + t.r, 0);
    const gl = trades.filter(t => t.r <= 0).reduce((a, t) => a - t.r, 0);
    let peak = curve[0].value, dd = 0;
    for (const p of curve) { peak = Math.max(peak, p.value); dd = Math.max(dd, (peak - p.value) / peak); }
    const totalR = gw - gl;
    let streak = 0, worstStreak = 0;
    for (const t of trades) { streak = t.r <= 0 ? streak + 1 : 0; worstStreak = Math.max(worstStreak, streak); }
    return {
      trades: n,
      wins: wins.length,
      winRate: n ? (wins.length / n) * 100 : 0,
      totalR,
      avgR: n ? totalR / n : 0,
      profitFactor: gl > 0 ? gw / gl : gw > 0 ? Infinity : 0,
      maxDrawdownPct: dd * 100,
      returnPct: (curve[curve.length - 1].value / capital - 1) * 100,
      maxLosingStreak: worstStreak,
      feesR: trades.reduce((a, t) => a + t.feeR, 0),
      cappedTrades: trades.filter(t => t.capped).length,
      openAtEnd,
    };
  }

  const api = { IMPULSE, DEFAULT_STRATEGY, runBacktest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Backtest = api;
})(typeof window !== 'undefined' ? window : globalThis);
