/*
 * Trade de l'app : ce que la strategy Spot active propose, en direct (carte de l'accueil) et dans le Journal.
 * Même calcul aux deux endroits : la strategy rejouée bougie par bougie depuis le début du mois, mise fixe.
 *  - run      : trades du mois + position encore ouverte (avec stop et P&L en €) ;
 *  - proposal : sans position, le prochain achat proposé (maintenant, zone à toucher puis rebond, ou ordre limite).
 */
(function (root) {
  'use strict';
  const SB = typeof module !== 'undefined' && module.exports ? require('./spot-backtest.js') : root.SpotBacktest;
  const LV = typeof module !== 'undefined' && module.exports ? require('./levels.js') : root.Levels;

  /**
   * candles : bougies de l'intervalle de la strategy (avec avant le mois de quoi calculer les niveaux, bougie en cours comprise) ;
   * fromSec : début du mois (s). → { trades (vendus à partir de fromSec), open : { entry, entryTime, target, stop, pnlPct, pnlEur } | null }
   */
  function run(candles, s, fromSec, stake, engine) {
    const E = engine || SB;
    let start = candles.findIndex(k => k.time >= fromSec);
    if (start < 0) start = candles.length;
    const r = E.runSpotBacktest(candles, s, { startIndex: start, capital: stake });
    const o = r.stats.openAtEnd;
    return {
      trades: r.trades.filter(x => x.exitTime >= fromSec),
      open: o ? {
        entry: o.entry, entryTime: o.entryTime, target: o.target,
        stop: s.stopPct > 0 ? o.entry * (1 - s.stopPct / 100) : null,
        pnlPct: o.unrealizedPct, pnlEur: (stake * o.unrealizedPct) / 100,
      } : null,
    };
  }

  /**
   * Sans position : prochain achat. closed = bougies clôturées de l'intervalle de la strategy.
   * kind : buyNow (acheter maintenant), confirm (prix dans la zone, achat si la bougie en cours finit en rebond),
   *        zone (attendre que le prix touche la zone puis rebondisse), limit (ordre limite à poser), none (rien : voir state).
   */
  function proposal(closed, price, s, levels) {
    const a = (levels || LV).advise(closed, price, s, null);
    const confirm = !!(s.confirm && s.confirm !== 'none');
    const kind = a.state === 'buy' ? 'buyNow' : a.state === 'confirm' ? 'confirm' : a.state === 'wait' ? (confirm ? 'zone' : 'limit') : 'none';
    return {
      kind, state: a.state, entry: a.entry, target: a.target, stop: a.stop, netPct: a.netPct, distancePct: a.distancePct,
      bottom: a.support ? a.support.bottom : null, top: a.support ? a.support.top : null, prob: a.win ? a.win.prob : null,
    };
  }

  /** Bougies mises à jour : les plus récentes remplacent celles de même heure, les nouvelles s'ajoutent. */
  function merge(old, fresh) {
    const by = new Map(old.map(k => [k.time, k]));
    for (const k of fresh) by.set(k.time, k);
    return [...by.values()].sort((a, b) => a.time - b.time);
  }

  const api = { run, proposal, merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AppTrade = api;
})(typeof window !== 'undefined' ? window : globalThis);
