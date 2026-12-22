/*
 * Suivi en direct : jusqu'où le prix peut aller, et chance qu'un palier atteigne sa vente. Recalculé à chaque nouveau prix.
 *  - reach : chance de toucher un prix dans les T heures ; first : lequel de deux prix est touché en premier, sous 72 h.
 * Régressions logistiques apprises sur les bougies 5 min de BTC et d'ETH (2020-2026) ; coefficients écrits par
 * docs/recherche/scripts/direct/m3.py. Une chance annoncée de 75 % arrive 73 à 77 fois sur 100 (docs/memoire.md §21).
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./ladder.js'));
  else root.Direct = factory(root.Ladder);
})(typeof window !== 'undefined' ? window : globalThis, function (Ladder) {
  'use strict';

  const WARM = 721;               // bougies 1h : 720 terminées et l'heure en cours
  const LO = 0.15, HI = 10;       // distances apprises (%)
  const H_MAX = 168, H_RACE = 72; // heures
  const W = {
    up: [-0.700694, -1.55492, -0.371972, 0.000864952, -0.0774588, 0.0563998, 0.0178949, 0.0868829, 0.00890135, -0.282189, 0.236678, 0.0915245, -0.0873654, 0.628099, 0.27047, -0.0123865, 0.0405534, 0.0236726, 0.0904468, 0.00768337, -0.105823, -0.490371, 0.311665, 0.0162448, -0.106373, 0.00969317, 0.064836, -0.204401, -0.0168824, -0.004774, -0.0112616, 0.0990575, 0.0155427, -0.0369855, -0.112348],
    dn: [-0.698071, -1.46558, -0.352455, 0.00263516, -0.0752919, 0.0299671, 0.0264342, 0.0487366, 0.0145456, -0.139481, 0.213624, 0.166071, -0.129607, 0.83751, 0.586877, -0.00245366, -0.0490229, -0.008899, -0.0391636, 0.0119796, 0.176034, 0.0213042, -0.117894, 0.0209801, -0.0719277, -0.0703382, 0.0928064, -0.0334706, 0.112745, -0.15458, 0.224985, 0.0939303, -0.00242219, -0.00403772, -0.0505509],
    race: [-1625890, -0.964908, -0.185596, 0.0232782, -0.00587925, 46465.7, -0.878297, -0.168936, 1304810, -0.966501, 0.0374614, 0.00761702, -0.00792752, -0.00155447, 0.43795, -0.0282032, 0.216639, -0.597238, 0.213817, 0.0755625, -0.249357, 1.18407, 0.978368, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.32297, 0.0146139, -0.230825, -0.164183, -0.141326, 0, 0, 0],
    fall: [-1615110, -0.764828, 0.0879054, -0.00027319, -0.0334857, 46157.6, -0.696176, 0.0800149, 1296160, -1.15479, -0.673341, 0.0433404, 0.0658134, -0.236687, 0.447955, -0.0385464, -0.702522, -0.395854, 0.166352, 0.127556, -0.36065, 1.58581, 0.930576, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.21091, -0.00478323, -0.231471, -0.00975038, -0.151689, 0, 0, 0],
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

  /** État du marché au prix en direct. h1 : la dernière bougie est l'heure en cours ; eth : 1 pour ETH, 0 pour BTC. null s'il manque des bougies. */
  function state(h1, price, eth) {
    if (!h1 || h1.length < WARM || !(price > 0)) return null;
    const b = base(h1);
    const x = [Math.log(b.s), ...b.v, ...b.close.map(([w, c]) => clip((Math.log(price / c) * 100) / (b.s * Math.sqrt(w)), -5, 5)), b.vr, ...b.ext.map(([hi, lo]) => (hi > lo ? clip((price - lo) / (hi - lo), -0.5, 1.5) : 0.5)), ...b.clock, eth ? 1 : 0];
    return x.every(Number.isFinite) ? { price, s: b.s, hourVol: b.hourVol, x } : null;
  }

  function score(w, f, u, T, d) {
    const k = f.s * Math.sqrt(T), z = u / k, lz = Math.log(z), lt = Math.log(T / 24), a = [lz, z, z * z, lz * lz, lt, lt * lz, lt * z, lt * lt];
    if (d) { const y = d / k, ly = Math.log(y); a.push(ly, y, y * y, ly * ly, Math.log(d / u), lz * ly, z * y, d / (u + d)); }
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
   * Suivi d'un palier détenu. → { done } si la vente est atteinte, { late } si les 7 jours sont passés, sinon
   * { sell : chance (%) d'atteindre la vente avant l'échéance (ou en 7 jours sans échéance), until, back : risque (%) de repasser d'abord par le prix d'achat, null si le prix est dessous }.
   */
  function track(f, c, tr, now) {
    const target = Ladder.sellPrice(c, tr.entry), until = Ladder.deadline(c, tr);
    if (f.price >= target) return { done: true };
    if (until && until <= now) return { late: true };
    return { sell: reach(f, target, until ? (until - now) / 3600 : H_MAX), until, back: f.price > tr.entry * (1 + LO / 100) ? first(f, target, tr.entry).down : null };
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
