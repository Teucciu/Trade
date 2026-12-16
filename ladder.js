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

  const api = { DEFAULTS, normalize, trancheEur, sellPrice, high24, plan, buyTranche, pnl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ladder = api;
})(typeof window !== 'undefined' ? window : globalThis);
