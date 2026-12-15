/*
 * Détection des zones d'achat (demande) et de vente (offre).
 * Logique pure, sans accès réseau ni DOM : utilisable dans le navigateur
 * (objet global `Zones`) et sous Node (module.exports) pour les tests.
 *
 * Une zone = une « base » (1 à maxBase petites bougies d'hésitation)
 * suivie d'un « départ » (grosse bougie franche). Départ haussier → zone
 * de demande (achat) ; départ baissier → zone d'offre (vente).
 */
(function (root) {
  'use strict';

  const DEFAULTS = { impulse: 1.8, maxBase: 5, baseMax: 1.0, period: 14 };

  /** ATR simple (moyenne du true range). NaN tant qu'il n'y a pas `period` valeurs. */
  function atr(candles, period = 14) {
    const out = new Array(candles.length).fill(NaN);
    const tr = candles.map((k, i) => {
      if (i === 0) return k.high - k.low;
      const pc = candles[i - 1].close;
      return Math.max(k.high - k.low, Math.abs(k.high - pc), Math.abs(k.low - pc));
    });
    let sum = 0;
    for (let i = 0; i < tr.length; i++) {
      sum += tr[i];
      if (i >= period) sum -= tr[i - period];
      if (i >= period) out[i] = sum / period; // fenêtre de `period` TR (on ignore le 1er, sans clôture précédente)
    }
    return out;
  }

  function scoreOf(ratio, tests, baseLen) {
    const strength = Math.min(50, Math.round((ratio / 4) * 50));
    const fresh = tests === 0 ? 30 : tests === 1 ? 15 : 0;
    const base = baseLen <= 2 ? 20 : baseLen <= 4 ? 10 : 5;
    return strength + fresh + base;
  }

  /**
   * Historique complet des zones (y compris celles cassées), pour le backtest.
   * Chaque zone : {type, top, bottom, startIndex, startTime, departIndex, baseLen,
   *   ratio, touches: indices des bougies qui ENTRENT dans la zone,
   *   brokenIndex: bougie dont la clôture casse la zone (Infinity sinon)}.
   * Une zone n'existe qu'APRÈS la clôture de sa bougie de départ (departIndex).
   */
  function zoneHistory(candles, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    if (!candles || candles.length < o.period + 1) return [];
    const a = atr(candles, o.period);
    const out = [];

    for (let i = 1; i < candles.length; i++) {
      const ref = a[i - 1]; // ATR avant le départ, pour ne pas qu'il gonfle sa propre référence
      if (!(ref > 0)) continue;
      const d = candles[i];
      const range = d.high - d.low;
      const body = Math.abs(d.close - d.open);
      if (range < o.impulse * ref || body < 0.5 * range) continue;

      // base : petites bougies contiguës juste avant le départ
      let s = i;
      while (s > 0 && i - s < o.maxBase && candles[s - 1].high - candles[s - 1].low <= o.baseMax * ref) s--;
      const baseLen = i - s;
      if (baseLen === 0) continue;
      const base = candles.slice(s, i);

      const bullish = d.close > d.open;
      let top, bottom;
      if (bullish) {
        top = Math.max(...base.map(k => Math.max(k.open, k.close)));
        bottom = Math.min(...base.map(k => k.low));
        if (d.close <= top) continue;
      } else {
        bottom = Math.min(...base.map(k => Math.min(k.open, k.close)));
        top = Math.max(...base.map(k => k.high));
        if (d.close >= bottom) continue;
      }
      if (!(top > bottom)) continue;

      // suivi après le départ : entrées dans la zone et cassure
      const touches = [];
      let wasIn = false, brokenIndex = Infinity;
      for (let j = i + 1; j < candles.length; j++) {
        const k = candles[j];
        const isIn = bullish ? k.low <= top : k.high >= bottom;
        if (isIn && !wasIn) touches.push(j);
        wasIn = isIn;
        if (bullish ? k.close < bottom : k.close > top) { brokenIndex = j; break; }
      }

      out.push({
        type: bullish ? 'demand' : 'supply',
        top, bottom,
        startIndex: s,
        startTime: candles[s].time,
        departIndex: i,
        baseLen,
        ratio: range / ref,
        touches,
        brokenIndex,
      });
    }
    return out;
  }

  /** Score d'une zone tel qu'on le connaissait juste avant la bougie `j`. */
  function scoreAt(z, j) {
    let tests = 0;
    for (const t of z.touches) if (t < j) tests++;
    return scoreOf(z.ratio, tests, z.baseLen);
  }

  /**
   * @param candles bougies CLÔTURÉES {time, open, high, low, close}
   * @returns zones encore valides, triées par note décroissante
   */
  function detectZones(candles, opts) {
    const found = zoneHistory(candles, opts)
      .filter(z => z.brokenIndex === Infinity)
      .map(z => ({
        type: z.type, top: z.top, bottom: z.bottom,
        startIndex: z.startIndex, startTime: z.startTime, departIndex: z.departIndex,
        tests: z.touches.length,
        score: scoreOf(z.ratio, z.touches.length, z.baseLen),
      }));

    // chevauchements de même type : on garde la meilleure note
    found.sort((x, y) => y.score - x.score || y.departIndex - x.departIndex);
    const kept = [];
    for (const z of found) {
      const clash = kept.some(k => k.type === z.type && z.bottom < k.top && z.top > k.bottom);
      if (!clash) kept.push(z);
    }
    return kept;
  }

  function distancePct(z, price) {
    if (price >= z.bottom && price <= z.top) return 0;
    const gap = price > z.top ? price - z.top : z.bottom - price;
    return (gap / price) * 100;
  }

  /** Zones triées de la plus proche à la plus lointaine du prix, avec `distancePct`. */
  function nearestZones(zones, price) {
    return zones
      .map(z => Object.assign({}, z, { distancePct: distancePct(z, price) }))
      .sort((x, y) => x.distancePct - y.distancePct);
  }

  /** Zone qui contient le prix (la mieux notée), ou null. */
  function zoneAt(zones, price) {
    let best = null;
    for (const z of zones) if (price >= z.bottom && price <= z.top && (!best || z.score > best.score)) best = z;
    return best;
  }

  /**
   * Gestion des alertes d'entrée en zone. Une zone ne re-déclenche pas
   * d'alerte avant `cooldownSec` (évite les bips en rafale quand le prix
   * oscille sur le bord d'une zone).
   * check(zones, price, nowSec, silent) -> { zone, entered }
   */
  function createAlerter(cooldownSec) {
    let current = null;
    const lastAlert = {};
    return {
      check(zones, price, now, silent) {
        const z = zoneAt(zones, price);
        const key = z ? `${z.type}:${z.bottom}:${z.top}` : null;
        if (key === current) return { zone: z, entered: false };
        current = key;
        if (!z || silent) return { zone: z, entered: false };
        const recent = lastAlert[key] != null && now - lastAlert[key] < cooldownSec;
        if (recent) return { zone: z, entered: false };
        lastAlert[key] = now;
        return { zone: z, entered: true };
      },
      reset() { current = null; },
    };
  }

  const api = { DEFAULTS, atr, zoneHistory, scoreAt, scoreOf, detectZones, nearestZones, zoneAt, createAlerter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Zones = api;
})(typeof window !== 'undefined' ? window : globalThis);
