/*
 * L'ordre d'achat posé sur OKX : est-il toujours bon, faut-il le déplacer, a-t-il dû passer ? Calcul pur.
 * Règle mesurée (docs/memoire.md §53) : garder l'ordre tant que sa chance reste à 4 points autour du but (77 à 85 % sur BTC, 79 à 87 % sur ETH en ALL IN).
 * Même gain que le reposer à chaque passage, trois fois moins de changements. Ne jamais le remonter coûte un tiers du gain.
 * Enregistré par crypto : { price, time (s), dip } ; price 0 = annulé ou consommé à cette heure. Le plus récent gagne (deux appareils).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rebound.js'));
  else root.Orders = factory(root.Rebound);
})(typeof self !== 'undefined' ? self : this, function (Rebound) {
  'use strict';
  const KEEP = 4, H = 3600;
  const ok = o => !!o && typeof o === 'object' && Number.isFinite(o.price) && o.price >= 0 && o.time > 0;
  const tidy = o => (ok(o) ? Object.assign({ price: o.price, time: o.time }, o.dip === true && o.price ? { dip: true } : null) : null);

  /** Ordre posé maintenant. low : plus bas de la bougie en cours ; s'il était déjà sous l'ordre, cette bougie ne prouve pas qu'il est passé. */
  const place = (price, time, low) => tidy({ price, time, dip: low <= price });
  const cancel = time => ({ price: 0, time });
  const newest = (a, b) => { a = tidy(a); b = tidy(b); return !a || (b && (b.time > a.time || (b.time === a.time && b.price > a.price))) ? b : a; };

  /** L'ordre encore en attente, ou null. held : positions ; trades : ventes du Journal (même crypto). Un achat fait depuis l'a consommé. */
  function active(o, held, trades) {
    o = tidy(o);
    if (!o || !o.price) return null;
    return (held || []).some(x => x.time >= o.time) || (trades || []).some(x => x.buyTime >= o.time) ? null : o;
  }

  /** Heure (s) à laquelle le prix est descendu jusqu'à l'ordre depuis qu'il est posé, ou null. h1, usdc : bougies 1 h ; usdc (les vrais prix) l'emporte. */
  function touched(o, h1, usdc, price, now) {
    const real = new Map((usdc || []).map(k => [k.time, k.low]));
    for (const k of h1 || []) {
      if (k.time + H <= o.time || (k.time <= o.time && o.dip)) continue;
      if ((real.has(k.time) ? real.get(k.time) : k.low) <= o.price) return Math.max(k.time, o.time);
    }
    return price > 0 && price <= o.price ? now : null;
  }

  /**
   * Que faire de l'ordre ? s : { rb (Rebound.now), need, target (prix de la zone du moment, ou null), fall, cap (prix maximum du palier suivant), h1, usdc, price, now }
   * → { state: 'hit' | 'keep' | 'up' | 'down' | 'cancel', chance, target, time }.
   */
  function check(o, s) {
    const chance = Rebound.chance(s.rb.f, o.price), out = { chance, target: s.target > 0 ? s.target : null }, time = touched(o, s.h1, s.usdc, s.price, s.now);
    if (time != null) return Object.assign(out, { state: 'hit', time });
    if (s.fall) return Object.assign(out, { state: 'cancel' });
    if (chance < s.need - KEEP || (s.cap > 0 && o.price > s.cap * 1.0005)) return Object.assign(out, { state: out.target && out.target < o.price ? 'down' : 'cancel' });
    return Object.assign(out, { state: chance > s.need + KEEP && out.target > o.price ? 'up' : 'keep' });
  }

  return { KEEP, tidy, place, cancel, newest, active, touched, check };
});
