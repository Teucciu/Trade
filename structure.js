// Structure de marché (portage de l'indicateur TradingView « LGS Market Structure V4 », partie 4) :
// Structure High / Low en escalier, direction haussière (1) ou baissière (-1), cassures par le corps des bougies.
// Testé sur 9 ans de BTC / ETH (docs/recherche/2026-12-21-structure-lgs.txt) : la structure 4h haussière réduit le capital
// bloqué des paliers (option « prudente »), sans prédire seule la revente +2 %.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Structure = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /**
   * c : bougies { open, high, low, close } terminées, de la plus ancienne à la plus récente.
   * → { hi[], lo[], dir[], ev[] } : valeurs connues à la clôture de chaque bougie (aucune information future).
   * ev : 'bosUp' (cassure haussière), 'chochUp' (retournement haussier), 'bosDown', 'chochDown' ou ''.
   */
  function compute(c) {
    const n = c.length;
    const out = { hi: new Array(n).fill(NaN), lo: new Array(n).fill(NaN), dir: new Array(n).fill(0), ev: new Array(n).fill('') };
    let SH = NaN, SL = NaN, dir = 0, expanding = false, lastBreak = -1;
    let cycH = NaN, cycL = NaN, pbH = NaN, pbL = NaN, sellLow = NaN, buyHigh = NaN, sellBar = NaN, buyBar = NaN;
    const nz = (v, d) => (Number.isNaN(v) ? d : v);
    for (let i = 0; i < n; i++) {
      const { open, high, low, close } = c[i];
      const bodyHigh = Math.max(open, close), bodyLow = Math.min(open, close);
      const localHigh = i >= 2 && c[i - 1].high >= c[i - 2].high && c[i - 1].high > high;
      const localLow = i >= 2 && c[i - 1].low <= c[i - 2].low && c[i - 1].low < low;
      let ev = '';
      if (i > 0) {
        // dernier mouvement vendeur / acheteur : corps qui clôture sous le plus bas (au-dessus du plus haut) précédent
        if (bodyLow < c[i - 1].low) { sellLow = low; sellBar = i; } else if (!Number.isNaN(sellLow)) sellLow = Math.min(sellLow, low);
        if (bodyHigh > c[i - 1].high) { buyHigh = high; buyBar = i; } else if (!Number.isNaN(buyHigh)) buyHigh = Math.max(buyHigh, high);
      }
      if (Number.isNaN(SH) || Number.isNaN(SL)) { SH = high; SL = low; cycH = high; cycL = low; }
      else {
        cycH = Math.max(nz(cycH, high), high); cycL = Math.min(nz(cycL, low), low);
        if (!expanding && dir === 1) pbL = Math.min(nz(pbL, low), low);
        else if (!expanding && dir === -1) pbH = Math.max(nz(pbH, high), high);
        const breakUp = bodyHigh > SH && (dir !== 1 || !expanding);
        const breakDown = bodyLow < SL && (dir !== -1 || !expanding);
        if (breakUp && (!breakDown || close >= open)) {
          if (!Number.isNaN(sellBar) && sellBar > lastBreak) SL = Math.min(sellLow, low);
          else if (dir === 1 && !Number.isNaN(pbL)) SL = pbL;
          else if (dir !== 1) SL = cycL;
          ev = dir === 1 ? 'bosUp' : 'chochUp';
          SH = high; dir = 1; expanding = true; lastBreak = i; cycH = high; cycL = low; pbH = NaN; pbL = NaN;
        } else if (breakDown) {
          if (!Number.isNaN(buyBar) && buyBar > lastBreak) SH = Math.max(buyHigh, high);
          else if (dir === -1 && !Number.isNaN(pbH)) SH = pbH;
          else if (dir !== -1) SH = cycH;
          ev = dir === -1 ? 'bosDown' : 'chochDown';
          SL = low; dir = -1; expanding = true; lastBreak = i; cycH = high; cycL = low; pbH = NaN; pbL = NaN;
        } else if (expanding) {
          // expansion : le sommet (creux) suit le prix jusqu'à un sommet (creux) local qui le verrouille
          if (dir === 1) { if (localHigh && c[i - 1].high === SH) { expanding = false; pbL = low; } else SH = Math.max(SH, high); }
          else if (dir === -1) { if (localLow && c[i - 1].low === SL) { expanding = false; pbH = high; } else SL = Math.min(SL, low); }
        }
      }
      out.hi[i] = SH; out.lo[i] = SL; out.dir[i] = dir; out.ev[i] = ev;
    }
    return out;
  }

  /** Bougies 1h → bougies de `hours` heures (UTC). Chaque bougie garde `last`, l'index de sa dernière bougie 1h. */
  function resample(h1, hours) {
    const out = [], span = hours * 3600;
    for (let i = 0; i < h1.length; i++) {
      const b = Math.floor(h1[i].time / span) * span, k = out[out.length - 1];
      if (!k || k.time !== b) out.push({ time: b, open: h1[i].open, high: h1[i].high, low: h1[i].low, close: h1[i].close, last: i });
      else { k.high = Math.max(k.high, h1[i].high); k.low = Math.min(k.low, h1[i].low); k.close = h1[i].close; k.last = i; }
    }
    return out;
  }

  /**
   * Direction de la structure `hours` h connue à la clôture de chaque bougie 1h : seulement les bougies longues terminées.
   * → Int8Array (1, -1 ou 0) de la longueur de h1.
   */
  function dirOnHourly(h1, hours) {
    const R = resample(h1, hours), s = compute(R), out = new Int8Array(h1.length), span = hours * 3600;
    let k = -1;
    for (let i = 0; i < h1.length; i++) {
      while (k + 1 < R.length && R[k + 1].time + span <= h1[i].time + 3600) k++;
      out[i] = k >= 0 ? s.dir[k] : 0;
    }
    return out;
  }

  /** Dernier état (bougies terminées) : { dir, hi, lo, ev, time } ou null. */
  function last(c) {
    if (!c || c.length < 3) return null;
    const s = compute(c), i = c.length - 1;
    let since = i; while (since > 0 && s.dir[since - 1] === s.dir[i]) since--;
    return { dir: s.dir[i], hi: s.hi[i], lo: s.lo[i], ev: s.ev[i], time: c[i].time, since: c[since].time };
  }

  return { compute, resample, dirOnHourly, last };
});
