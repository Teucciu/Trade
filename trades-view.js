/*
 * « Vos trades » sur le graphique de l'accueil : ouvert en touchant un jour du Journal. Un bandeau au-dessus du graphique
 * liste les ventes de ce jour (toucher une ligne cadre ce trade), « Masquer » rend le graphique normal.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  let day = null, list = [], only = null; // jour (AAAA-MM-JJ), ses ventes, et la seule cadrée (id) si on en a touché une

  // trades payés en € : le taux de l'heure exacte, sinon les points tombent à côté des bougies (le taux bouge de 1 à 2 % par mois)
  const STEP = 900, rates = {}, slot = q => Math.floor(q / STEP) * STEP;
  const rateAt = (r, q) => (r.quote === 'EUR' ? rates[slot(q)] || r.fx || App.rate() || 1 : 1);
  const missing = rows => [...new Set(rows.filter(r => r.quote === 'EUR').flatMap(r => [slot(r.entryTime), slot(r.exitTime)]))].filter(s => !rates[s]);
  const loadRates = slots => Promise.all(slots.map(async s => {
    try { const k = (await Market.fetchHistory('USDC-EUR', '15m', s * 1000, null, 5, (s + STEP) * 1000)).candles.find(c => c.time === s); if (k) rates[s] = k.close; } catch (e) { /* taux du jour en attendant */ }
  }));

  /** Trade prêt à dessiner, en prix USDC. Ajouté à la main, l'heure n'est pas connue : il couvre alors toute la journée. */
  function item(r, n) {
    const cur = r.quote === 'EUR' ? '\u00a0€' : '';
    const timed = r.exitTime > r.entryTime, d = new Date(r.exitTime * 1000);
    const at = plus => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime() / 1000;
    return { id: r.id, sym: r.sym, n, timed, from: timed ? r.entryTime : at(0), to: timed ? r.exitTime : at(1), entry: r.entry / rateAt(r, r.entryTime), exit: r.exit / rateAt(r, r.exitTime), buy: App.price(r.entry) + cur, sell: App.price(r.exit) + cur, pnl: r.pnlEur, r };
  }
  const here = () => list.filter(x => x.sym === App.prefs.symbol);

  function render() {
    const box = $('trades');
    box.hidden = !day; box.textContent = '';
    if (!day) return;
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const [y, m, d] = day.split('-').map(Number), head = el('header'), hide = el('button', 'line', t('tr.hide'));
    hide.type = 'button'; hide.id = 'tr-hide';
    head.append(el('h2', '', t(list.length > 1 ? 'tr.many' : 'tr.one', { d: new Date(y, m - 1, d).toLocaleDateString(I18n.locale(), { day: 'numeric', month: 'long' }) })), hide);
    const rows = el('div', 'tr-list');
    box.append(head, rows);
    for (const x of list) {
      const b = el('button', 'tr-row'); b.type = 'button'; b.dataset.id = x.id;
      b.setAttribute('aria-pressed', String(x.sym === App.prefs.symbol && (!only || only === x.id)));
      b.append(el('b', '', `${list.length > 1 ? x.n + '. ' : ''}${App.coin(x.sym)} ${x.buy} → ${x.sell}`), el('b', x.pnl > 0 ? 'pos' : 'neg', App.eur(x.pnl)),
        el('span', '', x.timed ? `${App.date(x.from)} → ${App.date(x.to)}` : t('tr.noTime')));
      rows.append(b);
    }
  }
  /** Cadre un trade, ou tous ceux du jour sur la crypto affichée. */
  function draw() { render(); ChartView.trades(here(), only); }

  const items = rows => rows.map((r, i) => item(r, i + 1));
  async function show(key, rows) {
    if (!rows.length) return;
    day = key; only = null; list = items(rows);
    if (!here().length) App.setSymbol(list[0].sym);
    App.showTab('market');
    render();
    $('trades').scrollIntoView({ block: 'start' });
    const need = missing(rows), mine = list;
    if (need.length) { await loadRates(need); if (list !== mine) return; list = items(rows); } // masqué ou autre jour entre-temps
    draw();
  }
  function hide() {
    if (!day) return;
    day = null; list = []; only = null;
    render(); ChartView.trades(null);
  }

  window.TradesView = { show, hide };
  App.on('start', () => $('trades').addEventListener('click', e => {
    if (e.target.closest('#tr-hide')) return hide();
    const b = e.target.closest('.tr-row'), x = b && list.find(q => q.id === b.dataset.id);
    if (!x) return;
    only = x.id;
    App.setSymbol(x.sym);
    draw();
  }));
  App.on('symbol', () => { if (!day) return; if (!here().length) return hide(); if (only && !here().some(x => x.id === only)) only = null; draw(); });
  App.on('trades-off', hide);
  I18n.onChange(() => { if (day) { list = items(list.map(x => x.r)); draw(); } });
})();
