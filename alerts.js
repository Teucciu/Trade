/*
 * Notifications « très bonne zone d'achat » et « trade intéressant » : quand prévenir, sans répéter.
 * Logique pure, partagée par l'app (app ouverte) et le serveur (GitHub Actions, scripts/alerts.js, app fermée).
 * Navigateur : `Alerts` ; Node : module.exports.
 */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && module.exports;
  const Ladder = node ? require('./ladder.js') : root.Ladder;
  const Phase = node ? require('./phase.js') : root.Phase;
  const Levels = node ? require('./levels.js') : root.Levels;

  const GREAT = 80;        // score « très bon moment » (tranche 80-100 %)
  const NEAR = 1;          // % au-dessus du prix d'achat P1 : « bientôt dans la zone »
  const COOL = { zone: 6 * 3600, spot: 3 * 3600 }; // pas deux fois la même alerte avant… (s)
  const MOVE = 1.5;        // % : un prix d'achat qui a bougé plus que ça est une nouvelle alerte

  /**
   * Zone d'entrée P1 : très bon score et prix dans la zone ou à moins de NEAR % au-dessus.
   * d : { h1 (bougies 1h, la dernière en cours), daily (1d clôturées), btcDaily, price } ; c : réglages Paliers.
   * confMin : confirmations exigées (0 à 4, phase.js) ; sans assez d'historique, pas d'alerte.
   * → { type: 'zone', level, bottom, score, price, inZone, distPct, conf } ou null.
   */
  function zoneSignal(d, c, minScore, confMin) {
    c = Ladder.normalize(c);
    const ref = Ladder.high24(d.h1), price = d.price;
    if (!(ref > 0) || !(price > 0)) return null;
    const f = Ladder.features(d.h1, d.daily, price, d.btcDaily);
    if (!f) return null;
    const score = Ladder.entryScore(c, f).prob, level = ref * (1 - c.stepPct / 100);
    const distPct = (price / level - 1) * 100;
    if (score < Math.max(GREAT, minScore || 0) || distPct > NEAR) return null;
    const ph = confMin > 0 ? Phase.now(d.h1, d.daily) : null;
    if (confMin > 0 && !(ph && ph.points >= confMin)) return null;
    return { type: 'zone', level, bottom: level * (1 - c.stepPct / 100), score, price, inZone: distPct <= 0, distPct, conf: ph ? ph.points : null };
  }

  /** Trade intéressant : la strategy Spot dit « Acheter maintenant ». candles : clôturées ; s : strategy Spot. */
  function spotSignal(candles, price, s) {
    const a = Levels.advise(candles, price, s, null);
    if (a.state !== 'buy') return null;
    return { type: 'spot', level: a.entry, target: a.target, netPct: a.netPct, prob: a.win ? a.win.prob : null, price };
  }

  /** À envoyer ? state : { 'BTCUSDT:zone': { t, level } } (modifié si oui). now en secondes. */
  function shouldSend(state, sym, sig, now) {
    const k = sym + ':' + sig.type, prev = state[k];
    const moved = prev && prev.level > 0 && Math.abs(sig.level / prev.level - 1) * 100 > MOVE;
    if (prev && now - prev.t < COOL[sig.type] && !moved) return false;
    state[k] = { t: now, level: sig.level };
    return true;
  }

  const api = { GREAT, NEAR, COOL, MOVE, zoneSignal, spotSignal, shouldSend };
  if (node) module.exports = api;
  else root.Alerts = api;
})(typeof window !== 'undefined' ? window : globalThis);
