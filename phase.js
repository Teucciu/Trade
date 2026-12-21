/*
 * Phase du marché : Stage 1 à 4 (Weinstein), amplitude, momentum, pression acheteuse, balayages (manipulation).
 * 4 confirmations avant de lancer un cycle de paliers (docs/memoire.md §18, testées sur 9 ans de BTC / ETH) :
 *   ampl  : le range des 20 derniers jours vaut au moins 1,15 × son niveau habituel (médiane d'un an) → marché sorti de sa zone serrée ;
 *   mom   : RSI 14 jours au-dessus de 50 ;
 *   stage : Stage 1 (base) ou Stage 2 (hausse) sur la moyenne 50 jours ;
 *   flow  : sur 7 jours, les bougies 1h clôturent plutôt vers leur haut, pondéré par le volume (accumulation).
 * Tout est calculé avec des bougies TERMINÉES avant l'instant noté : aucune information future.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Phase = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const RANGE = 20, YEAR = 365, YEAR_MIN = 120, AMPL = 1.15, RSI_MID = 50, FLOW_H = 168;
  const MA = { mid: { n: 50, slope: 10, flat: 0.01 }, long: { n: 150, slope: 20, flat: 0.02 } }; // 50 j ; 150 j = 30 semaines
  const KEYS = ['ampl', 'mom', 'stage', 'flow'];
  const DAILY = 600; // bougies jour à charger : un an de ranges + de quoi connaître le dernier Stage 2 ou 4

  /**
   * Stage de chaque bougie : 2 = au-dessus d'une moyenne qui monte ; 4 = en dessous d'une moyenne qui baisse ;
   * entre les deux, 1 (base, après un Stage 4) ou 3 (sommet, après un Stage 2). 0 : pas assez d'historique.
   */
  function stages(d, o) {
    o = o || MA.mid;
    const n = d.length, out = new Int8Array(n), ma = new Float64Array(n).fill(NaN);
    let sum = 0, last = 0;
    for (let i = 0; i < n; i++) {
      sum += d[i].close - (i >= o.n ? d[i - o.n].close : 0);
      if (i >= o.n - 1) ma[i] = sum / o.n;
      const s = i >= o.slope ? ma[i] / ma[i - o.slope] - 1 : NaN;
      if (Number.isNaN(s)) continue;
      if (s > o.flat && d[i].close > ma[i]) last = out[i] = 2;
      else if (s < -o.flat && d[i].close < ma[i]) last = out[i] = 4;
      else out[i] = last === 4 ? 1 : last === 2 ? 3 : 0;
    }
    return { stage: out, ma };
  }

  function rsi(d, p) {
    const n = d.length, out = new Float64Array(n).fill(NaN);
    let g = 0, l = 0;
    for (let i = 1; i < n; i++) {
      const x = d[i].close - d[i - 1].close;
      g += (Math.max(x, 0) - g) / p; l += (Math.max(-x, 0) - l) / p;
      if (i >= p) out[i] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
    }
    return out;
  }

  const median = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  /** Tout ce qui ne dépend que des bougies jour terminées. */
  function prepare(daily) {
    const n = daily.length, hi = new Float64Array(n).fill(NaN), lo = new Float64Array(n).fill(NaN), med = new Float64Array(n).fill(NaN), rg = [];
    for (let i = RANGE - 1; i < n; i++) {
      let h = -Infinity, l = Infinity;
      for (let q = i - RANGE + 1; q <= i; q++) { h = Math.max(h, daily[q].high); l = Math.min(l, daily[q].low); }
      hi[i] = h; lo[i] = l; rg.push(h / l - 1);
      if (rg.length > YEAR) rg.shift();
      if (rg.length >= YEAR_MIN) med[i] = median(rg);
    }
    const mid = stages(daily, MA.mid), long = stages(daily, MA.long);
    return { daily, hi, lo, med, rsi: rsi(daily, 14), stage: mid.stage, ma: mid.ma, stageL: long.stage, maL: long.ma };
  }

  /**
   * Confirmations connues juste avant chaque bougie 1h (bougies 1h et jour terminées avant son ouverture).
   * fn(i, r) est appelée pour chaque bougie ; r est réutilisé. r = null tant qu'il manque de l'historique.
   */
  function each(h1, daily, fn) {
    const P = prepare(daily), n = h1.length;
    let d = -1, day = NaN, dHi = -Infinity, dLo = Infinity, num = 0, vol = 0;
    const clv = k => (k.high > k.low ? ((k.close - k.low) - (k.high - k.close)) / (k.high - k.low) : 0) * (k.volume || 0);
    for (let i = 0; i < n; i++) {
      const t = h1[i].time, dd = Math.floor(t / 86400);
      if (dd !== day) { day = dd; dHi = -Infinity; dLo = Infinity; }
      while (d + 1 < daily.length && daily[d + 1].time + 86400 <= t) d++;
      let r = null;
      if (d >= 0 && i >= FLOW_H && P.med[d] > 0 && P.stage[d] && vol > 0) {
        const hi = Math.max(P.hi[d], dHi), lo = Math.min(P.lo[d], dLo), range = hi / lo - 1;
        r = { hi, lo, range, ampl: range / P.med[d], rsi: P.rsi[d], stage: P.stage[d], stageL: P.stageL[d], flow: num / vol, d };
        r.ok = { ampl: r.ampl >= AMPL, mom: r.rsi > RSI_MID, stage: r.stage === 1 || r.stage === 2, flow: r.flow > 0 };
        r.points = KEYS.reduce((a, k) => a + (r.ok[k] ? 1 : 0), 0);
      }
      fn(i, r, P);
      // la bougie i est terminée : elle compte pour la suivante
      dHi = Math.max(dHi, h1[i].high); dLo = Math.min(dLo, h1[i].low);
      num += clv(h1[i]); vol += h1[i].volume || 0;
      if (i >= FLOW_H) { num -= clv(h1[i - FLOW_H]); vol -= h1[i - FLOW_H].volume || 0; }
    }
  }

  /** Nombre de confirmations (0 à 4) avant chaque bougie 1h ; -1 : historique insuffisant. */
  function points(h1, daily) {
    const out = new Int8Array(h1.length).fill(-1);
    each(h1, daily, (i, r) => { if (r) out[i] = r.points; });
    return out;
  }

  /** État actuel. h1 : la dernière bougie peut être en cours (ignorée) ; daily : bougies jour terminées. null si historique insuffisant. */
  function now(h1, daily) {
    if (!h1 || !daily || h1.length <= FLOW_H || daily.length < YEAR_MIN + RANGE) return null;
    let res = null, P = null;
    each(h1, daily, (i, r, p) => { if (i === h1.length - 1) { res = r; P = p; } });
    if (!res) return null;
    const since = (s, i) => { let k = i; while (k > 0 && s[k - 1] === s[i]) k--; return i - k + 1; };
    return Object.assign({}, res, { days: since(P.stage, res.d), daysL: since(P.stageL, res.d), ma: P.ma[res.d], maL: P.maL[res.d], sweep: sweep(h1) });
  }

  /**
   * Dernier balayage de liquidité (« manipulation ») des 48 dernières heures : le prix casse le plus bas (ou le plus haut)
   * des 24 h ou 7 jours d'avant, puis la bougie 1h clôture de l'autre côté. Information seulement : sans effet mesuré sur la revente.
   * → { side: 'low' | 'high', span: 24 | 168, level, time, ago } ou null.
   */
  function sweep(h1, look) {
    const n = h1.length - 1; // dernière bougie en cours : ignorée
    for (let i = n - 1; i >= Math.max(24, n - (look || 48)); i--) {
      for (const span of [168, 24]) {
        if (i < span) continue;
        let lo = Infinity, hi = -Infinity;
        for (let q = i - span; q < i; q++) { lo = Math.min(lo, h1[q].low); hi = Math.max(hi, h1[q].high); }
        const k = h1[i];
        if (k.low < lo && k.close > lo) return { side: 'low', span, level: lo, time: k.time, ago: n - i };
        if (k.high > hi && k.close < hi) return { side: 'high', span, level: hi, time: k.time, ago: n - i };
      }
    }
    return null;
  }

  return { KEYS, AMPL, RSI_MID, FLOW_H, DAILY, YEAR_MIN, RANGE, MA, stages, rsi, prepare, each, points, now, sweep };
});
