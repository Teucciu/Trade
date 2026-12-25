/*
 * Chance de rebond : pour chaque prix de 0 à 10 % sous le marché, probabilité que le prix remonte de +2 % net en 72 h au plus
 * s'il est touché dans les 6 h. La ZONE est le prix le plus haut où cette chance atteint MIN.
 * Moyenne de trois modèles (model.js) : une régression logistique à 11 variables, 250 petits arbres et 30 grands arbres tirés au hasard,
 * appris sur 9 ans de BTC / ETH (docs/memoire.md §25) et toujours notés sur des bougies TERMINÉES.
 * Des formules évoluées (evo.js, docs/memoire.md §50) affinent ensuite cette chance d'un ou deux points.
 * L'agitation des 72 h à venir est prévue à partir de l'agitation récente et du jour de la semaine (le week-end est plus calme).
 * Un modèle par semestre, appris seulement sur ce qui précède (backtest honnête).
 * La strategy : 3 paliers à partir de la zone, espacés de 2 %, chacun revendu à +2 % net, jamais à perte ;
 * ou, en ALL IN, un seul achat à la fois, à SURE %, et jamais pendant une chute (docs/memoire.md §51 et §55).
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./phase.js'), require('./ladder.js'), require('./model.js'), require('./evo.js'));
  else root.Rebound = factory(root.Phase, root.Ladder, root.Model, root.Evo);
})(typeof window !== 'undefined' ? window : globalThis, function (Phase, Ladder, Model, Evo) {
  'use strict';

  const MIN = 80;            // % : chance exigée pour ouvrir un cycle ; en ne vendant jamais à perte, 77 bloquait trop souvent (memoire.md §23)
  const NEXT = 75;           // % : chance exigée pour les paliers 2 et 3, au moins 2 % sous le précédent (memoire.md §24)
  const SURE = { BTC: 81, ETH: 83 }; // % : chance exigée en ALL IN, par crypto : un achat bloqué l'est plus longtemps et plus souvent sur ETH (memoire.md §55)
  const FALL = { span: 120, calm: 30, ma: 200 }; // ALL IN : pas d'achat si le plus bas des 120 dernières heures a moins de 30 h, sauf au-dessus de la moyenne 200 jours
  const STEP = 0.25, MAX = 10; // prix examinés : de 0 à 10 % sous le marché
  const WARM = 720;          // bougies 1h nécessaires avant la première note
  const DAILY = Phase.DAILY; // bougies jour à charger
  const BOX = 6;             // heures de la zone « maintenant » dessinée par l'analyse
  const MODELS = Model.m, FS = Model.fs, GR = Model.gr, NF = FS.length;
  const I = {}; FS.forEach((k, i) => { I[k] = i; });
  const SHIFT = ['hi24p', 'lo6', 'lo72', 'lo168', 'lo720', 'pdh', 'pwl', 'vwap24', 'hi6', 'dd30'].map(k => I[k]); // distances vues depuis le prix visé
  const LOGS = ['vol24', 'vold', 'volr24'].map(k => I[k]);
  const LIN = ['lrep', 'ldd', 'vol24', 'vold', 'repv', 'volr24', 'rsid', 'clv7', 'fv', 'zt', 'dz'].map(k => I[k]);

  function modelAt(t) {
    let m = MODELS[0];
    for (const x of MODELS) if (x.from <= t) m = x;
    return m;
  }
  const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const sig = z => 1 / (1 + Math.exp(-z));

  // ---------- modèle ----------
  const Z = new Float64Array(NF), L = new Float64Array(NF);
  /** Z : les variables de l'heure vues depuis un prix d % sous l'ouverture. */
  function shift(x, d) {
    Z.set(x);
    const k = 1 - d / 100, v = Math.max(0.05, Z[I.vol24]);
    for (const i of SHIFT) Z[i] = ((1 + Z[i] / 100) * k - 1) * 100;
    Z[I.d] = d; Z[I.dv] = d / v; Z[I.repv] = -Z[I.hi24p] / v; Z[I.lrep] = Math.log(1 + Math.max(0.05, -Z[I.hi24p])); Z[I.ldd] = Math.log(d + 1);
    const sg = Math.exp(Z[I.fv]) * Math.sqrt(72); Z[I.zt] = 2.2 / sg; Z[I.dz] = d / sg; // l'objectif et la baisse, mesurés en mouvements ordinaires des 72 h à venir
    Z[I.bas72v] = clip(Z[I.lo72] / v, -20, 20); Z[I.bas168v] = clip(Z[I.lo168] / v, -20, 20);
  }
  /** Chance (%) à d % sous l'ouverture, sans les formules évoluées ; x : variables de l'heure, m : modèle. */
  function at(x, m, d) {
    shift(x, d);
    L.set(Z);
    for (const i of LOGS) L[i] = Math.log(Math.max(0.05, Z[i]));
    let a = m.a[0];
    for (let i = 0; i < LIN.length; i++) a += m.a[i + 1] * L[LIN[i]];
    return deep((100 * (sig(a) + sig(trees(m.g)) + trees(m.e) / m.e.length)) / 3, d);
  }
  /**
   * Prix loin sous le marché (plus de 3 %) : les modèles, qui ont vu peu de ces chutes, y annoncent trop peu. Le besoin
   * se retrouve en 2020-23 et en 2024-26 ; 0,12 est une valeur prudente, sous les deux mesures (docs/recherche/2026-12-23-zones-profondes.txt).
   */
  const DEEP = 0.12;
  const deep = (p, d) => (d > 3 && p > 0 && p < 100 ? 100 * sig(Math.log(p / (100 - p)) + DEEP * (d - 3)) : p);
  /** Somme des arbres sur Z ; arbre à plat : [variable, seuil, taille de la branche gauche, …gauche, …droite], une seule valeur = feuille. */
  function trees(ts) {
    let s = 0;
    for (const t of ts) {
      let p = 0, n = t.length;
      while (n > 1) { const q = t[p + 2]; if (Z[t[p]] <= t[p + 1]) { p += 3; n = q; } else { p += 3 + q; n -= 3 + q; } }
      s += t[p];
    }
    return s;
  }

  // ---------- formules évoluées (evo.js) ----------
  const WIN = [3, 6, 12, 24, 48, 72, 120, 168, 336, 720]; // fenêtres, en heures
  const LV = {}, WI = {}; // place de chaque mesure : prix repères (f.w.l), puis mesures de fenêtre (f.w.v)
  for (const k of ['lo', 'hi', 'vw']) for (const w of WIN) LV['w.' + k + w + '_l'] = Object.keys(LV).length;
  for (const k of ['rng', 'eff', 'buy', 'vol', 'al', 'ah']) for (const w of WIN) WI['w.' + k + w] = Object.keys(WI).length;
  for (const k of ['s7_', 's30_']) for (let q = 1; q <= 12; q++) WI['w.' + k + q] = Object.keys(WI).length;
  const EVO = Evo.map(e => Object.assign({ at: e.c.map(k => (k in LV ? [1, LV[k]] : k in WI ? [2, WI[k]] : [0, I[k]])), u: new Float64Array(e.c.length) }, e));
  const OPS = [(a, b) => a * b, Math.max, Math.min, (a, b) => Math.abs(a - b), (a, b) => a + b, (a, b) => a - b, (a, b) => (b > 0 ? a : -a), (a, b) => (b > 0.5 ? a : 0),
    (a, b) => Math.sin(3 * a + b), (a, b) => Math.exp(-4 * (a * a + b * b)), (a, b) => Math.tanh(3 * a) * Math.tanh(3 * b)];
  const calc = (f, u) => (typeof f === 'number' ? u[f] : OPS[f[0]](calc(f[1], u), calc(f[2], u)));
  /** Rang de x (−1 à 1) parmi les repères triés q. */
  function rank(q, x) {
    const n = q.length - 1;
    if (!(x > q[0])) return x !== x ? rank(q, 0) : -1;
    if (x > q[n]) return 1;
    let a = 0, b = n; // premier repère >= x
    while (b - a > 1) { const c = (a + b) >> 1; if (q[c] < x) a = c; else b = c; }
    return ((a + (x - q[a]) / (q[b] - q[a])) / n) * 2 - 1;
  }
  /** Correction (en logit) à d % sous l'ouverture ; apprise jusqu'à 4 % : la même plus bas. f.w : mesures de fenêtre (each). */
  function evolved(f, d) {
    let e = null;
    for (const x of EVO) if (x.from <= f.time) e = x;
    if (!e || !f.w) return 0;
    const g = Math.min(d, 4), k = 1 - g / 100;
    shift(f.x, g);
    e.at.forEach(([t, i], j) => { e.u[j] = rank(e.q[j], t === 0 ? Z[i] : t === 1 ? ((f.w.l[i] * k - 1) * 100) / f.w.sg : f.w.v[i]); });
    let s = 0;
    for (const [q, a, b] of e.f) s += calc(q, e.u) * a - b;
    return s * e.k;
  }
  const lift = (p, z) => { const q = clip(p / 100, 0.005, 0.995); return z ? 100 * sig(Math.log(q / (1 - q)) + z) : p; };
  const curve = f => f.curve || (f.curve = GR.map(d => lift(at(f.x, f.m, d), evolved(f, d))));

  /** Chance (%) au prix `level` (au plus haut l'ouverture de l'heure, au plus bas −10 %) ; f : variables de l'heure (each / now). */
  function chance(f, level) {
    const c = curve(f), d = clip((1 - level / f.open) * 100, 0, MAX);
    let i = 1;
    while (i < GR.length - 1 && GR[i] < d) i++;
    return c[i - 1] + ((c[i] - c[i - 1]) * (d - GR[i - 1])) / (GR[i] - GR[i - 1]);
  }

  /** Ce qu'un groupe de variables apporte à la chance (en points) par rapport à un marché ordinaire. */
  function effect(f, keys, level) {
    const x = Float64Array.from(f.x), d = clip((1 - level / f.open) * 100, 0, MAX);
    for (const k of keys) x[I[k]] = Model.ref[k];
    return at(f.x, f.m, d) - at(x, f.m, d);
  }

  /** Prix le plus haut (pas de 0,25 %) où la chance atteint `min` ; null si aucun jusqu'à −10 %. from : baisse (%) à partir de laquelle chercher. */
  function zone(f, min, from) {
    const m = min || MIN;
    for (let k = Math.round((from || 0) / STEP); k * STEP <= MAX; k++) {
      const p = f.open * (1 - (k * STEP) / 100), c = chance(f, p);
      if (c >= m) return { price: p, chance: c, drop: k * STEP };
    }
    return null;
  }

  // ---------- variables ----------
  /** Indice du plus haut (s = 1) ou du plus bas (s = −1) des w dernières valeurs, la plus ancienne en cas d'égalité ; −1 au début. */
  function extreme(v, w, s) {
    const n = v.length, out = new Int32Array(n).fill(-1), q = new Int32Array(n);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      while (b > a && s * v[q[b - 1]] < s * v[i]) b--;
      q[b++] = i;
      if (q[a] <= i - w) a++;
      if (i >= w - 1) out[i] = q[a];
    }
    return out;
  }
  function prefix(n, fn) { const p = new Float64Array(n + 1); for (let i = 0; i < n; i++) p[i + 1] = p[i] + fn(i); return p; }
  const mean = (p, i, w) => (p[i + 1] - p[i + 1 - w]) / w;
  function ema(v, span) { // poids normalisés (comme pandas)
    const a = 1 - 2 / (span + 1), out = new Float64Array(v.length);
    let num = 0, den = 0;
    for (let i = 0; i < v.length; i++) { num = num * a + v[i]; den = den * a + 1; out[i] = num / den; }
    return out;
  }

  /** Variables tirées des bougies jour terminées. */
  function days(d) {
    const n = d.length, c = Float64Array.from(d, k => k.close), hi = d.map(k => k.high), lo = d.map(k => k.low), nan = () => new Float64Array(n).fill(NaN);
    const val = (v, ix) => i => (ix[i] < 0 ? NaN : v[ix[i]]);
    const h20 = val(hi, extreme(hi, 20, 1)), l20 = val(lo, extreme(lo, 20, -1)), h60 = val(hi, extreme(hi, 60, 1)), l60 = val(lo, extreme(lo, 60, -1)), l7 = val(lo, extreme(lo, 7, -1));
    const vp = prefix(n, i => d[i].volume || 0), vold = nan(), r20 = nan(), med = nan(), hist = new Float64Array(n);
    const e12 = ema(c, 12), e26 = ema(c, 26), macd = e12.map((x, i) => x - e26[i]), s9 = ema(macd, 9);
    for (let i = 0; i < n; i++) {
      hist[i] = ((macd[i] - s9[i]) / c[i]) * 100;
      r20[i] = (h20(i) / l20(i) - 1) * 100;
      if (i >= 30) {
        let m = 0, s = 0;
        for (let q = i - 29; q <= i; q++) m += Math.log(c[q] / c[q - 1]) / 30;
        for (let q = i - 29; q <= i; q++) s += (Math.log(c[q] / c[q - 1]) - m) ** 2;
        vold[i] = Math.sqrt(s / 29) * 100;
      }
      if (i >= 198) { const s = Array.from(r20.subarray(i - 179, i + 1)).sort((a, b) => a - b); med[i] = (s[89] + s[90]) / 2; }
    }
    return { n, time: d.map(k => k.time), c, hi, h60, l60, l7, vold, med, hist, rsi: Phase.rsi(d, 14), v90: i => (i >= 89 ? vp[i + 1] - vp[i - 89] : NaN) };
  }

  /**
   * Variables connues à l'ouverture de chaque bougie 1h : fn(i, f) ; f = null tant qu'il manque de l'historique.
   * btc : { h1, daily } du Bitcoin quand on note une autre crypto (null : on note le Bitcoin).
   * from : première heure à noter, ou i → vrai pour les seules heures voulues (les autres reçoivent null, sans calcul).
   */
  function each(h1, daily, btc, fn, from) {
    const skip = typeof from === 'function' ? i => !from(i) : i => i < (from || 0);
    const n = h1.length, D = days(daily), B = btc ? days(btc.daily) : D, c0 = n ? h1[0].close : 1;
    const c = Float64Array.from(h1, k => k.close), hi = Float64Array.from(h1, k => k.high), lo = Float64Array.from(h1, k => k.low), v = Float64Array.from(h1, k => k.volume || 0);
    const X = {}, N = {};
    for (const w of [...WIN, 480]) { X[w] = extreme(hi, w, 1); N[w] = extreme(lo, w, -1); }
    const pk = prefix(n, i => Math.log(hi[i] / lo[i]) ** 2 / (4 * Math.LN2)); // agitation de l'heure (Parkinson)
    const V6 = extreme(v, 6, 1), rng = prefix(n, i => ((hi[i] - lo[i]) / c[i]) * 100), vol = prefix(n, i => v[i]), cv = prefix(n, i => (c[i] / c0) * v[i]);
    const cp = prefix(n, i => c[i] / c0), c2 = prefix(n, i => (c[i] / c0) ** 2), step = prefix(n, i => (i ? Math.abs(c[i] - c[i - 1]) : 0));
    const clv = prefix(n, i => (hi[i] > lo[i] ? ((c[i] - lo[i] - (hi[i] - c[i])) / (hi[i] - lo[i])) * v[i] : 0));
    const tv = prefix(n, i => ((hi[i] + lo[i] + c[i]) / 3 / c0) * v[i]), up = prefix(n, i => (i && c[i] > c[i - 1] ? v[i] : 0)), way = prefix(n, i => (i ? Math.abs(Math.log(c[i] / c[i - 1])) : 0));
    const r1 = Phase.rsi(h1, 14), r4 = Phase.rsi(h1, 56);
    /** Mesures de fenêtre des formules évoluées : l, ouverture / prix repère ; v, le reste ; sg : agitation d'un jour (7 derniers jours). */
    const windows = i => {
      const j = i - 1, o = h1[i].open, sd = w => Math.sqrt(mean(pk, j, w)) * 100 * Math.sqrt(24), sg = sd(168), l = [], v = [], W = fn => WIN.forEach(w => v.push(fn(w)));
      for (const w of WIN) l.push(o / lo[N[w][j]]);
      for (const w of WIN) l.push(o / hi[X[w][j]]);
      for (const w of WIN) l.push(o / ((c0 * mean(tv, j, w)) / mean(vol, j, w)));
      W(w => ((hi[X[w][j]] / lo[N[w][j]] - 1) * 100) / sg);
      W(w => Math.log(c[j] / c[j - w]) / (mean(way, j, w) * w));
      W(w => mean(up, j, w) / mean(vol, j, w));
      W(w => sd(w) / sg);
      W(w => (i - N[w][j]) / w);
      W(w => (i - X[w][j]) / w);
      for (const w of [168, 720]) for (let q = 1; q <= 12; q++) v.push((Math.log(o / c[i - (w / 12) * q]) * 100) / sg);
      return { l, v, sg };
    };
    const bt = btc ? new Map(btc.h1.map(k => [k.time, k.close])) : null;
    const pct = (a, b) => (a / b - 1) * 100;
    let d = -1, b = -1;
    for (let i = 0; i < n; i++) {
      const j = i - 1;
      if (i < WARM || skip(i)) { fn(i, null); continue; }
      const day = Math.floor(h1[j].time / 86400) * 86400; // jours terminés avant le début du jour de la dernière bougie terminée
      while (d + 1 < D.n && D.time[d + 1] + 86400 <= day) d++;
      while (b + 1 < B.n && B.time[b + 1] + 86400 <= day) b++;
      if (d < 199 || b < 49) { fn(i, null); continue; }
      const p = c[j], x = new Float64Array(NF), set = (k, y) => { x[I[k]] = y; };
      const bb = w => { const m = mean(cp, j, w), s = Math.sqrt(Math.max(0, (mean(c2, j, w) - m * m) * w) / (w - 1)); return s > 0 ? (p / c0 - m) / s : 0; };
      const roc = w => pct(p, c[j - w]), rg = w => pct(hi[X[w][j]], lo[N[w][j]]), pos = (h, l) => (h > l ? (p - l) / (h - l) : 0.5);
      const h24 = hi[X[24][j - 1]], vol24 = mean(rng, j, 24), v168 = mean(vol, j, 168), path = step[j + 1] - step[j - 167];
      set('hi24p', pct(p, h24)); set('vol24', vol24); set('vold', D.vold[d]); set('volr24', mean(vol, j, 24) / mean(vol, j, 720)); set('rsid', D.rsi[d]);
      set('clv7', (clv[j + 1] - clv[j - 167]) / (v168 * 168)); set('rsi1h', r1[j]); set('rsi4h', r4[j]);
      for (const w of [4, 12, 24, 72, 168, 336]) set('roc' + w, roc(w));
      for (const w of [20, 72, 168]) set('bb' + w, bb(w));
      set('vwap24', pct((p / c0) * (vol[j + 1] - vol[j - 23]), cv[j + 1] - cv[j - 23]));
      for (const w of [6, 72, 168, 720]) set('lo' + w, pct(p, lo[N[w][j]]));
      set('hi6', pct(p, hi[X[6][j]])); set('rng6', rg(6)); set('rng7', rg(168)); set('rng20', rg(480));
      set('pos7', pos(hi[X[168][j]], lo[N[168][j]])); set('pos20', pos(hi[X[480][j]], lo[N[480][j]])); set('dd30', pct(p, hi[X[720][j]]));
      set('eff7', path > 0 ? Math.abs(p - c[j - 168]) / path : 0); set('volratio', vol24 / mean(rng, j, 720)); set('vspike6', v[V6[j]] / v168);
      set('ibs24', pos(hi[X[24][j]], lo[N[24][j]])); set('low_age', j - N[72][j]);
      set('tr50', pct(p, D.c[d - 49])); set('tr200', pct(p, D.c[d - 199])); set('macdD', D.hist[d]); set('macdDd', D.hist[d] - D.hist[d - 1]);
      set('pdh', pct(p, D.hi[d])); set('pwl', pct(p, D.l7(d))); set('acc7', roc(168) - pct(c[j - 168], c[j - 336]));
      const b72 = bt ? pct(bt.get(h1[j].time), bt.get(h1[j].time - 72 * 3600)) : roc(72), H = Math.max(hi[X[720][j]], D.h60(d)), Lo = Math.min(lo[N[720][j]], D.l60(d));
      set('btc50', pct(B.c[b], B.c[b - 49])); set('btc72', b72); set('rel72', roc(72) - b72); set('tight20', rg(480) / D.med[d]);
      set('rng60', pct(H, Lo)); set('pos60', pos(H, Lo)); set('volr7', v168 / (D.v90(d) / 2160)); set('eth', bt ? 1 : 0);
      // agitation des 72 h à venir : agitation passée (6 h à 30 jours) + heure de la semaine (0 = lundi 0 h UTC), réglages figés avec le modèle
      const m = modelAt(h1[i].time), hz = m.h[bt ? 1 : 0], s72 = hz.s[(Math.floor(h1[i].time / 3600) + 72) % 168], r24 = clip(roc(24), -20, 20), rv = w => 0.5 * Math.log(mean(pk, j, w)) + Math.log(100), rv24 = rv(24);
      const fv = [rv(6), rv24, rv(72), rv(168), rv(720), r24, Math.abs(r24), s72, 1].reduce((a, y, q) => a + y * hz.k[q], 0);
      set('s72', s72); set('fv', fv); set('fr', fv - rv24);
      fn(i, x.every(Number.isFinite) ? { time: h1[i].time, open: h1[i].open, hi24: h24, vol24, rsi: D.rsi[d], flow: x[I.clv7], soon: fv - rv24, low24: lo[N[24][j]], x, m, w: windows(i) } : null);
    }
  }

  /** Prix de la zone connu à l'ouverture de chaque bougie 1h (NaN : pas de zone, rien à acheter). .next : zone des paliers 2 et 3. from : voir each. */
  function levels(h1, daily, btc, min, from) {
    const out = new Float64Array(h1.length).fill(NaN), next = new Float64Array(h1.length).fill(NaN);
    each(h1, daily, btc, (i, f) => {
      const a = f && !min && zone(f, NEXT), z = f && (min ? zone(f, min) : a && zone(f, MIN, a.drop));
      if (a) next[i] = a.price;
      if (z) out[i] = z.price;
    }, from);
    if (!min) out.next = next;
    return out;
  }

  /** Chance (%) exigée pour le premier achat, selon le mode et, en ALL IN, la crypto (« BTCUSDT »). */
  const need = (c, sym) => (c && c.allIn ? SURE[String(sym).slice(0, 3)] || Math.max(SURE.BTC, SURE.ETH) : MIN);
  const sure = btc => (btc ? SURE.ETH : SURE.BTC); // btc : voir each, absent pour BTC lui-même

  /**
   * « Couteau qui tombe » : i → { low, time, until } si le prix a fait un nouveau plus bas il y a peu, sinon null. i : heure qui s'ouvre ;
   * seules les bougies terminées avant comptent. until : heure à partir de laquelle l'achat redevient possible, sans nouveau plus bas.
   */
  function falling(h1, daily) {
    const N = extreme(h1.map(k => k.low), FALL.span, -1), sum = prefix(daily.length, i => daily[i].close);
    let d = 0;
    return i => {
      if (i < FALL.span) return null;
      if (d && daily[d - 1].time + 86400 > h1[i].time) d = 0;
      while (d < daily.length && daily[d].time + 86400 <= h1[i].time) d++;
      if (d >= FALL.ma && daily[d - 1].close > mean(sum, d - 1, FALL.ma)) return null; // marché de fond haussier : les creux s'achètent tout de suite
      const k = N[i - 1];
      return i - 1 - k >= FALL.calm ? null : { low: h1[k].low, time: h1[k].time, until: h1[k].time + (FALL.calm + 1) * 3600 };
    };
  }

  /** Zones du mode choisi : ALL IN (SURE, et rien pendant une chute) ou 3 paliers (levels). c : réglages (Ladder.normalize). */
  function rule(h1, daily, btc, c, from) {
    if (!c.allIn) return levels(h1, daily, btc, 0, from);
    const out = levels(h1, daily, btc, sure(btc), from), knife = falling(h1, daily);
    for (let i = 0; i < out.length; i++) if (out[i] > 0 && knife(i)) out[i] = NaN;
    return out;
  }

  /** La zone des BOX dernières heures (l'heure en cours comprise) ; rows : bougies de 1 h ou moins. */
  function box(rows, price) {
    const last = rows[rows.length - 1].time, from = Math.floor(last / 3600) * 3600 - (BOX - 1) * 3600, k = rows.filter(x => x.time >= from), p = price > 0 ? price : rows[rows.length - 1].close;
    return { from: k[0].time, to: last, high: Math.max(p, ...k.map(x => x.high)), low: Math.min(p, ...k.map(x => x.low)) };
  }

  /**
   * Bougies avec l'heure en cours comptée comme terminée au prix en direct, puis une heure qui s'ouvre à ce prix : now() lit alors
   * le marché de maintenant, pas celui du début de l'heure. Aussi juste qu'à l'heure pile (docs/recherche/2026-12-22-bougie-en-cours.txt).
   */
  function live(h1, price) {
    const k = h1[h1.length - 1], p = price > 0 ? price : k.close;
    return h1.slice(0, -1).concat({ time: k.time, open: k.open, high: Math.max(k.high, p), low: Math.min(k.low, p), close: p, volume: k.volume }, { time: k.time + 3600, open: p, high: p, low: p, close: p, volume: 0 });
  }

  /**
   * État actuel. h1 : la dernière bougie est l'heure en cours ; daily : jours terminés ; price : prix en direct ; btc : voir each.
   * → { f, zone, next (zone des paliers 2 et 3), sure (zone ALL IN), fall (chute en cours, voir falling), now (chance au prix actuel), profile: [{ price, drop, chance }], best } ou null.
   */
  function now(h1, daily, price, btc) {
    if (!h1 || !daily || h1.length <= WARM) return null;
    let f = null;
    each(h1, daily, btc, (i, x) => { f = x; }, h1.length - 1); // une seule note à calculer : la dernière
    if (!f) return null;
    const p = price > 0 ? price : f.open, profile = [];
    for (let k = 0; k * STEP <= MAX; k++) { const q = f.open * (1 - (k * STEP) / 100); profile.push({ price: q, drop: k * STEP, chance: chance(f, q) }); }
    return { f, zone: zone(f), next: zone(f, NEXT), sure: zone(f, sure(btc)), fall: falling(h1, daily)(h1.length - 1), now: chance(f, p), profile, best: profile.reduce((a, x) => (x.chance > a.chance ? x : a)) };
  }

  /**
   * Verdict : 'buy' (prix dans la zone ou plus bas), 'order' (zone plus bas : ordre limite à poser), 'wait' (aucune zone).
   * near : la zone est à moins de 1 %. all : mode ALL IN ; alors 'fall' tant que le prix fait de nouveaux plus bas (aucun ordre).
   */
  function verdict(s, price, all) {
    if (!s || !(price > 0)) return null;
    if (all && s.fall) return Object.assign({ kind: 'fall' }, s.fall);
    const z = all ? s.sure : s.zone;
    if (!z) return { kind: 'wait' };
    const dist = (price / z.price - 1) * 100;
    if (dist <= 0) return { kind: 'buy', price, chance: s.now, dist };
    return { kind: 'order', price: z.price, chance: z.chance, dist, near: dist <= 1 };
  }

  /**
   * Rejoue la strategy sur des bougies 1h. lv : levels(h1, daily). o : { startIndex, endIndex, always } ; always : 1er achat à −2 %
   * sous le plus haut 24 h sans condition ; fixed : paliers suivants posés 2 % plus bas sans regarder la zone ; maxHours : sortie forcée au bout de x heures (comparaisons ; par défaut, jamais). Aucun achat et vente du même palier dans la même bougie.
   * → { trades, equity, held, stats } en € (capital totalEur coupé en parts).
   */
  function backtest(h1, lv, c, o) {
    o = o || {};
    const start = Math.max(o.startIndex || 0, 24), end = Math.min(o.endIndex || h1.length, h1.length), fee = 1 - c.feePct / 100, hold = o.maxHours || Infinity, part = Ladder.trancheEur(c), k = 1 - c.stepPct / 100;
    const held = [], trades = [], equity = [];
    let realized = 0, worst = 0, full = 0, inMarket = 0, cycles = 0, lastSell = -1, peak = c.totalEur, maxDd = 0, zoned = 0;
    const value = p => held.reduce((a, x) => a + (part * fee / x.entry) * p * fee - part, 0);
    const buy = (i, price) => held.push({ entry: price, i, time: h1[i].time, n: held.length + 1, sell: Ladder.sellPrice(c, price) });
    for (let i = start; i < end; i++) {
      const q = h1[i];
      for (let j = held.length - 1; j >= 0; j--) {
        const x = held[j];
        const late = i - x.i >= hold; // sortie forcée : vente au marché à l'ouverture
        if (x.i >= i || (!late && q.high < x.sell)) continue;
        const exit = late ? q.open : x.sell, pnl = part * ((exit / x.entry) * fee * fee - 1);
        realized += pnl; lastSell = i;
        trades.push({ entry: x.entry, exit, entryTime: x.time, exitTime: q.time, netPct: (pnl / part) * 100, pnlEur: pnl, n: x.n, bars: i - x.i, outcome: late ? 'time' : 'target' });
        held.splice(j, 1);
      }
      let l = lv[i];
      if (o.always) { l = -Infinity; for (let z = i - 24; z < i; z++) l = Math.max(l, h1[z].high); l *= k; }
      if (l > 0) zoned++;
      if (!held.length && lastSell < i && q.low <= l) { buy(i, Math.min(q.open, l)); cycles++; }
      while (held.length && held.length < c.parts) {
        const next = o.fixed ? Math.min(...held.map(x => x.entry)) * k : Ladder.nextBuy(c, held, (lv.next || lv)[i]);
        if (!next || q.low > next) break;
        buy(i, Math.min(q.open, next));
      }
      const lat = value(q.close), v = c.totalEur + realized + lat;
      equity.push({ time: q.time, value: v });
      worst = Math.min(worst, lat); peak = Math.max(peak, v); maxDd = Math.max(maxDd, ((peak - v) / peak) * 100);
      if (held.length >= c.parts) full++;
      if (held.length) inMarket++;
    }
    const n = end - start, bars = trades.map(x => x.bars).sort((a, b) => a - b), last = n > 0 ? h1[end - 1].close : 0, latent = n > 0 ? value(last) : 0;
    const stats = n > 0 ? {
      profitEur: realized + latent, realizedEur: realized, latentEur: latent, returnPct: ((realized + latent) / c.totalEur) * 100, sells: trades.length, wins: trades.filter(x => x.pnlEur > 0).length, cycles,
      medianHours: bars.length ? bars[bars.length >> 1] : 0, worstLatentEur: worst, maxDrawdownPct: maxDd, fullPct: (full / n) * 100, inMarketPct: (inMarket / n) * 100,
      zonePct: (zoned / n) * 100, holdPct: (last / h1[start].open - 1) * 100,
    } : null;
    return { trades, equity, held, stats };
  }

  /**
   * Risque (%) d'attendre plus de 30 jours les +2 % net, selon la chance de rebond au moment de l'achat : mesuré à chaque heure
   * de juillet 2020 à novembre 2026, BTC et ETH (docs/recherche/2026-12-22-week-end-et-agitation.txt).
   */
  const STUCK = [[48, 15], [60, 12], [67, 10], [72, 8], [77, 5], [87, 5], [92, 3]];
  function stuck(chance) {
    let i = 1;
    while (i < STUCK.length - 1 && chance > STUCK[i][0]) i++;
    const [a, p] = STUCK[i - 1], [b, q] = STUCK[i];
    return p + (q - p) * Math.min(1, Math.max(0, (chance - a) / (b - a)));
  }

  /**
   * Même stratégie sur plusieurs cryptos avec un seul capital : 3 paliers au total, à la première crypto qui arrive dans sa zone.
   * ALL IN (c.allIn) : une seule position, et un seul ordre à la fois, sur la crypto dont la zone est la plus proche du prix.
   * markets : [{ sym, h1, lv }], from : heure de début (s). Avec une seule crypto, même résultat que backtest().
   * → { trades, equity, held, stats }
   */
  function account(markets, c, from) {
    const fee = 1 - c.feePct / 100, part = Ladder.buyEur(c), parts = c.allIn ? 1 : c.parts;
    const mk = markets.map(m => ({ sym: m.sym, h1: m.h1, lv: m.lv, i: Math.max(24, m.h1.findIndex(q => q.time >= from)), held: [], last: 0, lastSell: -1, cur: null }));
    for (const m of mk) m.start = m.i;
    const trades = [], equity = [], used = () => mk.reduce((a, m) => a + m.held.length, 0);
    let realized = 0, worst = 0, full = 0, zoned = 0, lat = 0;
    for (;;) {
      const time = Math.min(...mk.map(m => (m.i < m.h1.length ? m.h1[m.i].time : Infinity)));
      if (time === Infinity) break;
      for (const m of mk) m.cur = m.i < m.h1.length && m.h1[m.i].time === time ? m.h1[m.i] : null;
      for (const m of mk) { // les ventes d'abord : elles libèrent l'argent
        const q = m.cur; if (!q) continue;
        for (let j = m.held.length - 1; j >= 0; j--) {
          const x = m.held[j];
          if (q.high < x.sell) continue;
          const exit = x.sell, pnl = part * ((exit / x.entry) * fee * fee - 1);
          realized += pnl; m.lastSell = m.i;
          trades.push({ sym: m.sym, entry: x.entry, exit, entryTime: x.time, exitTime: time, netPct: (pnl / part) * 100, pnlEur: pnl, n: x.n, bars: m.i - x.i, outcome: 'target' });
          m.held.splice(j, 1);
        }
      }
      let any = false, near = null;
      if (c.allIn) for (const m of mk) { const x = m.cur ? m.lv[m.i] / m.cur.open : NaN; if (x > (near ? near.x : 0)) near = { m, x }; }
      for (const m of mk) {
        const q = m.cur; if (!q) continue;
        const l = m.lv[m.i], buy = price => m.held.push({ sym: m.sym, entry: price, i: m.i, time, n: m.held.length + 1, sell: Ladder.sellPrice(c, price) });
        if (l > 0) any = true;
        if (!m.held.length && m.lastSell < m.i && q.low <= l && used() < parts && (!near || near.m === m)) buy(Math.min(q.open, l));
        while (m.held.length && used() < parts) {
          const next = Ladder.nextBuy(c, m.held, (m.lv.next || m.lv)[m.i]);
          if (!next || q.low > next) break;
          buy(Math.min(q.open, next));
        }
        m.last = q.close; m.i++;
      }
      lat = 0;
      for (const m of mk) for (const x of m.held) lat += (part * fee / x.entry) * m.last * fee - part;
      equity.push({ time, value: c.totalEur + realized + lat });
      worst = Math.min(worst, lat);
      if (used() >= parts) full++;
      if (any) zoned++;
    }
    const n = equity.length, bars = trades.map(x => x.bars).sort((a, b) => a - b);
    const stats = n ? {
      profitEur: realized + lat, realizedEur: realized, latentEur: lat, sells: trades.length, wins: trades.filter(x => x.pnlEur > 0).length,
      medianHours: bars.length ? bars[bars.length >> 1] : 0, worstLatentEur: worst, fullPct: (full / n) * 100, zonePct: (zoned / n) * 100,
      by: mk.map(m => ({ sym: m.sym, sells: trades.filter(x => x.sym === m.sym).length, holdPct: (m.last / m.h1[m.start].open - 1) * 100,
        profitEur: trades.reduce((a, x) => a + (x.sym === m.sym ? x.pnlEur : 0), 0) + m.held.reduce((a, x) => a + (part * fee / x.entry) * m.last * fee - part, 0) })),
    } : null;
    return { trades, equity, held: mk.flatMap(m => m.held), stats };
  }

  return { MIN, NEXT, SURE, FALL, need, falling, rule, STEP, MAX, WARM, DAILY, BOX, MODELS, modelAt, at, deep, evolved, chance, effect, zone, each, levels, box, live, now, verdict, stuck, backtest, account };
});
