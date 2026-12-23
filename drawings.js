/*
 * Dessins sur le graphique : calculs sans affichage. Un dessin = { id, kind, color, pts: [{ t (s), p (prix) }], text? }.
 * Les points sont en heure et en prix : le dessin reste à sa place quand on change la durée des bougies.
 */
(function (root) {
  'use strict';
  const KINDS = { line: 2, arrow: 2, hline: 1, fibo: 2, rect: 2, pencil: 0, text: 1 }; // nombre de points (0 : trait libre)
  const COLORS = ['ink', 'mine', 'up', 'down', 'accent'];
  const FIBO = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const MAX = 100, MAX_PTS = 400, MAX_TEXT = 60;

  /** Niveaux d'un retracement tracé de a (début du mouvement) à b (fin) : 0 à la fin, 1 au début. */
  const fibo = (a, b) => FIBO.map(r => ({ r, p: b.p + (a.p - b.p) * r }));

  /** Heure → rang de la bougie (à virgule), y compris avant la première et après la dernière. rows : bougies triées, sec : durée. */
  function toIndex(rows, sec, t) {
    const n = rows.length;
    if (!n) return null;
    if (t <= rows[0].time) return (t - rows[0].time) / sec;
    if (t >= rows[n - 1].time) return n - 1 + (t - rows[n - 1].time) / sec;
    let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (rows[m].time <= t) a = m; else b = m; }
    return a + (t - rows[a].time) / (rows[b].time - rows[a].time);
  }
  function toTime(rows, sec, i) {
    const n = rows.length;
    if (!n) return null;
    if (i <= 0) return rows[0].time + i * sec;
    if (i >= n - 1) return rows[n - 1].time + (i - n + 1) * sec;
    const a = Math.floor(i);
    return rows[a].time + (i - a) * (rows[a + 1].time - rows[a].time);
  }

  /** Aimant : le haut ou le bas de la bougie touchée, s'il est à moins de px pixels. y : prix → pixel. */
  function snap(rows, i, py, y, px) {
    const k = rows[Math.round(i)];
    if (!k) return null;
    let best = null, d = px;
    for (const p of [k.high, k.low]) { const q = Math.abs(y(p) - py); if (q <= d) { d = q; best = { t: k.time, p }; } }
    return best;
  }

  function segment(x, y, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l)) : 0;
    return Math.hypot(x - a.x - k * dx, y - a.y - k * dy);
  }
  /** Fibo : les lignes vont d'un point à l'autre, 90 px au moins pour que les prix restent lisibles. */
  const span = q => { const x0 = Math.min(q[0].x, q[1].x); return [x0, Math.max(q[0].x, q[1].x, x0 + 90)]; };
  /** Distance (px) du doigt au dessin. q : ses points en pixels, w : largeur du graphique, box : cadre du texte. */
  function distance(d, q, x, y, w, box) {
    if (d.kind === 'hline') return Math.abs(y - q[0].y);
    if (d.kind === 'text') return box ? Math.hypot(Math.max(box.x - x, 0, x - box.x - box.w), Math.max(box.y - y, 0, y - box.y - box.h)) : Infinity;
    if (d.kind === 'rect') {
      const [a, c] = q, b = { x: c.x, y: a.y }, e = { x: a.x, y: c.y };
      return Math.min(segment(x, y, a, b), segment(x, y, b, c), segment(x, y, c, e), segment(x, y, e, a));
    }
    if (d.kind === 'fibo') {
      const [x0, x1] = span(q), m = segment(x, y, q[0], q[1]);
      return Math.min(m, ...FIBO.map(r => { const v = q[1].y + (q[0].y - q[1].y) * r; return segment(x, y, { x: x0, y: v }, { x: x1, y: v }); }));
    }
    let m = Infinity;
    for (let i = 1; i < q.length; i++) m = Math.min(m, segment(x, y, q[i - 1], q[i]));
    return m;
  }

  /** Dessins lus dans l'appareil : tout ce qui est abîmé est ignoré. */
  function clean(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(d => d && typeof d === 'object' && typeof d.kind === 'string' && Object.prototype.hasOwnProperty.call(KINDS, d.kind) && Array.isArray(d.pts) && (KINDS[d.kind] ? d.pts.length === KINDS[d.kind] : d.pts.length > 1)
      && d.pts.every(q => q && Number.isFinite(q.t) && q.p > 0 && Number.isFinite(q.p)) && (d.kind !== 'text' || (typeof d.text === 'string' && d.text.trim())))
      .slice(-MAX).map((d, i) => Object.assign({ id: String(d.id || i), kind: d.kind, color: COLORS.includes(d.color) ? d.color : 'ink', pts: d.pts.slice(0, MAX_PTS).map(q => ({ t: q.t, p: q.p })) }, d.kind === 'text' ? { text: d.text.trim().slice(0, MAX_TEXT) } : {}));
  }

  const api = { KINDS, COLORS, FIBO, MAX, MAX_PTS, MAX_TEXT, fibo, toIndex, toTime, snap, span, distance, clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Drawings = api;
})(typeof window !== 'undefined' ? window : globalThis);
