/*
 * Paliers : le capital est coupé en 3 parts. Le 1er achat se fait dans la zone de rebond (rebound.js), chaque achat
 * suivant dans la zone du moment, au moins 2 % sous le palier détenu le plus bas (§24) ; chaque part est revendue à SON prix d'achat +2 % net de frais, jamais à
 * perte, quelle que soit l'attente (docs/memoire.md §23).
 */
(function (root) {
  'use strict';

  const DEFAULTS = { totalEur: 5500, parts: 3, stepPct: 2, gainPct: 2, feePct: 0.1 };
  const num = v => (typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(',', '.')));

  /** Une seule strategy : seul le capital se règle. allIn : mode « ALL IN » de l'accueil, tout le capital en un seul achat. */
  function normalize(c) {
    const t = num((c || {}).totalEur);
    return Object.assign({}, DEFAULTS, { totalEur: Number.isFinite(t) && t > 0 ? Math.min(1e9, Math.max(1, t)) : DEFAULTS.totalEur }, (c || {}).allIn ? { allIn: true } : null);
  }

  const trancheEur = c => c.totalEur / c.parts;
  /** Montant (€) du prochain achat. */
  const buyEur = c => (c.allIn ? c.totalEur : trancheEur(c));
  const sellPrice = (c, entry) => (entry * (1 + c.gainPct / 100)) / (1 - c.feePct / 100) ** 2;

  /** Combien de parts un achat occupe : tout le capital en un achat = 3 (parts : noté à l'achat, 1 pour les anciens). */
  const partsOf = (c, eur) => c.allIn ? c.parts : Math.min(c.parts, Math.max(1, Math.round(eur / trancheEur(c))));
  const used = held => held.reduce((n, x) => n + (x.free ? 0 : x.parts || 1), 0);

  const lowest = held => Math.min(...held.map(x => x.entry));

  /** Prix du prochain achat : dans la zone, et au moins 2 % sous le palier détenu le plus bas. null : pas de zone, on attend. */
  function nextBuy(c, held, zone) {
    if (!(zone > 0)) return null;
    return held.length ? Math.min(zone, lowest(held) * (1 - c.stepPct / 100)) : zone;
  }

  /**
   * Échelle des paliers. start = prix de la zone (null : pas de zone) ; held = [{ id, entry, qty, amountUsdt, time, free }].
   * free : achat déclaré hors strategy (suivi et revente, sans compter dans les 3 paliers).
   * → slots du plus haut au plus bas : { n, kind: 'held', tranche, entry, sell } ou { n, kind: 'buy', buy, sell, start, next }.
   * next : le prochain achat à préparer. wait : pas de zone en ce moment, donc pas d'ordre ; buy est alors le prix le plus haut possible.
   */
  function plan(c, start, held) {
    held = held || [];
    const k = 1 - c.stepPct / 100, mine = held.filter(x => !x.free), taken = used(held);
    const slots = held.map(tr => ({ kind: 'held', tranche: tr, entry: tr.entry, sell: sellPrice(c, tr.entry) }));
    let p = nextBuy(c, mine, start), wait = false;
    if (mine.length && !p) { wait = true; p = lowest(mine) * k; }
    const max = c.allIn ? (held.length ? 0 : 1) : c.parts; // ALL IN : une seule position à la fois
    for (let i = taken; i < max && p > 0; i++, p *= k) slots.push({ kind: 'buy', buy: p, sell: sellPrice(c, p), start: !mine.length && i === 0, next: i === taken, wait });
    slots.sort((x, y) => (y.entry || y.buy) - (x.entry || x.buy));
    let n = 0;
    slots.forEach(s => { s.n = s.kind === 'held' && s.tranche.free ? 0 : ++n; });
    return slots;
  }

  /** Part achetée : montant en USDC (champ amountUsdt, nom d'origine), quantité nette des frais d'achat. */
  function buyTranche(c, id, price, amountUsdt, time) {
    return { id, entry: price, amountUsdt, qty: (amountUsdt * (1 - c.feePct / 100)) / price, time };
  }

  /** Gain net (frais de vente compris) si la part était vendue à `price`. */
  function pnl(c, tr, price) {
    const usdt = tr.qty * price * (1 - c.feePct / 100) - tr.amountUsdt;
    return { usdt, pct: (usdt / tr.amountUsdt) * 100 };
  }

  /** Positions détenues au format lu par le widget iPhone « Ma position » (data.json) : prix et montants en USDC, heures en ms. */
  function widget(held, now) {
    const positions = Object.keys(held || {}).flatMap(sym => (held[sym] || []).map(x => ({ coin: sym.replace('USDT', ''), entry: +(+x.entry).toFixed(2), amount: +(+x.amountUsdt).toFixed(2), time: x.time ? x.time * 1000 : null })));
    return { at: new Date(now).toISOString().slice(0, 19) + 'Z', positions };
  }

  const api = { DEFAULTS, normalize, trancheEur, buyEur, partsOf, used, sellPrice, nextBuy, plan, buyTranche, pnl, widget };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ladder = api;
})(typeof window !== 'undefined' ? window : globalThis);
