/*
 * Backtest Spot (achat seulement) : acheter au support, revendre à l'objectif, recommencer.
 * Aucune information future : le plan de la bougie j n'utilise que les bougies ≤ j−1
 * (pivots confirmés, ATR, EMA). Pas de stop par défaut (stop optionnel).
 */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const Z = node ? require('./zones.js') : root.Zones;
  const L = node ? require('./levels.js') : root.Levels;

  const DEFAULT_SPOT = {
    name: 'Range — acheter les creux',
    interval: '1h',
    lookback: 300,          // bougies analysées pour trouver les niveaux
    minTouches: 2,          // touches minimum pour qu'un niveau compte
    tolerance: 'normal',    // tight | normal | wide : largeur des niveaux
    minProfitPct: 1,        // gain net minimum visé, en %
    avoidDowntrend: true,   // ne pas acheter en tendance baissière
    stopPct: 0,             // 0 = pas de stop loss
    confirm: 'none',        // none | candle | volume : attendre une bougie de rebond avant d'acheter
    trendDays: 0,           // > 0 : acheter seulement si le prix est au-dessus de celui d'il y a N jours (tendance de fond)
    allocationPct: 100,     // % du capital par achat
    feePct: 0.1,            // frais par ordre, en %
    months: 3,
  };

  // premier indice de `arr` (trié par .index) dont index ≥ x
  function lowerBound(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].index < x) lo = m + 1; else hi = m; }
    return lo;
  }

  /**
   * Tendance de fond (momentum) : le prix à `end` est-il au-dessus de celui d'il y a `days` jours ?
   * Historique trop court : true (on ne bloque pas sans savoir).
   */
  function trendOk(candles, end, days) {
    if (!(days > 0)) return true;
    const t = candles[end].time - days * 86400;
    let lo = 0, hi = end, i = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (candles[m].time <= t) { i = m; lo = m + 1; } else hi = m - 1; }
    return i < 0 ? true : candles[end].close >= candles[i].close;
  }

  function runSpotBacktest(candles, strategy, opts) {
    const s = Object.assign({}, DEFAULT_SPOT, strategy);
    const o = Object.assign({ startIndex: 0, capital: 5000 }, opts || {});
    const n = candles.length;
    const fee = s.feePct / 100, alloc = Math.min(1, Math.max(0.01, s.allocationPct / 100));
    const minProfit = s.minProfitPct / 100;
    const start = Math.max(o.startIndex, L.MIN_CANDLES);
    const trades = [];
    const empty = { trades, equity: [], stats: stats([], o.capital, o.capital, 0, 0, 0, null, 0, 0) };
    if (n <= start) return empty;

    const atrArr = Z.atr(candles);
    const { e50, e200 } = L.emas(candles);
    const piv = L.pivots(candles); // déjà triés par index
    const lookback = s.lookback || 300;

    let cash = o.capital, pos = null;
    let peak = o.capital, mdd = 0, barsIn = 0, worstMae = 0;
    const curve = [];
    const step = Math.max(1, Math.ceil((n - start) / 400));

    const exit = (j, price, outcome) => {
      const proceeds = pos.qty * price * (1 - fee);
      cash += proceeds;
      trades.push({
        entryIndex: pos.entryIndex, exitIndex: j, entryTime: candles[pos.entryIndex].time, exitTime: candles[j].time,
        entry: pos.entry, exit: price, target: pos.target, outcome,
        netPct: (proceeds / pos.spend - 1) * 100,
        bars: j - pos.entryIndex,
        maePct: (pos.minLow / pos.entry - 1) * 100,
      });
      pos = null;
    };

    for (let j = start; j < n; j++) {
      const k = candles[j];
      if (pos) {
        pos.minLow = Math.min(pos.minLow, k.low);
        if (pos.stop && k.open <= pos.stop) exit(j, k.open, 'stop');
        else if (pos.stop && k.low <= pos.stop) exit(j, pos.stop, 'stop');
        else if (k.high >= pos.target) exit(j, pos.target, 'target');
      } else {
        const end = j - 1, a = atrArr[end];
        if (a > 0 && trendOk(candles, end, s.trendDays)) {
          const from = lowerBound(piv, end - lookback), to = lowerBound(piv, end + 1);
          const levels = L.levelsAt(piv.slice(from, to), end, a, s);
          const plan = L.planFromLevels(levels, candles[end].close, a, L.trendAt(e50, e200, atrArr, end), s, candles, end);
          const mode = s.confirm && s.confirm !== 'none' ? s.confirm : null;
          let fill = null;
          if (mode) {
            // confirmation : la bougie précédente a rebondi sur la zone → achat à l'ouverture de celle-ci
            if ((plan.state === 'buy' || plan.state === 'wait') && L.isRebound(candles, end, plan.support, mode) &&
                candles[end].close <= plan.support.top + a && ((plan.target / k.open) * (1 - fee) ** 2 - 1) >= minProfit) fill = k.open;
          } else if (plan.state === 'buy' || plan.state === 'wait') {
            fill = k.open <= plan.entry ? k.open : k.low <= plan.entry ? plan.entry : null;
          }
          if (fill != null) {
            const spend = cash * alloc;
            const minSell = (fill / (1 - fee) ** 2) * (1 + minProfit);
            pos = {
              entryIndex: j, entry: fill, spend, qty: (spend * (1 - fee)) / fill, minLow: k.low,
              target: Math.max(plan.target, minSell),
              stop: s.stopPct > 0 ? fill * (1 - s.stopPct / 100) : null,
            };
            cash -= spend;
            // bougie d'achat : stop d'abord (prudent) ; objectif seulement si la clôture l'a dépassé
            if (pos.stop && k.low <= pos.stop) exit(j, pos.stop, 'stop');
            else if (k.close >= pos.target) exit(j, pos.target, 'target');
          }
        }
      }
      if (pos) { barsIn++; worstMae = Math.min(worstMae, (pos.minLow / pos.entry - 1) * 100); }
      const equity = cash + (pos ? pos.qty * k.close * (1 - fee) : 0); // valeur si on vendait maintenant
      peak = Math.max(peak, equity);
      mdd = Math.max(mdd, (peak - equity) / peak);
      if ((j - start) % step === 0 || j === n - 1) curve.push({ time: k.time, value: equity });
    }

    const last = candles[n - 1];
    const finalEquity = curve[curve.length - 1].value;
    const open = pos ? {
      entry: pos.entry, entryTime: candles[pos.entryIndex].time, target: pos.target, bars: n - 1 - pos.entryIndex,
      unrealizedPct: ((pos.qty * last.close * (1 - fee)) / pos.spend - 1) * 100,
    } : null;
    const buyHoldPct = ((last.close / candles[start].open) * (1 - fee) ** 2 - 1) * 100;
    return { trades, equity: curve, stats: stats(trades, finalEquity, o.capital, mdd, worstMae, barsIn, open, n - start, buyHoldPct) };
  }

  function stats(trades, finalEquity, capital, mdd, worstMae, barsIn, open, totalBars, buyHoldPct) {
    const nT = trades.length;
    const wins = trades.filter(t => t.netPct > 0).length;
    const bars = trades.map(t => t.bars).concat(open ? [open.bars] : []);
    return {
      trades: nT,
      wins,
      winRate: nT ? (wins / nT) * 100 : 0,
      avgNetPct: nT ? trades.reduce((a, t) => a + t.netPct, 0) / nT : 0,
      returnPct: (finalEquity / capital - 1) * 100,
      buyHoldPct,
      maxDrawdownPct: mdd * 100,
      worstMaePct: worstMae,
      avgBars: bars.length ? bars.reduce((a, b) => a + b, 0) / bars.length : 0,
      maxBars: bars.length ? Math.max(...bars) : 0,
      timeInMarketPct: totalBars ? (barsIn / totalBars) * 100 : 0,
      openAtEnd: open,
    };
  }

  // Strategies fournies (v7) : les meilleures du comparatif sur 4 mois réels (BTC et ETH, 5m / 15m / 1h,
  // 1 728 réglages essayés), mise de 5 000 €. B : la plus rentable sur le dernier mois ; C : la plus régulière.
  const PRESETS = [
    Object.assign({}, DEFAULT_SPOT, { name: 'Rebond 15m (stop 3 %)', interval: '15m', lookback: 500, minTouches: 3, tolerance: 'wide',
      minProfitPct: 2, stopPct: 3, avoidDowntrend: false, confirm: 'candle', months: 1 }),
    Object.assign({}, DEFAULT_SPOT, { name: 'Rebond 15m — prudent (stop 1 %)', interval: '15m', lookback: 500, minTouches: 3, tolerance: 'wide',
      minProfitPct: 2, stopPct: 1, avoidDowntrend: true, confirm: 'none', months: 1 }),
  ];
  const PRESET_EN = ['15m bounce (3% stop)', '15m bounce — careful (1% stop)'];

  // anciennes strategies fournies (v1 à v6), reconnues à leurs réglages d'origine
  const SAME = ['interval', 'lookback', 'minTouches', 'tolerance', 'minProfitPct', 'avoidDowntrend', 'stopPct', 'allocationPct', 'feePct', 'months'];
  const OLD = [
    { names: /^Range (—|-) (acheter les creux|buy the dips)$/, interval: '1h', lookback: 300, minTouches: 2, tolerance: 'normal', minProfitPct: 1, avoidDowntrend: true, stopPct: 0, allocationPct: 100, feePct: 0.1, months: 3, confirm: ['none', undefined] },
    { names: /^Range 1h (—|-) (prudent \(stop 3 ?%\)|careful \(3 ?% stop\))$/, interval: '1h', lookback: 300, minTouches: 3, tolerance: 'normal', minProfitPct: 3, avoidDowntrend: true, stopPct: 3, allocationPct: 100, feePct: 0.1, months: 12, confirm: ['candle', undefined] },
  ];
  const isOldPreset = x => !!x && OLD.some(o => o.names.test(x.name || '') && SAME.every(k => x[k] === o[k]) && o.confirm.includes(x.confirm));

  // v7 : remplace les anciennes strategies fournies jamais modifiées par les nouvelles, garde les vôtres.
  // version = dernière migration faite (0 = jamais) ; ne fait rien si déjà à 7.
  function migrateSpotList(list, version, en) {
    if ((version || 0) >= 7) return { list, version, removed: [] };
    const removed = list.filter(isOldPreset);
    const kept = list.filter(x => !isOldPreset(x));
    const fresh = PRESETS.map((p, i) => Object.assign({}, p, { id: 'v7' + i + Date.now().toString(36), name: en ? PRESET_EN[i] : p.name }));
    return { list: fresh.concat(kept), version: 7, removed };
  }

  const api = { DEFAULT_SPOT, PRESETS, PRESET_EN, migrateSpotList, runSpotBacktest, trendOk };
  if (node) module.exports = api;
  else root.SpotBacktest = api;
})(typeof window !== 'undefined' ? window : globalThis);
