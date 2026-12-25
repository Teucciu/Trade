/*
 * Prévision des 6 prochaines heures (bouton Prédiction). Tout en écarts par rapport au prix du moment :
 *  - mid : le trait du milieu (le plus probable). Des petits arbres appris sur les bougies 5 min de BTC et d'ETH (2020-2026).
 *    Il part du bon côté 53 fois sur 100, 57 quand le signal est net : à peine mieux que pile ou face ;
 *  - in50, in80 : la moitié de la largeur où le prix finit 5 et 8 fois sur 10. C'est la partie fiable (docs/memoire.md §57) ;
 *  - up : chance (%) d'être plus haut qu'au départ.
 * Coefficients : forecast-model.js, écrit par docs/recherche/scripts/prediction/gen.py.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./forecast-model.js'));
  else root.Forecast = factory(root.ForecastModel);
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  const HOURS = 6, STEP = 300, BARS = 289, HIST = 721; // bougies 5 min et 1 h terminées qu'il faut au moins
  const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x)), dot = (w, x) => w.reduce((a, b, i) => a + b * x[i], 0);
  const closed = (list, sec, t) => (list || []).filter(k => k.time + sec <= t);

  /** Mesures du moment. m5, o5 : bougies 5 min de la crypto et de l'autre ; h1 : ses bougies 1 h ; now : secondes. null s'il en manque. */
  function features(d, eth, now) {
    const m = closed(d.m5, STEP, now), n = m.length;
    if (n < BARS) return null;
    const t = m[n - 1].time + STEP, o = closed(d.o5, STEP, t), h = closed(d.h1, 3600, t), on = o.length, hn = h.length;
    if (on < BARS || hn < HIST || o[on - 1].time !== m[n - 1].time) return null;
    const x = {}, p = m[n - 1].close, op = o[on - 1].close, LN = 4 * Math.log(2);
    const sum = (list, w, f) => { let s = 0; for (let i = list.length - w; i < list.length; i++) s += f(list[i], list[i - 1]); return s; };
    const range = k => Math.log(k.high / k.low) ** 2 / LN, jump = (k, b) => Math.log(k.close / b.close) ** 2, vol = k => k.volume || 0;
    const half = v => 0.5 * Math.log(v + 1e-9), sg = Math.sqrt((sum(m, 288, range) / 288) * 12);
    for (const w of [3, 6, 12, 36, 72, 144, 288]) { x['pk' + w] = half((sum(m, w, range) / w) * 12); x['rv' + w] = half((sum(m, w, jump) / w) * 12); }
    for (const w of [72, 168, 720]) x['ph' + w] = half(sum(h, w, range) / w);
    const move = (a, b, hours) => clip(Math.log(a / b) / (sg * Math.sqrt(hours)), -6, 6);
    for (const w of [1, 3, 6, 12, 36, 72, 144, 288]) { x['m' + w] = move(p, m[n - 1 - w].close, w / 12); x['o' + w] = move(op, o[on - 1 - w].close, w / 12); }
    for (const w of [72, 168, 720]) x['m' + w * 12] = move(p, h[hn - 1 - w].close, w);
    const place = (hi, lo) => (p - lo) / Math.max(hi - lo, 1e-9) - 0.5, top = l => Math.max(...l.map(k => k.high)), low = l => Math.min(...l.map(k => k.low));
    for (const w of [12, 72, 288]) x['q' + w] = place(top(m.slice(-w)), low(m.slice(-w)));
    for (const w of [168, 720]) { const l = h.slice(-w).concat(m[n - 1]); x['q' + w * 12] = clip(place(top(l), low(l)), -0.7, 0.7); }
    const day = sum(m, 288, vol) / 288 + 1e-9;
    for (const w of [1, 3, 12]) x['v' + w] = Math.log((sum(m, w, vol) / w + 1e-9) / day + 0.02);
    // la semaine type : chaque heure bouge plus ou moins que la moyenne (part f de l'heure en cours déjà passée)
    const week = M.week[eth ? 1 : 0], hour = Math.floor(t / 3600), f = (t % 3600) / 3600, at = i => week[(((hour + 72 + i) % 168) + 168) % 168];
    let cum = 0;
    for (let j = 1; j <= HOURS; j++) { cum += (1 - f) * at(j - 1) + f * at(j); x['se' + j] = 0.5 * Math.log(cum / j); }
    for (const w of [1, 3, 6, 24]) { let s = 0; for (let q = 0; q < w; q++) s += at(-1 - q); x['sp' + w] = 0.5 * Math.log((s / w) * (1 - f / w) + (f / w) * at(0)); }
    x.hs = Math.sin(((hour % 24) * Math.PI) / 12); x.hc = Math.cos(((hour % 24) * Math.PI) / 12);
    x.we = ((Math.floor(t / 86400) + 4) % 7) % 6 === 0 ? 1 : 0; x.eth = eth ? 1 : 0;
    return Object.values(x).every(Number.isFinite) ? { time: t, x } : null;
  }

  const tree = ([f, th, l, r, v], x) => { let i = 0; while (i >= 0) i = x[f[i]] <= th[i] ? l[i] : r[i]; return v[-i - 1]; };

  /** → { time, steps: [{ h, mid, in50, in80, up }] } pour 1 à 6 heures, ou null. */
  function make(d, eth, now) {
    const s = features(d, eth, now);
    if (!s) return null;
    const x = M.f.map(k => s.x[k]), last = M.f.length - 1, day = Math.exp(s.x.pk288);
    const steps = Array.from({ length: HOURS }, (_, i) => {
      const h = i + 1; x[last] = h;
      const z = M.trees.reduce((a, q) => a + tree(q, x), 0), w = M.vol[i], v = M.v.map(k => s.x[k === 'se' ? 'se' + h : k]);
      const wide = Math.exp(dot(v, w) + w[v.length]) * Math.sqrt(h), [a, b] = M.up[i];
      return { h, mid: z * day * Math.sqrt(h), in50: M.k[i][0] * wide, in80: M.k[i][1] * wide, up: 100 / (1 + Math.exp(-(a + b * z))) };
    });
    return { time: s.time, steps };
  }

  /** Prix prévus `hours` heures plus tard (0 à 6), en partant de `price` : { mid, lo50, hi50, lo80, hi80 }. */
  function at(r, price, hours) {
    const q = clip(hours, 0, HOURS), i = Math.min(HOURS - 1, Math.floor(q)), a = i ? r.steps[i - 1] : { mid: 0, in50: 0, in80: 0 }, b = r.steps[i], f = q - i;
    const mid = a.mid + (b.mid - a.mid) * f, wide = k => Math.sqrt(a[k] ** 2 + (b[k] ** 2 - a[k] ** 2) * f); // l'écart grandit comme la racine du temps
    const e = u => price * Math.exp(u);
    return { mid: e(mid), lo50: e(-wide('in50')), hi50: e(wide('in50')), lo80: e(-wide('in80')), hi80: e(wide('in80')) };
  }

  /**
   * L'app se relit : une prévision refaite toutes les 6 heures avec ce qu'on savait alors, comparée au prix 6 heures après.
   * → { n, ok } : combien de prévisions, et combien de fois le prix a fini dans la bande « 8 fois sur 10 ». Mêmes données que make, plus longues.
   */
  function check(d, eth, now, count) {
    const part = (list, sec, t, n) => { let i = Math.floor((t - list[0].time) / sec); while (i > 0 && list[i - 1] && list[i - 1].time + sec > t) i--; while (i < list.length && list[i].time + sec <= t) i++; return list.slice(Math.max(0, i - n), i); };
    const end = Math.floor(now / 3600) * 3600, w = HOURS * 3600, out = { n: 0, ok: 0 };
    if (!d.m5 || !d.m5.length || !d.o5 || !d.o5.length || !d.h1 || !d.h1.length) return out;
    for (let j = 1; j <= count; j++) {
      const t = end - j * w, m = part(d.m5, STEP, t, BARS + 2), last = part(d.m5, STEP, t + w, 1)[0];
      const r = m.length && last && last.time + STEP === t + w ? make({ m5: m, o5: part(d.o5, STEP, t, BARS + 2), h1: part(d.h1, 3600, t, HIST + 2) }, eth, t) : null;
      if (!r || r.time !== t) continue;
      const e = at(r, m[m.length - 1].close, HOURS);
      out.n++; if (last.close >= e.lo80 && last.close <= e.hi80) out.ok++;
    }
    return out;
  }

  return { HOURS, STEP, BARS, HIST, features, make, at, check };
});
