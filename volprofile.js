/*
 * Profil de volume (docs/memoire.md §10) : le volume rangé par prix plutôt que par temps.
 * POC = prix le plus échangé ; zone de valeur (VAL → VAH) = 70 % du volume autour du POC. Calculé sur la veille (jour UTC)
 * et sur les 7 jours précédents, avec des bougies 15 min dont le volume est réparti sur toute leur hauteur.
 * Testé sur 1 751 cycles de paliers : un POC entre l'achat et la revente ralentit la revente (54 h contre 35 h en médiane) ;
 * une route « creuse » (peu échangée la veille) l'accélère (28 h contre 48 h). Logique pure (navigateur : `VolProfile`).
 */
(function (root) {
  'use strict';

  const BIN = 0.001; // une case = 0,1 % de prix
  const LN = Math.log(1 + BIN);

  /** Profil des bougies de [fromSec, toSec). → { lo, hi, n, bins, tot, poc, vah, val } ou null. */
  function build(candles, fromSec, toSec) {
    const cs = candles.filter(c => c.time >= fromSec && c.time < toSec && c.volume > 0 && c.low > 0);
    if (!cs.length) return null;
    let lo = Infinity, hi = -Infinity;
    for (const c of cs) { lo = Math.min(lo, c.low); hi = Math.max(hi, c.high); }
    const n = Math.max(1, Math.ceil(Math.log(hi / lo) / LN));
    const bins = new Array(n + 1).fill(0);
    const idx = p => Math.min(n, Math.max(0, Math.floor(Math.log(p / lo) / LN)));
    let tot = 0;
    for (const c of cs) {
      const i0 = idx(c.low), i1 = idx(c.high), v = c.volume / (i1 - i0 + 1);
      for (let i = i0; i <= i1; i++) bins[i] += v;
      tot += c.volume;
    }
    let poc = 0;
    for (let i = 1; i <= n; i++) if (bins[i] > bins[poc]) poc = i;
    let l = poc, h = poc, acc = bins[poc];
    while (acc < 0.7 * tot && (l > 0 || h < n)) {
      const dn = l > 0 ? bins[l - 1] : -1, up = h < n ? bins[h + 1] : -1;
      if (up >= dn) acc += bins[++h]; else acc += bins[--l];
    }
    const px = i => lo * (1 + BIN) ** (i + 0.5);
    return { lo, hi, n, bins, tot, poc: px(poc), vah: px(h), val: px(l) };
  }

  /** Prix du milieu de la case i. */
  const binPrice = (P, i) => P.lo * (1 + BIN) ** (i + 0.5);

  /** Volume moyen par case entre deux prix, relatif à la moyenne du profil (1 = moyen, 0 = vide ou hors du profil). */
  function density(P, a, b) {
    const avg = P.tot / (P.n + 1);
    let v = 0, c = 0;
    for (let p = a; p < b; p *= 1 + BIN) {
      c++;
      if (p >= P.lo && p <= P.hi) v += P.bins[Math.min(P.n, Math.max(0, Math.floor(Math.log(p / P.lo) / LN)))];
    }
    return c ? v / c / avg : 0;
  }

  /** Profils de la veille (jour UTC précédent) et des 7 jours précédents, à l'instant nowSec. */
  function context(candles, nowSec) {
    if (!candles || !candles.length) return null;
    const day0 = Math.floor(nowSec / 86400) * 86400;
    const day = build(candles, day0 - 86400, day0), week = build(candles, day0 - 7 * 86400, day0);
    return day && week ? { day, week } : null;
  }

  /** Entre un achat et sa revente : volume de la veille à traverser, POC de la veille / de la semaine sur la route. */
  function route(ctx, buy, sell) {
    const between = p => p > buy && p <= sell;
    return { dayRoute: density(ctx.day, buy, sell), pocDay: between(ctx.day.poc), pocWeek: between(ctx.week.poc) };
  }

  const api = { BIN, build, binPrice, density, context, route };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VolProfile = api;
})(typeof self !== 'undefined' ? self : this);
