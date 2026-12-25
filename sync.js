/*
 * Fusion du Journal et des positions de deux appareils (calculs purs ; réseau et réglages : sync-view.js).
 * Règle d'or : un trade n'est jamais supprimé parce qu'il « manque » dans la note partagée (l'autre appareil a pu l'écraser).
 * Seule une suppression faite par la personne, notée dans `marks`, enlève quelque chose.
 * marks : { id: heure } ; positif = supprimé à cette heure, négatif = remis depuis. Le plus récent gagne.
 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Journal = node ? require('./journal.js') : root.Journal, Orders = node ? require('./orders.js') : root.Orders;
  const SYMS = ['BTCUSDT', 'ETHUSDT'], V = 1;
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const near = (a, b, tol) => Math.abs(a / b - 1) < tol;

  /** Copie avec des valeurs simples seulement, clés rangées : deux contenus identiques donnent le même texte. */
  function plain(x) {
    const o = {};
    for (const k of Object.keys(x).sort()) if (x[k] != null && ['string', 'number', 'boolean'].includes(typeof x[k])) o[k] = x[k];
    return o;
  }
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const okId = x => isObj(x) && typeof x.id === 'string' && x.id.length > 0 && x.id.length < 100;
  const okTrade = x => okId(x) && SYMS.includes(x.sym) && x.entry > 0 && x.exit > 0 && x.amount > 0 && x.sellTime > 0;
  const okStep = x => okId(x) && x.entry > 0 && x.amountUsdt > 0 && x.qty > 0;
  const tidy = (list, ok) => (Array.isArray(list) ? list : []).filter(ok).map(plain).sort(byId);

  /** Ce qui est partagé, tiré des réglages de l'app (ou d'une note lue : tout y est vérifié). */
  function snapshot(p) {
    p = isObj(p) ? p : {};
    const held = isObj(p.held) ? p.held : {}, s = { v: V, journal: tidy(p.journal, okTrade), held: {}, capital: p.capital > 0 ? p.capital : null, allIn: p.allIn === true, orders: {}, marks: {} };
    for (const k of SYMS) s.held[k] = tidy(held[k], okStep);
    if (isObj(p.orders)) for (const k of SYMS) { const o = Orders.tidy(p.orders[k]); if (o) s.orders[k] = o; }
    if (isObj(p.marks)) for (const k of Object.keys(p.marks).sort()) if (Number.isFinite(p.marks[k])) s.marks[k] = p.marks[k];
    return s;
  }
  /** Note lue sur GitHub → contenu vérifié. Une version plus récente de l'app a pu l'écrire : on n'y touche pas. */
  function parse(text) {
    const x = JSON.parse(text);
    if (!isObj(x) || x.v !== V || !Array.isArray(x.journal) || !isObj(x.held)) throw new Error('format');
    return snapshot(x);
  }
  const text = s => JSON.stringify(snapshot(s));
  const steps = s => SYMS.flatMap(k => s.held[k].map(x => x.id));
  const ids = s => s.journal.map(x => x.id).concat(steps(s));
  const mix = (a, b) => { const o = Object.assign({}, a); for (const k of Object.keys(b)) if (o[k] == null) o[k] = b[k]; return plain(o); }; // a gagne, b complète

  const sameTrade = (a, b) => a.sym === b.sym && Journal.dayKey(a.sellTime) === Journal.dayKey(b.sellTime) && near(a.entry, b.entry, 0.003) && near(a.exit, b.exit, 0.003) && near(a.amount, b.amount, 0.02);
  const sameStep = (a, b) => near(a.entry, b.entry, 0.003) && near(a.amountUsdt, b.amountUsdt, 0.02);

  /**
   * mine : cet appareil ; theirs : la note partagée (null si elle n'existe pas) ; base : { ids, capital, allIn } au dernier accord
   * (null à la première liaison) ; marks : suppressions connues ici ; now : heure en secondes.
   */
  function merge(mine, theirs, base, marks, now) {
    mine = snapshot(mine); theirs = theirs ? snapshot(theirs) : null;
    const M = Object.assign({}, marks), had = new Set(base ? base.ids : []), here = new Set(ids(mine));
    if (theirs) for (const [k, v] of Object.entries(theirs.marks)) if (M[k] == null || Math.abs(v) > Math.abs(M[k])) M[k] = v;
    // supprimés ici depuis le dernier accord (tout vide d'un coup = mémoire perdue, pas une suppression)
    if (here.size || had.size < 3) for (const k of had) if (!here.has(k) && !(M[k] > 0)) M[k] = now;
    if (base) for (const k of here) if (!had.has(k) && M[k] > 0) M[k] = -now; // remis ici depuis (import refait)
    const t = theirs || snapshot({}), there = new Set(ids(t)), gone = k => M[k] > 0;

    // même trade noté à la main sur chacun des deux appareils : un seul est gardé
    const news = (list, other) => list.filter(x => !gone(x.id) && !other.has(x.id) && !had.has(x.id));
    function join(a, b, same) {
      const map = new Map(b.map(x => [x.id, x])), twins = news(b, here);
      for (const x of a) {
        if (map.has(x.id)) { map.set(x.id, mix(map.get(x.id), x)); continue; }
        const i = !gone(x.id) && !had.has(x.id) ? twins.findIndex(y => same(y, x)) : -1;
        if (i < 0) map.set(x.id, x);
        else { const y = twins.splice(i, 1)[0]; map.set(y.id, mix(y, x)); M[x.id] = now; }
      }
      return [...map.values()].filter(x => !gone(x.id)).sort(byId);
    }
    const out = { v: V, journal: join(mine.journal, t.journal, sameTrade), held: {}, capital: null, allIn: false, orders: {}, marks: {} };
    // position encore ouverte sur un appareil, déjà vendue dans le Journal de l'autre : elle est fermée
    const close = (held, list) => { for (const { trade, step } of Journal.closedBy(held, list)) if (trade.sellTime > step.time && !gone(step.id)) { M[step.id] = now; const j = out.journal.find(x => x.id === trade.id); if (j) for (const k of ['chance', 'calc', 'hit']) if (j[k] == null && step[k] != null) j[k] = step[k]; } };
    const only = (h, other) => Object.fromEntries(SYMS.map(k => [k, news(h[k], other)]));
    if (theirs) { const a = only(mine.held, there), b = only(t.held, here), ja = news(mine.journal, there), jb = news(t.journal, here); close(a, jb); close(b, ja); }
    for (const k of SYMS) out.held[k] = join(mine.held[k], t.held[k], sameStep);
    for (const k of ['capital', 'allIn']) out[k] = !theirs || theirs[k] == null || (base && mine[k] !== base[k]) ? mine[k] : theirs[k];
    for (const k of SYMS) { const o = Orders.newest(mine.orders[k], t.orders[k]); if (o) out.orders[k] = o; } // le dernier geste gagne, pose ou annulation
    out.marks = M;
    return snapshot(out);
  }
  const baseOf = s => ({ ids: ids(s), capital: s.capital, allIn: s.allIn });

  const api = { snapshot, parse, text, merge, baseOf };
  if (node) module.exports = api;
  else root.Sync = api;
})(typeof window !== 'undefined' ? window : globalThis);
