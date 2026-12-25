/*
 * Suivi en direct : jusqu'où le prix peut aller, et chance qu'un palier atteigne sa vente. Recalculé à chaque nouveau prix.
 *  - reach : chance de toucher un prix dans les T heures ; first : lequel de deux prix est touché en premier, sous 72 h.
 * Régressions logistiques apprises sur les bougies 5 min de BTC et d'ETH (2020-2026) ; coefficients écrits par
 * docs/recherche/scripts/direct/m3.py (race, fall) et prediction/u2.py (up, dn : comptent les heures à venir, plus ou moins
 * agitées selon l'heure de la semaine). Une chance annoncée de 75 % arrive 73 à 77 fois sur 100 (docs/memoire.md §21 et §58).
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./ladder.js'), require('./forecast-model.js'));
  else root.Direct = factory(root.Ladder, root.ForecastModel);
})(typeof window !== 'undefined' ? window : globalThis, function (Ladder, Week) {
  'use strict';

  const WARM = 721;               // bougies 1h : 720 terminées et l'heure en cours
  const LO = 0.15, HI = 10;       // distances apprises (%)
  const H_MAX = 168, H_RACE = 72; // heures
  const W = {
    up: [-0.895452, -1.79002, -0.216429, -0.000148722, -0.139404, 0.090225, 0.0434242, 0.0249035, 0.00964508, 0.274491, 0.104072, -0.355746, -0.441794, -0.266771, -0.247562, 0.308667, 0.147621, 0.11958, 0.378173, 0.357782, -0.00694979, 0.0203356, 0.00683428, 0.0760543, 0.0073997, -0.0523878, -0.38515, 0.294205, -0.0287836, 0.0394507, 0.0494415, 0.043257, -0.191478, 0.0509389, -0.00606989, -0.0638314, 0.155738, -0.00571202, 0.0325842, -0.0848986],
    dn: [-0.859836, -1.67626, -0.204946, -0.000137298, -0.127938, 0.0498353, 0.0330904, 0.0211269, 0.00203262, 0.305044, 0.058221, -0.113981, -0.438835, -0.214954, -0.158836, 0.246917, 0.170836, 0.0846369, 0.655189, 0.581407, -0.010887, -0.0478639, -0.00681329, -0.0429852, 0.00753304, 0.233047, -0.000583621, -0.0931488, 0.0172004, 0.0404631, 0.0526073, 0.063661, -0.0355995, 0.121078, -0.0992107, 0.142745, 0.0873097, 0.0092707, 0.0343198, -0.0342328],
    race: [-0.434315, -0.96551, -0.185509, 0.0232986, -0.00604789, 0, -0.878845, -0.168857, 0, -0.966672, 0.0375242, 0.00773143, -0.00808704, -0.00129368, 0.437686, -0.0281223, 0.214253, -0.596735, 0.211352, 0.0726905, -0.254623, 1.18544, 0.979797, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.324392, 0.0131039, -0.227545, -0.165873, -0.14446, 0, 0, 0],
    fall: [0.249144, -0.765231, 0.0878322, -0.000158384, -0.0334953, 0, -0.696543, 0.0799484, 0, -1.15574, -0.672288, 0.0432376, 0.0652805, -0.237019, 0.447723, -0.0385826, -0.703842, -0.394664, 0.165263, 0.123778, -0.362555, 1.58799, 0.93024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.212125, -0.00576142, -0.226135, -0.01132, -0.156088, 0, 0, 0],
  };
  const CROSS = [0, 1, 3, 4, 5, 14, 15, 16]; // variables d'état croisées avec la distance
  const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  // ce qui ne dépend que des bougies terminées : gardé tant que l'heure ne change pas
  const memo = new WeakMap();
  function base(h1) {
    const n = h1.length - 1, old = memo.get(h1);
    if (old && old.time === h1[n].time && old.n === n) return old;
    const pk = w => { let s = 0; for (let i = n - w; i < n; i++) s += Math.log(h1[i].high / h1[i].low) ** 2; return Math.sqrt(s / w / (4 * Math.log(2))) * 100; };
    const vol = w => { let s = 0; for (let i = n - w; i < n; i++) s += h1[i].volume || 0; return s / w; };
    const ext = w => { let hi = -Infinity, lo = Infinity; for (let i = n - w; i < n; i++) { hi = Math.max(hi, h1[i].high); lo = Math.min(lo, h1[i].low); } return [hi, lo]; };
    const s = Math.max(0.05, pk(24)), time = h1[n].time, hr = Math.floor(time / 3600) % 24, wd = (Math.floor(time / 86400) + 4) % 7;
    const b = {
      n, time, s, v: [3, 6, 72, 168, 720].map(w => Math.log(Math.max(0.02, pk(w)) / s)), vr: Math.log(Math.max(0.05, vol(24) / vol(720))), ext: [168, 720].map(ext),
      close: [1, 4, 24, 72, 168].map(w => [w, h1[n - w - 1].close]), clock: [Math.sin((hr * Math.PI) / 12), Math.cos((hr * Math.PI) / 12), wd === 0 || wd === 6 ? 1 : 0], hourVol: vol(24),
    };
    memo.set(h1, b);
    return b;
  }

  /** Semaine type : agitation de l'heure n° i après l'heure en cours (1 = ordinaire). ahead : total des T heures à venir, part f de l'heure en cours déjà passée. */
  const hourAt = (f, i) => Week.week[f.eth][(((f.hour + 72 + i) % 168) + 168) % 168];
  function ahead(f, T) { let s = 0; for (let i = 0, left = T; left > 1e-9; i++) { const q = Math.min(left, i ? 1 : 1 - f.gone); s += q * hourAt(f, i); left -= q; } return s; }
  const before = (f, w) => { let s = 0; for (let i = 1; i <= w; i++) s += hourAt(f, -i); return 0.5 * Math.log(s / w); };

  /** État du marché au prix en direct. h1 : la dernière bougie est l'heure en cours ; eth : 1 pour ETH, 0 pour BTC ; now : secondes (absent : début de l'heure). null s'il manque des bougies. */
  function state(h1, price, eth, now) {
    if (!h1 || h1.length < WARM || !(price > 0)) return null;
    const b = base(h1);
    const x = [Math.log(b.s), ...b.v, ...b.close.map(([w, c]) => clip((Math.log(price / c) * 100) / (b.s * Math.sqrt(w)), -5, 5)), b.vr, ...b.ext.map(([hi, lo]) => (hi > lo ? clip((price - lo) / (hi - lo), -0.5, 1.5) : 0.5)), ...b.clock, eth ? 1 : 0];
    if (!x.every(Number.isFinite)) return null;
    const f = { price, s: b.s, hourVol: b.hourVol, x, eth: eth ? 1 : 0, hour: Math.floor(b.time / 3600), gone: clip(((now || b.time) - b.time) / 3600, 0, 0.999) };
    f.past = [before(f, 3), before(f, 6)];
    return f;
  }

  function score(w, f, u, T, d) {
    const se = d ? 0 : 0.5 * Math.log(ahead(f, T) / T), k = f.s * Math.sqrt(T) * Math.exp(se), z = u / k, lz = Math.log(z), lt = Math.log(T / 24), a = [lz, z, z * z, lz * lz, lt, lt * lz, lt * z, lt * lt];
    if (d) { const y = d / k, ly = Math.log(y); a.push(ly, y, y * y, ly * ly, Math.log(d / u), lz * ly, z * y, d / (u + d)); }
    else a.push(se, se * lz, f.past[0], f.past[1], f.past[1] * lz);
    let s = w[0], i = 1;
    for (const q of a) s += w[i++] * q;
    for (const q of f.x) s += w[i++] * q;
    for (const j of CROSS) s += w[i++] * f.x[j] * lz;
    return s;
  }

  /** Chance (%) de toucher `level` dans les `hours` heures. Au plus près du prix : celle d'un écart de 0,15 %. */
  function reach(f, level, hours) {
    const d = (level / f.price - 1) * 100;
    return 100 / (1 + Math.exp(-score(d >= 0 ? W.up : W.dn, f, clip(Math.abs(d), LO, HI), clip(hours, 1, H_MAX))));
  }
  /**
   * Lequel des deux prix est touché en premier, sous 72 h → { up, down } en % (le reste : aucun des deux).
   * Agitation seulement, et symétrique : l'élan, la tendance ou l'heure donnaient une fausse certitude (à ±2 %, c'est pile ou face).
   */
  function first(f, up, down) {
    const gap = p => clip(Math.abs(p / f.price - 1) * 100, LO, HI), q = { s: f.s, x: f.x.map((v, i) => (i < 6 ? v : 0)) };
    const both = (u, d) => { const e = w => Math.exp(clip(score(w, q, u, H_RACE, d), -40, 40)), a = e(W.race), b = e(W.fall); return [a / (1 + a + b), b / (1 + a + b)]; };
    const [a, b] = both(gap(up), gap(down)), [c, d] = both(gap(down), gap(up));
    return { up: 50 * (a + d), down: 50 * (b + c) };
  }

  /** Prix le plus éloigné (side : 1 au-dessus, −1 en dessous) encore touché avec au moins `chance` % en `hours` h ; null si aucun. */
  function far(f, chance, hours, side) {
    let out = null;
    for (let d = LO; d <= HI + 1e-9; d += 0.05) { const p = f.price * (1 + (side * d) / 100); if (reach(f, p, hours) < chance) break; out = p; }
    return out;
  }

  /**
   * Suivi d'un palier détenu. → { done } si la vente est atteinte, sinon
   * { sell : chance (%) d'atteindre la vente en 7 jours, back : risque (%) de repasser d'abord par le prix d'achat, null si le prix est dessous }.
   */
  function track(f, c, tr) {
    const target = Ladder.sellPrice(c, tr.entry);
    if (f.price >= target) return { done: true };
    return { sell: reach(f, target, H_MAX), back: f.price > tr.entry * (1 + LO / 100) ? first(f, target, tr.entry).down : null };
  }

  /** Échanges récents : part des achats (%) et volume comparé à l'ordinaire. trades : [{ time (ms), size, buy }] ; null s'il y en a trop peu. */
  function flow(trades, f, now, minutes) {
    const k = trades.filter(x => x.time > now - minutes * 60e3);
    if (k.length < 20) return null;
    let buy = 0, all = 0;
    for (const x of k) { all += x.size; if (x.buy) buy += x.size; }
    const span = Math.max(1, (now - Math.min(...k.map(x => x.time))) / 60e3); // l'historique peut être plus court que demandé
    return { minutes: Math.min(minutes, Math.round(span)), buy: (buy / all) * 100, volume: f && f.hourVol > 0 ? all / ((f.hourVol * span) / 60) : null };
  }

  return { WARM, state, reach, first, far, track, flow };
});
