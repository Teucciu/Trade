/*
 * Paliers : le capital est découpé en N tranches. La 1re achète à −stepPct % sous le plus haut des 24 dernières heures,
 * chaque suivante −stepPct % sous le palier acheté le plus bas ; chaque tranche est revendue à +gainPct % net de frais.
 * Testé sur 4 ans (docs/memoire.md §7) : environ 6 fois plus de reventes qu'une position unique.
 */
(function (root) {
  'use strict';

  const DEFAULTS = { totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1 };
  const num = v => (typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(',', '.')));

  function normalize(c) {
    c = c || {};
    const pick = (k, lo, hi) => { const v = num(c[k]); return Number.isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : DEFAULTS[k]; };
    return {
      totalEur: pick('totalEur', 1, 1e9),
      parts: Math.round(pick('parts', 2, 5)),
      stepPct: pick('stepPct', 0.2, 20),
      gainPct: pick('gainPct', 0.2, 20),
      feePct: Number.isFinite(num(c.feePct)) && num(c.feePct) >= 0 && c.feePct !== '' && c.feePct != null ? Math.min(1, num(c.feePct)) : DEFAULTS.feePct,
    };
  }

  const trancheEur = c => c.totalEur / c.parts;
  const sellPrice = (c, entry) => (entry * (1 + c.gainPct / 100)) / (1 - c.feePct / 100) ** 2;

  /** Plus haut des bougies (triées, la dernière peut être en cours) qui ont commencé dans les 24 h avant la dernière. */
  function high24(candles) {
    if (!candles || !candles.length) return null;
    const from = candles[candles.length - 1].time - 86400;
    let h = -Infinity;
    for (let i = candles.length - 1; i >= 0 && candles[i].time > from; i--) h = Math.max(h, candles[i].high);
    return h;
  }

  /**
   * Plan des paliers. ref = plus haut 24 h ; held = tranches achetées [{ id, entry, qty, amountUsdt, time }].
   * → { slots } du plus haut au plus bas : { n, kind: 'held', tranche, entry, sell } ou { n, kind: 'buy', buy, sell, dropPct }.
   */
  function plan(c, ref, held) {
    held = held || [];
    if (!(ref > 0) && !held.length) return { slots: [] };
    const k = 1 - c.stepPct / 100;
    const slots = held.map(tr => ({ kind: 'held', tranche: tr, entry: tr.entry, sell: sellPrice(c, tr.entry) }));
    let p = (held.length ? Math.min(...held.map(tr => tr.entry)) : ref) * k;
    for (let i = held.length; i < c.parts; i++, p *= k) {
      slots.push({ kind: 'buy', buy: p, sell: sellPrice(c, p), dropPct: ref > 0 ? (p / ref - 1) * 100 : null });
    }
    slots.sort((x, y) => (y.entry || y.buy) - (x.entry || x.buy));
    slots.forEach((s, i) => { s.n = i + 1; });
    return { slots };
  }

  /** Tranche achetée : montant en USDT, quantité nette des frais d'achat. */
  function buyTranche(c, id, price, amountUsdt, time) {
    return { id, entry: price, amountUsdt, qty: (amountUsdt * (1 - c.feePct / 100)) / price, time };
  }

  /** Gain net (frais de vente compris) si la tranche était vendue à `price`. */
  function pnl(c, tr, price) {
    const usdt = tr.qty * price * (1 - c.feePct / 100) - tr.amountUsdt;
    return { usdt, pct: (usdt / tr.amountUsdt) * 100 };
  }

  // ---------- moment d'entrée (docs/memoire.md §8) ----------
  // P(palier revendu à +gain % net en ≤ 7 jours), régression logistique sur 3 916 achats de 1er palier BTC/ETH (2023 → 2026, 1h).
  // z = b0 + bRefl · logit(réflexion) + bTr200 · hausse 200 j / 100 ; réflexion = 2·(1 − Φ(gain / (0,85 · agitation · √168))).
  const MODEL = { b0: 0.3425, bRefl: 0.5505, bTr200: -0.276, hours: 168, volK: 0.85 };

  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  /**
   * Variables du score. h1 : bougies 1h (la dernière peut être en cours, elle est ignorée) ; daily : bougies 1d clôturées.
   * vol24 = amplitude moyenne (haut − bas) / clôture des 24 dernières heures, en % ; tr200 / tr50 = prix vs clôture d'il y a
   * 200 / 50 jours, en % ; dd30 = prix vs plus haut des 30 derniers jours, en %. null sans assez d'historique.
   */
  function features(h1, daily, price) {
    if (!h1 || !daily || !(price > 0)) return null;
    const closed = h1.slice(0, -1).slice(-24);
    if (closed.length < 24 || daily.length < 200) return null;
    const vol24 = closed.reduce((a, k) => a + (k.high - k.low) / k.close, 0) / 24 * 100;
    const ago = d => daily[daily.length - d].close;
    const h30 = Math.max(...daily.slice(-30).map(k => k.high), price);
    return { vol24, tr200: (price / ago(200) - 1) * 100, tr50: (price / ago(50) - 1) * 100, dd30: (price / h30 - 1) * 100 };
  }

  function entryScore(c, f) {
    const up = ((1 + c.gainPct / 100) / (1 - c.feePct / 100) ** 2 - 1) * 100;
    let refl = 2 * (1 - normCdf(up / (MODEL.volK * f.vol24 * Math.sqrt(MODEL.hours))));
    refl = Math.min(0.999, Math.max(0.001, refl));
    const z = MODEL.b0 + MODEL.bRefl * Math.log(refl / (1 - refl)) + MODEL.bTr200 * f.tr200 / 100;
    return { prob: 100 / (1 + Math.exp(-z)), refl: refl * 100 };
  }

  // tranches de score : taux réel de revente en ≤ 7 j, durée médiane, part bloquée plus de 30 jours (4 ans, 3 916 cas)
  const BANDS = [
    { key: 'great', lo: 80, hi: 100, real: 82, medianDays: 0.7, stuck30: 8 },
    { key: 'good', lo: 70, hi: 80, real: 76, medianDays: 1.4, stuck30: 11 },
    { key: 'fair', lo: 60, hi: 70, real: 66, medianDays: 2.4, stuck30: 17 },
    { key: 'bad', lo: 0, hi: 60, real: 43, medianDays: 7.3, stuck30: 32 },
  ];
  const scoreBand = p => Object.assign({}, BANDS.find(b => p >= b.lo) || BANDS[BANDS.length - 1]);

  // dégradé rouge (0 %) → orange → jaune (50 %) → vert clair → vert (100 %)
  const STOPS = [[0, [229, 56, 59]], [25, [240, 140, 46]], [50, [232, 197, 71]], [75, [140, 207, 77]], [100, [47, 191, 91]]];
  function scoreColor(p) {
    p = Math.min(100, Math.max(0, p));
    let i = 0;
    while (i < STOPS.length - 2 && p > STOPS[i + 1][0]) i++;
    const [a, ca] = STOPS[i], [b, cb] = STOPS[i + 1], t = (p - a) / (b - a);
    return '#' + ca.map((v, k) => Math.round(v + (cb[k] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  /** Zone d'entrée : le prochain palier à acheter, de son prix jusqu'à un écart plus bas (là où le palier suivant prend le relais). */
  function entryZone(c, slots) {
    const s = (slots || []).find(x => x.kind === 'buy');
    return s ? { n: s.n, top: s.buy, bottom: s.buy * (1 - c.stepPct / 100) } : null;
  }

  const api = { DEFAULTS, normalize, trancheEur, sellPrice, high24, plan, buyTranche, pnl, MODEL, features, entryScore, BANDS, scoreBand, scoreColor, entryZone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ladder = api;
})(typeof window !== 'undefined' ? window : globalThis);
