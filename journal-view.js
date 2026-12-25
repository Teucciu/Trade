/*
 * Onglet Journal : calendrier du P&L par jour.
 *  - L'app : la strategy rejouée en continu sur les prix OKX, avec votre capital ;
 *  - Vous : vos trades enregistrés avec « Vendu » (ou ajoutés ici).
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const SYMS = App.SYMBOLS;
  if (!['all', 'BTCUSDT', 'ETHUSDT'].includes(prefs.jrScope)) prefs.jrScope = 'all';

  const now = new Date();
  let year = now.getFullYear(), month = now.getMonth();
  let selected = null;       // jour ouvert (AAAA-MM-JJ)
  let every = false;         // « Mes trades » : ceux du mois affiché, ou tous
  const eurStr = App.eur;
  const cls = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
  const scopeSyms = () => (prefs.jrScope === 'all' ? SYMS : [prefs.jrScope]);
  const part = () => Ladder.buyEur(App.cfg());

  // l'app : la strategy rejouée en continu depuis juillet 2026 (feed.js), même calcul que l'accueil
  function refresh() { render(); for (const s of scopeSyms()) { Feed.sim(s); score(s); } }

  // ---------- chance annoncée à chaque achat ----------
  const scoring = {};
  /** Vos achats d'une crypto, vendus ou encore détenus. */
  const buys = sym => prefs.journal.filter(x => x.sym === sym).concat(App.held(sym));
  /** Complète la chance des achats qui n'en ont pas (importés, ou d'avant), avec les prix OKX de l'heure d'achat, puis note le résultat. */
  async function score(sym) {
    const need = buys(sym).filter(x => Journal.timed(x) && Journal.buyTime(x) >= Feed.SIM_FROM && (x.chance == null || x.hit == null));
    if (!need.length || scoring[sym]) return;
    scoring[sym] = true;
    try {
      const p = await Feed.past(sym, need.filter(x => x.chance == null).map(Journal.buyTime));
      for (const x of need) {
        const time = Journal.buyTime(x), f = p.at(time);
        if (x.quote === 'EUR' && !x.fx) { // acheté en € : cours en € de la même heure
          const h = Math.floor(time / 3600) * 3600, usdt = p.h.find(k => k.time === h);
          const eur = usdt && (await Market.fetchHistory(App.coin(sym) + '-EUR', '1h', h * 1000, null, 10, (h + 3600) * 1000)).candles.find(k => k.time === h);
          if (!eur) continue;
          x.fx = eur.open / usdt.open;
        }
        if (x.chance == null && f) { x.chance = +Rebound.chance(f, x.entry / (x.fx || 1)).toFixed(1); x.calc = true; }
        const hit = Journal.outcome(x, p.h, App.cfg().gainPct);
        if (hit != null) x.hit = hit;
      }
      App.save();
    } catch (e) { /* OKX indisponible : réessayé à la prochaine ouverture du Journal */ }
    scoring[sym] = false;
    render();
  }
  const chanceText = x => x.chance == null ? '' : t(x.hit > 0 ? 'jr.chHit' : x.hit === 0 ? 'jr.chMiss' : 'jr.chWait', { c: Math.round(x.chance), h: x.hit });
  function withChance(li, x) {
    const s = chanceText(x);
    if (s) { const e = document.createElement('span'); e.className = 'c'; e.textContent = s; li.appendChild(e); }
    return li;
  }

  function renderCompare() {
    const r = Journal.compare(scopeSyms().flatMap(buys), Date.now() / 1000), box = $('jr-cmp'), pc = x => Math.round(x) + App.per();
    box.hidden = !r.n && !r.waiting;
    const body = $('jr-cmp-body'); body.textContent = '';
    for (const b of r.bands.length > 1 ? r.bands.concat(Object.assign({ all: true }, r)) : r.bands) {
      const tr = document.createElement('tr'); if (b.all) tr.className = 'me';
      for (const [tag, x] of [['th', t(b.all ? 'jr.cAll' : b.min === 80 ? 'jr.c80' : b.min === 70 ? 'jr.c70' : 'jr.c0')], ['td', b.n], ['td', pc(b.said)], ['td', pc(b.got)]]) { const e = document.createElement(tag); e.textContent = x; tr.appendChild(e); }
      body.appendChild(tr);
    }
    $('jr-cmp-table').hidden = !r.n;
    $('jr-cmp-note').textContent = [r.n && r.n < 30 ? t('jr.cFew') : '', r.waiting ? t(r.waiting === 1 ? 'jr.cWait1' : 'jr.cWait', { n: r.waiting }) : '', r.calc ? t('jr.cCalc') : ''].filter(Boolean).join(' ');
  }

  // ---------- rendu ----------
  function rows() {
    const syms = scopeSyms(), app = [], status = [], opens = [];
    for (const sym of syms) {
      const x = Feed.simState(sym);
      status.push(x.res ? 'ok' : x.error ? 'error' : 'loading');
      if (!x.res) continue;
      app.push(...Journal.fromBacktest(x.res.trades, part(), sym));
      for (const h of x.res.held) opens.push(Object.assign({ sym }, h));
    }
    return { all: app.concat(Journal.fromMine(prefs.journal.filter(x => syms.includes(x.sym)))), status, opens };
  }

  function render() {
    if ($('view-journal').hidden) return;
    App.setSeg($('jr-scope'), prefs.jrScope);
    const d0 = new Date(year, month, 1);
    $('jr-title').textContent = d0.toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' });
    const thisMonth = year === now.getFullYear() && month === now.getMonth();
    $('jr-next').disabled = thisMonth;
    $('jr-prev').disabled = new Date(year, month, 1).getTime() / 1000 <= first();
    $('jr-sub').textContent = t('jr.sub', { a: eurStr(App.cfg().totalEur, false) });

    const { all, status, opens } = rows();
    const days = Journal.daily(all);
    const tot = Journal.monthTotals(days, year, month);
    const loading = status.includes('loading'), error = status.includes('error');
    // totaux
    const tiles = $('jr-totals');
    tiles.textContent = '';
    for (const [label, v, n, w, dd, src] of [[t('jr.me'), tot.me, tot.meN, tot.meWins, tot.meDays, 'me'], [t('jr.app'), tot.app, tot.appN, tot.appWins, tot.appDays, 'app']]) {
      const div = document.createElement('div');
      div.className = 'stat jr-' + src;
      div.innerHTML = '<span class="lab"></span><b></b><span class="rate"></span><span class="det"></span>';
      div.querySelector('.rate').textContent = n ? t('jr.rate', { p: App.pct((v / App.cfg().totalEur) * 100) }) : '';
      div.querySelector('.lab').textContent = label;
      const b = div.querySelector('b');
      b.textContent = src === 'app' && loading && !n ? '…' : eurStr(v);
      b.className = cls(v);
      div.querySelector('.det').textContent = n ? t(n === 1 ? 'jr.detail1' : 'jr.detail', { n, w: Math.round((w / n) * 100), days: t(dd === 1 ? 'jr.day1' : 'jr.days', { d: dd }) }) : src === 'me' ? t('jr.noTrade') : loading ? '' : t('jr.noTradeApp');
      tiles.appendChild(div);
    }
    const st = $('jr-status');
    st.textContent = loading ? t('jr.loading') : error ? t('jr.error') : '';
    st.hidden = !st.textContent;

    // calendrier
    const cal = $('jr-cal');
    cal.textContent = '';
    const head = document.createElement('div');
    head.className = 'jr-row jr-head';
    for (const w of t('jr.weekdays').split(',')) { const c = document.createElement('span'); c.textContent = w; head.appendChild(c); }
    cal.appendChild(head);
    const todayKey = Journal.dayKey(Date.now() / 1000);
    for (const week of Journal.monthGrid(year, month)) {
      const row = document.createElement('div');
      row.className = 'jr-row';
      for (const c of week) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'jr-day' + (c.inMonth ? '' : ' out') + (c.key === todayKey ? ' today' : '') + (c.key === selected ? ' picked' : '');
        b.dataset.key = c.key;
        const d = days[c.key];
        b.innerHTML = '<span class="n"></span><span class="m"></span><span class="a"></span>';
        b.querySelector('.n').textContent = c.day;
        if (c.inMonth && d) {
          if (d.appN) { const a = b.querySelector('.a'); a.textContent = eurStr(d.app).replace(/\s€/, ''); a.classList.add(cls(d.app) || 'zero'); }
          if (d.meN) { const m = b.querySelector('.m'); m.textContent = eurStr(d.me).replace(/\s€/, ''); m.classList.add(cls(d.me) || 'zero'); }
          const net = (d.appN ? d.app : 0) + (d.meN ? d.me : 0);
          if (net) b.classList.add(net > 0 ? 'up' : 'down');
        }
        if (!c.inMonth) b.disabled = true;
        row.appendChild(b);
      }
      cal.appendChild(row);
    }
    renderDay(days);
    renderApp(opens, all);
    renderMine();
    renderCompare();
  }

  /** Premier mois consultable : début de la strategy rejouée, ou votre plus ancien trade. */
  function first() { return Math.min(Feed.SIM_FROM, ...prefs.journal.map(x => x.sellTime || Infinity)); }

  function li4(a, b, c, d, src) {
    const li = document.createElement('li');
    li.className = 'src-' + src;
    li.innerHTML = '<span class="px"></span><span class="r"></span><span class="d"></span><span class="d"></span>';
    [a, b, c, d].forEach((x, i) => { li.children[i].textContent = x; });
    return li;
  }

  // l'app ce mois-ci : paliers encore détenus d'abord, puis les ventes (les plus récentes en haut)
  function renderApp(opens, all) {
    const ol = $('jr-app-list'), thisMonth = year === now.getFullYear() && month === now.getMonth();
    ol.textContent = '';
    if (thisMonth) for (const o of opens) ol.appendChild(li4(`${App.coin(o.sym)} ${App.price(o.entry)}`, t('jr.appOpen'), t('jr.appSince', { d: App.date(o.time) }), t('st.sell', { p: App.price(o.sell) }), 'app'));
    const m = all.filter(r => { const d = new Date(r.exitTime * 1000); return r.source === 'app' && d.getFullYear() === year && d.getMonth() === month; }).sort((a, b) => b.exitTime - a.exitTime);
    for (const r of m) ol.appendChild(tradeLi(r));
    if (!ol.children.length) { const li = document.createElement('li'); li.className = 'more'; li.textContent = scopeSyms().every(x => Feed.simState(x).res) ? t('jr.appNone') : t('jr.loading'); ol.appendChild(li); }
  }

  function tradeLi(r, who) {
    const cur = r.quote === 'EUR' ? '\u00a0€' : '';
    const li = li4(`${App.coin(r.sym)} ${App.price(r.entry)} → ${App.price(r.exit)}${cur}`, `${eurStr(r.pnlEur)}  ${App.pct(r.pnlPct)}`, `${App.date(r.entryTime)} → ${App.date(r.exitTime)}`, who ? t(r.source === 'app' ? 'jr.app' : 'jr.me') : '', r.source);
    li.children[1].classList.add(cls(r.pnlEur) || 'x');
    return withChance(li, r);
  }

  function renderDay(days) {
    const box = $('jr-day'), ol = $('jr-day-list');
    const d = selected && days[selected];
    box.hidden = !selected;
    if (!selected) return;
    const [y, m, dd] = selected.split('-').map(Number);
    $('jr-day-title').textContent = new Date(y, m - 1, dd).toLocaleDateString(I18n.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
    ol.textContent = '';
    if (!d) { const li = document.createElement('li'); li.className = 'more'; li.textContent = t('jr.dayEmpty'); ol.appendChild(li); return; }
    for (const r of d.trades) ol.appendChild(tradeLi(r, true));
  }

  function renderMine() {
    const ol = $('jr-mine');
    ol.textContent = '';
    const mine = Journal.fromMine(prefs.journal.slice().sort((a, b) => b.sellTime - a.sellTime));
    const open = scopeSyms().flatMap(sym => App.held(sym).map(x => ({ sym, x })));
    for (const { sym, x } of open) ol.appendChild(withChance(li4(`${App.coin(sym)} ${App.price(x.entry)}`, t('jr.appOpen'), x.time ? t('jr.appSince', { d: App.date(x.time) }) : '', t('st.sell', { p: App.price(Ladder.sellPrice(App.cfg(), x.entry)) }), 'me'), x));
    const inMonth = r => { const d = new Date(r.exitTime * 1000); return d.getFullYear() === year && d.getMonth() === month; }, list = every ? mine : mine.filter(inMonth), more = $('jr-mine-all');
    more.hidden = !every && list.length === mine.length; more.textContent = t(every ? 'jr.mineMonth' : 'jr.mineAll', { n: mine.length });
    if (!list.length && !open.length) { const li = document.createElement('li'); li.className = 'more'; li.textContent = t(mine.length ? 'jr.noTrade' : 'jr.mineEmpty'); ol.appendChild(li); return; }
    for (const r of list) {
      const li = tradeLi(r);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'jr-del'; del.dataset.id = r.id; del.textContent = '×';
      del.setAttribute('aria-label', t('jr.delete'));
      li.appendChild(del);
      ol.appendChild(li);
    }
  }

  // ---------- ajout manuel ----------
  const readNumber = App.readNumber;
  function openAdd() {
    const f = $('jr-form');
    f.hidden = false;
    f.elements.sym.value = prefs.symbol;
    f.elements.entry.value = ''; f.elements.exit.value = '';
    f.elements.amount.value = '';
    const d = new Date();
    f.elements.date.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    $('jr-form-error').hidden = true;
    f.elements.entry.focus();
  }
  function submitAdd(e) {
    e.preventDefault();
    const f = $('jr-form'), err = $('jr-form-error');
    const entry = readNumber(f.elements.entry.value), exit = readNumber(f.elements.exit.value), amount = readNumber(f.elements.amount.value);
    const [y, m, d] = String(f.elements.date.value).split('-').map(Number);
    if (!(entry > 0) || !(exit > 0) || !(amount > 0) || !y) { err.textContent = t('jr.invalid'); err.hidden = false; return; }
    const sell = new Date(y, m - 1, d, 12).getTime() / 1000;
    addTrade({ sym: f.elements.sym.value, entry, exit, amount, buyTime: sell, sellTime: sell });
    f.hidden = true;
    year = y; month = m - 1; selected = Journal.dayKey(sell);
    refresh();
  }
  function addTrade(x) {
    prefs.journal.push(Object.assign({ id: App.uid(), feePct: Ladder.DEFAULTS.feePct, eurRate: prefs.eur && prefs.eur.rate > 0 ? prefs.eur.rate : null }, x));
    App.save();
  }
  window.JournalView = { addTrade };

  // ---------- import (copier-coller) ----------
  function openImport() {
    const f = $('jr-imp-form');
    f.hidden = false; $('jr-form').hidden = true; $('jr-imp-error').hidden = true; $('jr-imp-done').hidden = true;
    f.elements.text.focus();
  }
  function submitImport(e) {
    e.preventDefault();
    const f = $('jr-imp-form'), err = $('jr-imp-error');
    const r = Journal.parseImport(f.elements.text.value);
    if (r.errors.length) { err.textContent = t('jr.impBad', { lines: r.errors.map(x => x.line).join(', ') }); err.hidden = false; return; }
    if (!r.trades.length && !r.open.length) { err.textContent = t('jr.impEmpty'); err.hidden = false; return; }
    const closed = Journal.closedBy(prefs.held, r.trades); // l'achat suivi à l'accueil est vendu : il en sort, avec sa chance notée à l'achat
    for (const { trade, step } of closed) for (const k of ['chance', 'calc', 'hit']) if (step[k] != null) trade[k] = step[k];
    const m = Journal.mergeImport(prefs.journal, r.trades);
    const pnl = Journal.fromMine(m.list.filter(x => !prefs.journal.includes(x))).reduce((s, x) => s + x.pnlEur, 0);
    const rate = App.rate() || 1, usdt = p => p.entry / (p.quote === 'EUR' ? rate : 1), gone = new Set(closed.map(x => x.step.id)); // prix en USDT ; une position en € est convertie au taux actuel
    const has = p => App.held(p.sym).some(x => !gone.has(x.id) && Math.abs(x.entry / usdt(p) - 1) < 0.002);
    const openNew = r.open.filter(p => !has(p));
    const parts = [t('jr.impSum', { n: m.added, pnl: eurStr(pnl) })];
    if (m.skipped) parts.push(t('jr.impSkip', { n: m.skipped }));
    for (const { step, trade } of closed) parts.push(t('jr.impSold', { sym: App.coin(trade.sym), price: App.price(step.entry) }));
    for (const p of openNew) parts.push(t('jr.impOpen', { sym: App.coin(p.sym), price: App.price(p.entry) }));
    for (const p of r.open.filter(has)) parts.push(t('jr.impOpenKept', { sym: App.coin(p.sym) }));
    if (!window.confirm(parts.join('\n') + '\n\n' + t('jr.impConfirm'))) return;
    prefs.journal = m.list;
    for (const { step, trade } of closed) prefs.held[trade.sym] = App.held(trade.sym).filter(x => x.id !== step.id);
    App.save();
    // position encore ouverte : suivie à l'accueil comme un achat fait dans l'app
    for (const p of openNew) {
      const c = App.cfg(), x = Ladder.buyTranche(c, App.uid(), usdt(p), p.amount / (p.quote === 'EUR' ? rate : 1), p.time);
      x.parts = Ladder.partsOf(c, x.amountUsdt * rate);
      if (Ladder.used(App.held(p.sym)) >= c.parts) x.free = true;
      App.held(p.sym).push(x);
    }
    App.save();
    if (closed.length || openNew.length) HomeView.render();
    f.hidden = true; f.elements.text.value = '';
    const done = $('jr-imp-done');
    done.textContent = parts.join(' · '); done.hidden = false;
    const last = m.list.filter(x => x.sellTime).sort((a, b) => b.sellTime - a.sellTime)[0];
    if (last && m.added) { const d = new Date(last.sellTime * 1000); year = d.getFullYear(); month = d.getMonth(); selected = null; }
    refresh();
  }

  App.on('start', () => {
    setTimeout(() => SYMS.forEach(s => Feed.sim(s)), 6000); // préparé d'avance, une fois Marché affiché : le Journal s'ouvre rempli
    $('jr-prev').addEventListener('click', () => { month--; if (month < 0) { month = 11; year--; } selected = null; refresh(); });
    $('jr-next').addEventListener('click', () => { month++; if (month > 11) { month = 0; year++; } selected = null; refresh(); });
    $('jr-scope').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; prefs.jrScope = b.dataset.v; App.save(); refresh(); });
    $('jr-cal').addEventListener('click', e => {
      const b = e.target.closest('button.jr-day');
      if (!b || b.disabled) return;
      const syms = scopeSyms(), d = Journal.daily(Journal.fromMine(prefs.journal.filter(x => syms.includes(x.sym))))[b.dataset.key]; // vos ventes de ce jour
      selected = !d && selected === b.dataset.key ? null : b.dataset.key;
      render();
      if (d) TradesView.show(b.dataset.key, d.trades);
      else if (selected) $('jr-day').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('jr-mine-all').addEventListener('click', () => { every = !every; render(); });
    $('jr-add').addEventListener('click', () => { $('jr-imp-form').hidden = true; openAdd(); });
    $('jr-imp').addEventListener('click', openImport);
    $('jr-imp-cancel').addEventListener('click', () => { $('jr-imp-form').hidden = true; });
    $('jr-imp-form').addEventListener('submit', submitImport);
    $('jr-cancel').addEventListener('click', () => { $('jr-form').hidden = true; });
    $('jr-form').addEventListener('submit', submitAdd);
    $('jr-mine').addEventListener('click', e => {
      const b = e.target.closest('button.jr-del');
      if (!b || !window.confirm(t('jr.confirmDelete'))) return;
      prefs.journal = prefs.journal.filter(x => x.id !== b.dataset.id); App.save(); render();
    });
  });
  App.on('tab', tab => { if (tab === 'journal') refresh(); });
  App.on('sim', sym => { render(); if (!$('view-journal').hidden) score(sym); });
  App.on('capital', () => { if (!$('view-journal').hidden) refresh(); });
  App.on('journal', () => { if (!$('view-journal').hidden) render(); });
  I18n.onChange(() => render());
})();
