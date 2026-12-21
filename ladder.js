/*
 * Paliers : le capital est découpé en N tranches. La 1re achète à −stepPct % sous le plus haut des 24 dernières heures,
 * chaque suivante −stepPct % sous le palier acheté le plus bas ; chaque tranche est revendue à +gainPct % net de frais.
 * Testé sur 4 ans (docs/memoire.md §7) : environ 6 fois plus de reventes qu'une position unique.
 * Palier le plus haut (1er achat d'un cycle) : revendu à +topGainPct % ; tant que le prix est au-dessus de son +gainPct %,
 * il ne bloque plus le cycle et un nouveau 1er achat peut partir sous le plus haut 24 h (docs/memoire.md §12).
 */
(function (root) {
  'use strict';

  const DEFAULTS = { totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1, topGainPct: 2 };
  const num = v => (typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(',', '.')));

  function normalize(c) {
    c = c || {};
    const pick = (k, lo, hi) => { const v = num(c[k]); return Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : DEFAULTS[k]; };
    const gainPct = pick('gainPct', 0.2, 20);
    return {
      totalEur: pick('totalEur', 1, 1e9),
      parts: Math.round(pick('parts', 2, 5)),
      stepPct: pick('stepPct', 0.2, 20),
      gainPct,
      feePct: Number.isFinite(num(c.feePct)) && num(c.feePct) >= 0 && c.feePct !== '' && c.feePct != null ? Math.min(1, num(c.feePct)) : DEFAULTS.feePct,
      topGainPct: Math.max(gainPct, pick('topGainPct', 0.2, 50)),
    };
  }

  const trancheEur = c => c.totalEur / c.parts;
  const sellPrice = (c, entry, gainPct) => (entry * (1 + (gainPct == null ? c.gainPct : gainPct) / 100)) / (1 - c.feePct / 100) ** 2;
  const topOn = c => c.topGainPct > c.gainPct;
  const gainOf = (c, top) => (top && topOn(c) ? c.topGainPct : c.gainPct);
  /** Palier le plus haut au-dessus de son revente classique (+gainPct %) : il ne bloque plus le cycle. */
  const isRunner = (c, tr, price) => !!(tr.top && topOn(c) && price > 0 && price >= sellPrice(c, tr.entry));

  /** Plus haut des bougies (triées, la dernière peut être en cours) qui ont commencé dans les 24 h avant la dernière. */
  function high24(candles) {
    if (!candles || !candles.length) return null;
    const from = candles[candles.length - 1].time - 86400;
    let h = -Infinity;
    for (let i = candles.length - 1; i >= 0 && candles[i].time > from; i--) h = Math.max(h, candles[i].high);
    return h;
  }

  /**
   * Plan des paliers. ref = plus haut 24 h ; held = tranches achetées [{ id, entry, qty, amountUsdt, time, top }] ;
   * price = prix actuel (palier le plus haut hors cycle ou non).
   * → { slots } du plus haut au plus bas : { n, kind: 'held', tranche, entry, sell, gain, top, runner }
   *   ou { n, kind: 'buy', buy, sell, gain, top, start, dropPct }. start = 1er achat d'un cycle ; top = start qui vise topGainPct.
   */
  function plan(c, ref, held, price) {
    held = held || [];
    if (!(ref > 0) && !held.length) return { slots: [] };
    const k = 1 - c.stepPct / 100;
    const slots = held.map(tr => {
      const top = !!tr.top && topOn(c), gain = gainOf(c, top);
      return { kind: 'held', tranche: tr, entry: tr.entry, sell: sellPrice(c, tr.entry, gain), gain, top, runner: isRunner(c, tr, price) };
    });
    const ladder = slots.filter(s => !s.runner);
    let p = (ladder.length ? Math.min(...ladder.map(s => s.entry)) : ref) * k;
    for (let i = held.length; i < c.parts && p > 0; i++, p *= k) {
      const start = i === held.length && !ladder.length, top = topOn(c) && start, gain = gainOf(c, top);
      slots.push({ kind: 'buy', buy: p, sell: sellPrice(c, p, gain), gain, top, start, dropPct: ref > 0 ? (p / ref - 1) * 100 : null });
    }
    slots.sort((x, y) => (y.entry || y.buy) - (x.entry || x.buy));
    slots.forEach((s, i) => { s.n = i + 1; });
    return { slots };
  }

  /** Tranche achetée : montant en USDT, quantité nette des frais d'achat. */
  function buyTranche(c, id, price, amountUsdt, time, top) {
    return { id, entry: price, amountUsdt, qty: (amountUsdt * (1 - c.feePct / 100)) / price, time, top: !!top };
  }

  /** Gain net (frais de vente compris) si la tranche était vendue à `price`. */
  function pnl(c, tr, price) {
    const usdt = tr.qty * price * (1 - c.feePct / 100) - tr.amountUsdt;
    return { usdt, pct: (usdt / tr.amountUsdt) * 100 };
  }

  // ---------- moment d'entrée (docs/memoire.md §9) ----------
  // P(tout le cycle — jusqu'à 3 paliers, rachats compris — revendu en gain en ≤ 7 jours), régression logistique sur 1 751 cycles
  // BTC/ETH (mai 2023 → déc. 2026, 1h), validée hors échantillon (walk-forward). Variables : réflexion (agitation 24 h),
  // hausse 200 j, volatilité 30 j (marché endormi = risque de crash), BTC sur 50 j (marché crypto).
  // z = b0 + bRefl·logit(réflexion) + bTr200·hausse200/100 + bVold·ln(vol30j) + bBtc50·btc50/100 ; réflexion = 2·(1 − Φ(gain / (0,85 · agitation · √168))).
  const MODEL = { b0: 0.3114, bRefl: 0.2899, bTr200: -0.2143, bVold: 0.3531, bBtc50: 0.0593, hours: 168, volK: 0.85 };
  // modèles walk-forward (docs/memoire.md §15) : à partir de `from` (s), le modèle entraîné seulement sur les cycles connus
  // 30 jours avant ; le backtest s'en sert pour noter chaque moment sans connaître la suite. w = [b0, bRefl, bTr200, bVold, bBtc50]
  const MODEL_WF = [
    { from: 1719792000, w: [0.8047, 0.4357, -0.4767, 0.1154, 0.0812] },  // 2024-07-01, 476 cycles
    { from: 1735560000, w: [0.6457, 0.5726, -0.4792, 0.014, 0.1017] },   // 2024-12-30, 739 cycles
    { from: 1751328000, w: [0.7897, 0.3586, -0.3851, 0.0525, 0.0694] },  // 2025-07-01, 1 021 cycles
    { from: 1767096000, w: [0.6082, 0.3732, -0.4494, 0.1558, 0.1106] },  // 2025-12-30, 1 263 cycles
    { from: 1782864000, w: [0.4128, 0.3093, -0.2494, 0.2788, 0.0692] },  // 2026-07-01, 1 535 cycles
    { from: 1798632000, w: [0.3029, 0.2904, -0.2093, 0.3546, 0.064] },   // 2026-12-30, 1 778 cycles
  ];
  /** Modèle walk-forward en vigueur à l'instant t (s) ; null avant juillet 2024 (pas assez de passé pour apprendre). */
  function modelAt(t) {
    let m = null;
    for (const x of MODEL_WF) if (x.from <= t) m = x;
    return m && { b0: m.w[0], bRefl: m.w[1], bTr200: m.w[2], bVold: m.w[3], bBtc50: m.w[4], hours: MODEL.hours, volK: MODEL.volK };
  }

  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  /**
   * Variables du score. h1 : bougies 1h (la dernière peut être en cours, elle est ignorée) ; daily : bougies 1d clôturées.
   * vol24 = amplitude moyenne (haut − bas) / clôture des 24 dernières heures, en % ; tr200 / tr50 = prix vs clôture d'il y a
   * 200 / 50 jours, en % ; dd30 = prix vs plus haut des 30 derniers jours, en % ; vold = écart-type des 30 dernières variations
   * quotidiennes, en % ; btc50 = BTC (btcDaily, sinon daily) dernière clôture jour vs 49 jours plus tôt, en %. null sans assez d'historique.
   */
  function features(h1, daily, price, btcDaily) {
    if (!h1 || !daily || !(price > 0)) return null;
    const closed = h1.slice(0, -1).slice(-24);
    const bd = btcDaily && btcDaily.length >= 50 ? btcDaily : daily;
    if (closed.length < 24 || daily.length < 200) return null;
    const vol24 = closed.reduce((a, k) => a + (k.high - k.low) / k.close, 0) / 24 * 100;
    const ago = d => daily[daily.length - d].close;
    const h30 = Math.max(...daily.slice(-30).map(k => k.high), price);
    const r = [];
    for (let i = daily.length - 30; i < daily.length; i++) r.push(Math.log(daily[i].close / daily[i - 1].close));
    const m = r.reduce((a, x) => a + x, 0) / r.length;
    const vold = Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / (r.length - 1)) * 100;
    return { vol24, tr200: (price / ago(200) - 1) * 100, tr50: (price / ago(50) - 1) * 100, dd30: (price / h30 - 1) * 100,
      vold, btc50: (bd[bd.length - 1].close / bd[bd.length - 50].close - 1) * 100 };
  }

  function entryScore(c, f, model) {
    const M = model || MODEL;
    const up = ((1 + c.gainPct / 100) / (1 - c.feePct / 100) ** 2 - 1) * 100;
    let refl = 2 * (1 - normCdf(up / (M.volK * f.vol24 * Math.sqrt(M.hours))));
    refl = Math.min(0.999, Math.max(0.001, refl));
    const z = M.b0 + M.bRefl * Math.log(refl / (1 - refl)) + M.bTr200 * f.tr200 / 100
      + M.bVold * Math.log(Math.max(0.1, f.vold)) + M.bBtc50 * f.btc50 / 100;
    return { prob: 100 / (1 + Math.exp(-z)), refl: refl * 100 };
  }

  // tranches de score, mesurées sur 1 751 cycles (4 ans) : cycle revendu en ≤ 7 j / ≤ 30 j, 3 paliers achetés, crash (bloqué
  // plus de 30 j), durée médiane, résultat moyen à 30 j en € (réalisé, ou latent si bloqué ; 5 500 € en 3 paliers)
  const BANDS = [
    { key: 'great', lo: 80, hi: 100, real: 79, real30: 94, full3: 40, crash: 6, medianDays: 0.9, avg30: 72 },
    { key: 'good', lo: 75, hi: 80, real: 82, real30: 93, full3: 33, crash: 7, medianDays: 1, avg30: 34 },
    { key: 'fair', lo: 70, hi: 75, real: 73, real30: 86, full3: 36, crash: 14, medianDays: 1.7, avg30: -40 },
    { key: 'bad', lo: 0, hi: 70, real: 61, real30: 80, full3: 41, crash: 20, medianDays: 2.8, avg30: -66 },
  ];
  const scoreBand = p => Object.assign({}, BANDS.find(b => p >= b.lo) || BANDS[BANDS.length - 1]);

  // dégradé rouge (0 %) → orange → jaune (50 %) → vert clair → vert (100 %)
  const STOPS = [[0, [229, 56, 59]], [25, [240, 140, 46]], [50, [232, 197, 71]], [75, [140, 207, 77]], [100, [47, 191, 91]]];
  // stops : dégradé du thème [[%, '#rrggbb'], …] (Theme.resolve().chart.score) ; par défaut rouge → vert
  function scoreColor(p, stops) {
    const S = stops ? stops.map(([q, h]) => [q, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))]) : STOPS;
    p = Math.min(100, Math.max(0, p));
    let i = 0;
    while (i < S.length - 2 && p > S[i + 1][0]) i++;
    const [a, ca] = S[i], [b, cb] = S[i + 1], t = (p - a) / (b - a);
    return '#' + ca.map((v, k) => Math.round(v + (cb[k] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  /** Zone d'entrée : le prochain palier à acheter, de son prix jusqu'à un écart plus bas (là où le palier suivant prend le relais).
   *  start : ce palier ouvre un nouveau cycle. */
  /** Analyse au prix actuel : la référence qui place le 1er palier exactement sur `price` (plan(c, liveRef(c, p), …)). */
  function liveRef(c, price) {
    return price > 0 ? price / (1 - c.stepPct / 100) : null;
  }

  function entryZone(c, slots) {
    const s = (slots || []).find(x => x.kind === 'buy');
    return s ? { n: s.n, top: s.buy, bottom: s.buy * (1 - c.stepPct / 100), start: !!s.start } : null;
  }

  // ---------- backtest (onglet Strategy) ----------
  // bougies jour clôturées avant l'instant t (en s)
  function dailyBefore(daily, t) {
    if (!daily) return null;
    let lo = 0, hi = daily.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (daily[m].time + 86400 <= t) lo = m + 1; else hi = m; }
    return daily.slice(0, lo);
  }

  /**
   * Rejoue les paliers sur des bougies 1h (même règles que le panneau : 1er achat −step % sous le plus haut 24 h, suivants
   * −step % sous le palier le plus bas qui bloque, revente de chaque palier à son objectif ; palier le plus haut hors cycle
   * au-dessus de son +gain %, jugé sur la clôture précédente : aucune information future).
   * o : { startIndex, scoreMin, daily, btcDaily, score(i, prix), walkForward, startOk(i) } ; startOk : filtre en plus (connu avant i) ; scoreMin > 0 : un nouveau cycle ne démarre que si le
   * score d'entrée (calculé sur les données jusqu'à la bougie précédente) l'atteint. walkForward : chaque moment est noté par le
   * modèle appris seulement sur le passé (MODEL_WF) ; avant juillet 2024, pas de note (le cycle part, compté dans `unscored`).
   * → { trades, equity, stats } ; montants en € (capital totalEur coupé en parts).
   */
  function backtest(h1, c, o) {
    o = o || {};
    const start = Math.max(o.startIndex || 0, 25);
    const fee = c.feePct / 100, part = trancheEur(c), k = 1 - c.stepPct / 100;
    const held = [], trades = [], equity = [];
    let realized = 0, worst = 0, full = 0, inMarket = 0, skipped = 0, unscored = 0, wasSkipped = false, peak = c.totalEur, maxDd = 0;
    const latentAt = price => held.reduce((a, t) => a + t.qty * price * (1 - fee) - part, 0);
    const scoreAt = (i, price) => {
      if (o.score) return o.score(i, price);
      const model = o.walkForward ? modelAt(h1[i].time) : null;
      if (o.walkForward && !model) return null;
      const f = features(h1.slice(Math.max(0, i - 25), i + 1), dailyBefore(o.daily, h1[i].time), price, dailyBefore(o.btcDaily, h1[i].time));
      return f ? entryScore(c, f, model).prob : null;
    };
    const buy = (i, price, top, n) => held.push({ entry: price, qty: (part * (1 - fee)) / price, i, time: h1[i].time, top, n });
    if (h1.length <= start) return { trades, equity, stats: null };
    for (let i = start; i < h1.length; i++) {
      const cd = h1[i], prevClose = h1[i - 1].close;
      // ventes : chaque palier acheté avant cette bougie, à son objectif (ordre limite)
      for (let j = held.length - 1; j >= 0; j--) {
        const t = held[j];
        if (t.i >= i) continue;
        const px = sellPrice(c, t.entry, gainOf(c, t.top));
        if (cd.high < px) continue;
        const pnl = t.qty * px * (1 - fee) - part;
        realized += pnl;
        trades.push({ entry: t.entry, exit: px, entryTime: t.time, exitTime: cd.time, netPct: (pnl / part) * 100, pnlEur: pnl, n: t.n, top: t.top, bars: i - t.i, outcome: 'target' });
        held.splice(j, 1);
      }
      // achats
      const free = t => t.top && topOn(c) && prevClose >= sellPrice(c, t.entry);
      let ladder = held.filter(t => !free(t)), skipNow = false;
      if (!ladder.length && held.length < c.parts) {
        let m = -Infinity;
        for (let q = i - 24; q < i; q++) m = Math.max(m, h1[q].high);
        const lvl = m * k;
        if (cd.low <= lvl && o.startOk && !o.startOk(i)) { skipNow = true; if (!wasSkipped) skipped++; } // filtre en plus (ex. structure 4h)
        else if (cd.low <= lvl) {
          const sc = o.scoreMin > 0 ? scoreAt(i, lvl) : null;
          if (o.scoreMin > 0 && sc == null) unscored++;
          if (sc != null && sc < o.scoreMin) { skipNow = true; if (!wasSkipped) skipped++; }
          else buy(i, Math.min(cd.open, lvl), true, 1);
        }
      }
      wasSkipped = skipNow;
      while (held.length < c.parts) {
        ladder = held.filter(t => !free(t));
        if (!ladder.length) break;
        const lvl = Math.min(...ladder.map(t => t.entry)) * k;
        if (cd.low > lvl) break;
        buy(i, Math.min(cd.open, lvl), false, ladder.length + 1);
      }
      const lat = latentAt(cd.close), value = c.totalEur + realized + lat;
      equity.push({ time: cd.time, value });
      worst = Math.min(worst, lat);
      if (held.length >= c.parts) full++;
      if (held.length) inMarket++;
      peak = Math.max(peak, value);
      maxDd = Math.max(maxDd, ((peak - value) / peak) * 100);
    }
    const n = h1.length - start, last = h1[h1.length - 1].close, latent = latentAt(last);
    const bars = trades.map(x => x.bars);
    const stats = {
      profitEur: realized + latent, realizedEur: realized, latentEur: latent, sells: trades.length, trades: trades.length,
      returnPct: ((realized + latent) / c.totalEur) * 100,
      avgNetPct: trades.length ? trades.reduce((a, x) => a + x.netPct, 0) / trades.length : 0,
      worstLatentEur: worst, fullPct: (full / n) * 100, timeInMarketPct: (inMarket / n) * 100, maxDrawdownPct: maxDd,
      avgBars: bars.length ? bars.reduce((a, x) => a + x, 0) / bars.length : 0, maxBars: Math.max(0, ...bars, ...held.map(t => h1.length - 1 - t.i)),
      buyHoldPct: (last / h1[start].open - 1) * 100, skipped, unscored,
      openAtEnd: held.length ? { n: held.length, latentEur: latent, entries: held.map(t => t.entry) } : null,
    };
    return { trades, equity, stats };
  }

  /** Score affiché : arrondi, mais jamais au niveau du seuil s'il n'est pas atteint (79,6 % avec un seuil de 80 → « 79 % »). */
  function scoreShown(prob, gate) { const r = Math.round(prob); return gate > 0 && prob < gate ? Math.min(r, gate - 1) : r; }

  const api = { scoreShown, DEFAULTS, MODEL_WF, modelAt, normalize, trancheEur, sellPrice, isRunner, high24, plan, buyTranche, pnl, MODEL, normCdf, features, entryScore, BANDS, scoreBand, scoreColor, entryZone, liveRef, backtest };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ladder = api;
})(typeof window !== 'undefined' ? window : globalThis);
