/*
 * L'utilisateur trade en USDC, le calcul est appris sur USDT (marché dix fois plus échangé, historique depuis 2017 ; USDC n'existe
 * sur OKX que depuis août 2025). Les variables du calcul sont des pourcentages : on note sur les bougies USDT, puis chaque prix est
 * ramené en USDC par le rapport des deux marchés (≈ 0,999). Voir docs/memoire.md §37.
 */
(function (root) {
  'use strict';

  /** Prix USDC pour 1 de prix USDT : médiane des dernières clôtures communes (un à-coup d'une seule bougie ne déplace pas la zone). null si aucune. */
  function ratio(usdt, usdc) {
    const by = new Map(usdt.map(k => [k.time, k.close]));
    const r = usdc.filter(k => by.get(k.time) > 0 && k.close > 0).slice(-3).map(k => k.close / by.get(k.time)).sort((a, b) => a - b);
    return r.length ? r[(r.length - 1) >> 1] : null;
  }

  const one = (q, k) => ({ time: q.time, open: q.open * k, high: q.high * k, low: q.low * k, close: q.close * k, volume: q.volume });
  /** Bougies USDT exprimées en USDC (volume USDT gardé). */
  const scale = (rows, k) => rows.map(q => one(q, k));

  /** Vraies bougies USDC sur les heures des bougies USDT (à défaut, converties par k) et rapport à l'ouverture de chacune → { h, k }. */
  function align(usdt, usdc, k) {
    const by = new Map(usdc.map(q => [q.time, q])), h = [], r = [];
    for (const q of usdt) { const u = by.get(q.time); h.push(u || one(q, k)); r.push(u ? u.open / q.open : k); }
    return { h, k: r };
  }

  /** Zones calculées en USDT (Rebound.levels) → en USDC. */
  function levels(lv, k) {
    const out = lv.map((x, i) => x * k[i]);
    if (lv.next) out.next = lv.next.map((x, i) => x * k[i]);
    return out;
  }
  /** Note d'une heure (Rebound.each) → ses prix en USDC. */
  const priced = (f, k) => Object.assign({}, f, { open: f.open * k, hi24: f.hi24 * k, low24: f.low24 * k });

  const api = { ratio, scale, align, levels, priced };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pair = api;
})(typeof window !== 'undefined' ? window : globalThis);
