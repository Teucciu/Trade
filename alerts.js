/*
 * Notifications : quand prévenir, sans répéter. Logique pure, utilisée par le serveur (GitHub Actions, scripts/alerts.js).
 *  - 'zone' : une zone de rebond (rebound.js) apparaît ou se déplace → ordre d'achat à poser ou à ajuster ;
 *  - 'hit'  : le prix est dans la zone, ou juste au-dessus → achat possible maintenant.
 * Navigateur : `Alerts` ; Node : module.exports.
 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Rebound = node ? require('./rebound.js') : root.Rebound;

  const NEAR = 0.5;                                // % au-dessus de la zone : « atteinte »
  const MOVE = 2;                                  // % : une zone déplacée de plus que ça mérite un nouvel ordre
  const COOL = { hit: 6 * 3600, zone: 8 * 3600 };  // pas deux fois la même alerte avant… (s)

  /**
   * d : { h1 (la dernière bougie est en cours), daily (terminées), price, btc : { h1, daily } pour une autre crypto } ; all : mode ALL IN
   * (zone Rebound.SURE, rien pendant une chute, comme dans l'app). → { type, level, chance, price, dist } ou null (pas de zone).
   */
  function signal(d, all) {
    const s = Rebound.now(d.h1, d.daily, d.price, d.btc), z = s && (all ? !s.fall && s.sure : s.zone);
    if (!z) return null;
    const dist = (d.price / z.price - 1) * 100;
    return { type: dist <= NEAR ? 'hit' : 'zone', level: z.price, chance: dist <= 0 ? s.now : z.chance, price: d.price, dist };
  }

  /** À envoyer ? À appeler à chaque passage, même sans zone (sig null). state est modifié. now en secondes. */
  function shouldSend(state, sym, sig, now) {
    const z = state[sym + ':zone'];
    if (!sig) { if (z) z.gone = true; return false; }
    const k = sym + ':' + sig.type, prev = state[k];
    const moved = !!prev && Math.abs(sig.level / prev.level - 1) * 100 > MOVE;
    const send = !prev || (sig.type === 'hit' ? moved || now - prev.t >= COOL.hit : (moved || !!prev.gone) && now - prev.t >= COOL.zone);
    if (send) state[k] = { t: now, level: sig.level };
    if (sig.type === 'hit' && send) state[sym + ':zone'] = { t: now, level: sig.level }; // la zone est déjà annoncée
    return send;
  }

  const api = { NEAR, MOVE, COOL, signal, shouldSend };
  if (node) module.exports = api;
  else root.Alerts = api;
})(typeof window !== 'undefined' ? window : globalThis);
