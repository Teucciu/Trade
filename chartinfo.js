/*
 * Double touche sur le graphique : quel élément est sous le doigt (zone, ligne) ? Logique pure
 * (navigateur : `ChartInfo` ; Node : module.exports). Les textes sont faits dans chart-view.js.
 */
(function (root) {
  'use strict';

  const TOL = 12; // px : marge autour d'une ligne ou d'une zone (taille d'un doigt)
  const LINE = 6;

  /**
   * cands : [{ id, y1, y2, x0, x1 }] en pixels (y1 = y2 pour une ligne ; x0 / x1 = début / fin horizontale de la zone,
   * 0 / sans fin par défaut).
   * → éléments touchés, le plus proche d'abord (0 = le doigt est dedans) ; à distance égale, la zone la plus fine.
   * Une ligne à moins de LINE px compte comme touchée en plein : elle passe devant la zone qui l'entoure.
   */
  function pick(cands, x, y, tol) {
    tol = tol == null ? TOL : tol;
    const hits = [];
    for (const c of cands) {
      if (c.y1 == null || c.y2 == null || !Number.isFinite(c.y1) || !Number.isFinite(c.y2)) continue;
      if (x < (c.x0 || 0) - tol || (c.x1 != null && x > c.x1 + tol)) continue;
      const lo = Math.min(c.y1, c.y2), hi = Math.max(c.y1, c.y2);
      const d = y < lo ? lo - y : y > hi ? y - hi : 0;
      if (d <= tol) hits.push(Object.assign({}, c, { d, h: hi - lo, k: hi - lo < 1 ? Math.max(0, d - LINE) : d }));
    }
    return hits.sort((a, b) => a.k - b.k || a.h - b.h || a.d - b.d);
  }

  /** Détecteur de double touche : renvoie une fonction (temps ms, x, y) → true au 2e appui proche et rapide. */
  function doubleTap(maxMs, maxPx) {
    maxMs = maxMs || 350; maxPx = maxPx || 30;
    let last = null;
    return (tm, x, y) => {
      const ok = !!last && tm - last.tm <= maxMs && Math.hypot(x - last.x, y - last.y) <= maxPx;
      last = ok ? null : { tm, x, y };
      return ok;
    };
  }

  const api = { TOL, pick, doubleTap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChartInfo = api;
})(typeof window !== 'undefined' ? window : globalThis);
