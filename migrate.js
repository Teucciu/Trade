/*
 * Préférences d'avant la v23 → v23 (une seule strategy, un seul réglage : le capital). Rien n'est perdu :
 * journal, taux €, paliers détenus et positions déclarées sont repris ; app.js garde une copie de l'ancien contenu.
 */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Ladder = node ? require('./ladder.js') : root.Ladder, Theme = node ? require('./theme.js') : root.Theme;
  const SYMS = ['BTCUSDT', 'ETHUSDT'];
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);

  const okTrade = x => isObj(x) && SYMS.includes(x.sym) && x.entry > 0 && x.exit > 0 && x.amount > 0; // le reste ferait planter le Journal

  function v23(p) {
    p = isObj(p) ? p : {};
    const out = {
      v: 23, symbol: p.symbol, interval: p.interval, tab: p.tab, lang: p.lang,
      theme: Object.assign({}, Theme.DEFAULT, isObj(p.theme) ? p.theme : {}),
      eur: isObj(p.eur) && p.eur.rate > 0 ? p.eur : null,
      journal: !Array.isArray(p.journal) ? [] : p.journal.every(okTrade) ? p.journal : p.journal.filter(okTrade),
      held: {}, orders: {},
    };
    const old = isObj(p.ladder) ? p.ladder : {};
    if (p.v === 23) {
      out.capital = Ladder.normalize({ totalEur: p.capital }).totalEur;
      for (const s of SYMS) out.held[s] = isObj(p.held) && Array.isArray(p.held[s]) ? p.held[s].filter(x => isObj(x) && x.entry > 0) : [];
      if (isObj(p.orders)) for (const s of SYMS) if (isObj(p.orders[s])) out.orders[s] = p.orders[s]; // ordres posés (orders.js les vérifie)
      if (p.jrScope) out.jrScope = p.jrScope;
      if (p.allIn === true) out.allIn = true;
      if (p.forecast === true) out.forecast = true; // bouton Prédiction (forecast-view.js)
      if (p.grow === false) out.grow = false; // gains ajoutés au capital à chaque vente, sauf refus (home-view.js)
      if (isObj(p.rings)) for (const s of SYMS) if (Array.isArray(p.rings[s]) && p.rings[s].every(x => x > 0)) (out.rings = out.rings || {})[s] = p.rings[s]; // alertes de prix posées sur OKX (settings-view.js)
      if (p.patience > 0) out.patience = p.patience; // dernier « Compris » du rappel (patience-view.js)
      return out;
    }
    out.capital = Ladder.normalize(old.cfg).totalEur;
    const rate = out.eur ? out.eur.rate : null, c = Ladder.normalize({ totalEur: out.capital });
    for (const s of SYMS) {
      out.held[s] = (isObj(old.held) && Array.isArray(old.held[s]) ? old.held[s] : []).filter(x => x && x.entry > 0)
        .map(x => ({ id: x.id, entry: x.entry, qty: x.qty, amountUsdt: x.amountUsdt, time: x.time, old: true })); // achetés avant la limite de 7 jours : elle ne s'applique pas à eux
      const q = isObj(p.positions) ? p.positions[s] : null;
      if (q && q.entry > 0) out.held[s].push(Object.assign(Ladder.buyTranche(c, 'pos-' + s, q.entry, q.amount > 0 ? q.amount : Ladder.trancheEur(c) / (rate || 1), q.time || 0), { free: true }));
    }
    // nouvelle identité visuelle pour tout le monde ; les couleurs de bougies choisies sont gardées
    out.theme = Object.assign({}, out.theme, { theme: isObj(p.theme) && p.theme.theme === 'light' ? 'clair' : isObj(p.theme) && p.theme.theme === 'noir' ? 'noir' : 'abysse', accent: Theme.DEFAULT.accent });
    out.tab = 'market';
    return out;
  }

  const api = { v23 };
  if (node) module.exports = api;
  else root.Migrate = api;
})(typeof window !== 'undefined' ? window : globalThis);
