/*
 * Onglet Journal : calendrier du P&L par jour.
 *  - Conseils de l'app : la strategy active rejouée sur le mois (bougies OKX), mise fixe de 5 000 € par trade ;
 *  - Vous : vos trades enregistrés avec « J'ai vendu » (ou ajoutés ici).
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const STAKE = 5000, MAX_BACK = 12, SYMS = ['BTCUSDT', 'ETHUSDT'];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (!Array.isArray(prefs.journal)) prefs.journal = [];
  if (!['all', 'BTCUSDT', 'ETHUSDT'].includes(prefs.jrScope)) prefs.jrScope = 'all';

  const now = new Date();
  let year = now.getFullYear(), month = now.getMonth();
  let selected = null;       // jour ouvert (AAAA-MM-JJ)
  const sims = {};           // clé → { status, rows, open }
  let token = 0;

  const eurStr = (x, sign = true) => (sign && x > 0 ? '+' : x < 0 ? '−' : '') + App.num(Math.abs(x), 0) + ' €';
  const cls = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
  const scopeSyms = () => (prefs.jrScope === 'all' ? SYMS : [prefs.jrScope]);
  const stratKey = s => JSON.stringify([s.interval, s.lookback, s.minTouches, s.tolerance, s.minProfitPct, s.avoidDowntrend, s.confirm, s.stopPct, s.feePct]);
  const simKey = (sym, s) => `${sym}|${year}-${month}|${stratKey(s)}`;

  // ---------- simulation des conseils (un actif, un mois) ----------
  // même calcul que la carte « Trade de l'app » de l'accueil (apptrade.js) ; le mois en cours est recalculé toutes les 5 min
  async function simulate(sym, s) {
    const key = simKey(sym, s);
    const cur = sims[key];
    const thisMonth = year === new Date().getFullYear() && month === new Date().getMonth();
    // calcul déjà en cours : on attend le même (sinon la liste resterait sur « Calcul… » après un changement de filtre)
    if (cur && cur.busy) return cur.busy;
    if (cur && cur.status === 'ok' && !(thisMonth && Date.now() - cur.at > 300e3)) return cur;
    const sim = sims[key] = cur && cur.status === 'ok' ? cur : { status: 'loading', rows: [], open: null };
    sim.busy = (async () => {
    await null; // toujours après l'affectation de sim.busy
    try {
      const step = Market.INTERVAL_MS[s.interval];
      const from = new Date(year, month, 1).getTime(), to = new Date(year, month + 1, 1).getTime();
      const warm = Math.max(250, s.lookback || 300) * step;
      const hist = await Market.fetchHistory(sym, s.interval, from - warm, null, 60000, Math.min(Date.now(), to));
      const cs = hist.candles.filter(k => k.time * 1000 < to);
      const r = AppTrade.run(cs, s, from / 1000, STAKE);
      sim.rows = Journal.fromBacktest(r.trades.filter(x => x.exitTime * 1000 < to), STAKE, sym);
      sim.open = r.open && to > Date.now() ? Object.assign({ sym, unrealizedPct: r.open.pnlPct }, r.open) : null;
      sim.status = 'ok';
      sim.at = Date.now();
    } catch (e) { if (sim.status !== 'ok') sim.status = 'error'; }
    sim.busy = null;
    return sim;
    })();
    return sim.busy;
  }

  async function refresh() {
    const my = ++token, s = Strategies.activeSpot();
    render();
    await Promise.all(scopeSyms().map(sym => simulate(sym, s)));
    if (my === token) render();
  }

  // ---------- rendu ----------
  function rows() {
    const s = Strategies.activeSpot(), syms = scopeSyms();
    const app = [], status = [];
    for (const sym of syms) {
      const sim = sims[simKey(sym, s)];
      status.push(sim ? sim.status : 'loading');
      if (sim && sim.status === 'ok') app.push(...sim.rows);
    }
    const mine = Journal.fromMine(prefs.journal.filter(x => syms.includes(x.sym)));
    return { all: app.concat(mine), status, mine };
  }

  function render() {
    if ($('view-journal').hidden) return;
    const s = Strategies.activeSpot();
    App.setSeg($('jr-scope'), prefs.jrScope);
    const d0 = new Date(year, month, 1);
    $('jr-title').textContent = d0.toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' });
    const thisMonth = year === now.getFullYear() && month === now.getMonth();
    $('jr-next').disabled = thisMonth;
    const back = (now.getFullYear() - year) * 12 + now.getMonth() - month;
    $('jr-prev').disabled = back >= MAX_BACK;
    $('jr-sub').textContent = t('jr.sub', { name: s.name, stake: App.num(STAKE, 0) });

    const { all, status } = rows();
    const days = Journal.daily(all);
    const tot = Journal.monthTotals(days, year, month);
    const loading = status.includes('loading'), error = status.includes('error');
    // totaux
    const tiles = $('jr-totals');
    tiles.textContent = '';
    for (const [label, v, n, w, dd, src] of [[t('jr.app'), tot.app, tot.appN, tot.appWins, tot.appDays, 'app'], [t('jr.me'), tot.me, tot.meN, tot.meWins, tot.meDays, 'me']]) {
      const div = document.createElement('div');
      div.className = 'stat jr-' + src;
      div.innerHTML = '<span class="lab"></span><b></b><span class="det"></span>';
      div.querySelector('.lab').textContent = label;
      const b = div.querySelector('b');
      b.textContent = src === 'app' && loading && !n ? '…' : eurStr(v);
      b.className = cls(v);
      div.querySelector('.det').textContent = n ? t(n === 1 ? 'jr.detail1' : 'jr.detail', { n, w: Math.round((w / n) * 100), days: t(dd === 1 ? 'jr.day1' : 'jr.days', { d: dd }) }) : (src === 'me' ? t('jr.noTrade') : t('jr.noTradeApp'));
      tiles.appendChild(div);
    }
    const st = $('jr-status');
    const opens = scopeSyms().map(sym => sims[simKey(sym, s)]).filter(x => x && x.open).map(x => x.open);
    st.textContent = loading ? t('jr.loading') : error ? t('jr.error') : opens.length
      ? opens.map(o => t('jr.open', { sym: App.symbolName(o.sym), p: App.pct(o.unrealizedPct, 1), price: App.price(o.entry) })).join(' ') : '';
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
        b.innerHTML = '<span class="n"></span><span class="a"></span><span class="m"></span>';
        b.querySelector('.n').textContent = c.day;
        if (c.inMonth && d) {
          if (d.appN) { const a = b.querySelector('.a'); a.textContent = eurStr(d.app).replace(' €', ''); a.classList.add(cls(d.app) || 'zero'); }
          if (d.meN) { const m = b.querySelector('.m'); m.textContent = eurStr(d.me).replace(' €', ''); m.classList.add(cls(d.me) || 'zero'); }
          const net = (d.appN ? d.app : 0) + (d.meN ? d.me : 0);
          if (net) b.classList.add(net > 0 ? 'up' : 'down');
        }
        if (!c.inMonth) b.disabled = true;
        row.appendChild(b);
      }
      cal.appendChild(row);
    }
    renderDay(days);
    renderApp(opens);
    renderMine();
  }

  // trades de l'app du mois : position en cours d'abord, puis les ventes (les plus récentes en haut)
  function renderApp(opens) {
    const ol = $('jr-app-list'), s = Strategies.activeSpot();
    $('jr-app-sub').textContent = t('jr.appWhere', { name: s.name, stake: App.num(STAKE, 0) });
    ol.textContent = '';
    for (const o of opens) {
      const li = document.createElement('li');
      li.className = 'src-app open';
      li.innerHTML = '<span class="px"></span><span class="r"></span><span class="d"></span><span class="d" style="text-align:right"></span>';
      const [px, res, d1, d2] = li.children;
      px.textContent = t('jr.appOpenPx', { sym: App.symbolName(o.sym).replace('/USDT', ''), entry: App.price(o.entry), target: App.price(o.target) });
      res.textContent = `${eurStr(o.pnlEur)} · ${App.pct(o.pnlPct, 2)}`;
      res.classList.add(cls(o.pnlEur) || 'x');
      d1.textContent = t('jr.appSince', { d: App.date(o.entryTime) });
      d2.textContent = t('jr.appOpen');
      ol.appendChild(li);
    }
    const s0 = scopeSyms(), app = [];
    for (const sym of s0) { const sim = sims[simKey(sym, s)]; if (sim && sim.status === 'ok') app.push(...sim.rows); }
    for (const r of app.sort((a, b) => b.exitTime - a.exitTime)) ol.appendChild(tradeLi(r));
    if (!ol.children.length) {
      const li = document.createElement('li'); li.className = 'more';
      const st = s0.map(sym => sims[simKey(sym, s)]);
      li.textContent = st.some(x => !x || x.status === 'loading') ? t('jr.loading') : t('jr.appNone');
      ol.appendChild(li);
    }
  }

  function tradeLi(r) {
    const li = document.createElement('li');
    li.className = 'src-' + r.source; // app : vert ; vous : bleu électrique
    li.innerHTML = '<span class="px"></span><span class="r"></span><span class="d"></span><span class="d" style="text-align:right"></span>';
    const [px, res, d1, d2] = li.children;
    px.textContent = `${App.symbolName(r.sym).replace('/USDT', '')} · ${App.price(r.entry)} → ${App.price(r.exit)}${r.quote && r.quote !== 'USDT' ? '\u00a0' + (r.quote === 'EUR' ? '€' : r.quote) : ''}`;
    res.textContent = `${eurStr(r.pnlEur)} · ${App.pct(r.pnlPct, 2)}`;
    res.classList.add(cls(r.pnlEur) || 'x');
    d1.textContent = `${App.date(r.entryTime)} → ${App.date(r.exitTime)}`;
    d2.textContent = r.source === 'app' ? `${t('jr.app')} · ${r.outcome === 'target' ? 'Take profit' : 'Stop loss'}` : t('jr.me');
    return li;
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
    for (const r of d.trades) ol.appendChild(tradeLi(r));
  }

  function renderMine() {
    const ol = $('jr-mine');
    ol.textContent = '';
    const mine = Journal.fromMine(prefs.journal.slice().sort((a, b) => b.sellTime - a.sellTime));
    if (!mine.length) { const li = document.createElement('li'); li.className = 'more'; li.textContent = t('jr.mineEmpty'); ol.appendChild(li); return; }
    for (const r of mine) {
      const li = tradeLi(r);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'jr-del'; del.dataset.id = r.id; del.textContent = '×';
      del.setAttribute('aria-label', t('jr.delete'));
      li.appendChild(del);
      ol.appendChild(li);
    }
  }

  // ---------- ajout manuel ----------
  const readNumber = v => Number(String(v).replace(/[\s  ]/g, '').replace(',', '.'));
  function openAdd() {
    const f = $('jr-form');
    f.hidden = false;
    f.elements.sym.value = prefs.symbol;
    f.elements.entry.value = ''; f.elements.exit.value = '';
    f.elements.amount.value = prefs.budget > 0 ? String(prefs.budget) : '';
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
    prefs.journal.push(Object.assign({ id: uid(), feePct: Strategies.activeSpot().feePct, eurRate: prefs.eur && prefs.eur.rate > 0 ? prefs.eur.rate : null }, x));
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
    const m = Journal.mergeImport(prefs.journal, r.trades);
    const pnl = Journal.fromMine(m.list.filter(x => !prefs.journal.includes(x))).reduce((s, x) => s + x.pnlEur, 0);
    const openNew = r.open.filter(p => !App.position(p.sym));
    const parts = [t('jr.impSum', { n: m.added, pnl: eurStr(pnl) })];
    if (m.skipped) parts.push(t('jr.impSkip', { n: m.skipped }));
    for (const p of openNew) parts.push(t('jr.impOpen', { sym: App.symbolName(p.sym).replace('/USDT', ''), price: App.price(p.entry) }));
    for (const p of r.open.filter(p => App.position(p.sym))) parts.push(t('jr.impOpenKept', { sym: App.symbolName(p.sym).replace('/USDT', '') }));
    if (!window.confirm(parts.join('\n') + '\n\n' + t('jr.impConfirm'))) return;
    prefs.journal = m.list;
    App.save();
    for (const p of openNew) App.setPosition(p.sym, { entry: p.entry, amount: p.amount, time: p.time });
    f.hidden = true; f.elements.text.value = '';
    const done = $('jr-imp-done');
    done.textContent = parts.join(' · '); done.hidden = false;
    const last = m.list.filter(x => x.sellTime).sort((a, b) => b.sellTime - a.sellTime)[0];
    if (last && m.added) { const d = new Date(last.sellTime * 1000); year = d.getFullYear(); month = d.getMonth(); selected = null; }
    refresh();
  }

  App.on('start', () => {
    $('jr-prev').addEventListener('click', () => { month--; if (month < 0) { month = 11; year--; } selected = null; refresh(); });
    $('jr-next').addEventListener('click', () => { month++; if (month > 11) { month = 0; year++; } selected = null; refresh(); });
    $('jr-scope').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; prefs.jrScope = b.dataset.v; App.save(); refresh(); });
    $('jr-cal').addEventListener('click', e => {
      const b = e.target.closest('button.jr-day');
      if (!b || b.disabled) return;
      selected = selected === b.dataset.key ? null : b.dataset.key;
      render();
      if (selected) $('jr-day').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('jr-add').addEventListener('click', () => { $('jr-imp-form').hidden = true; openAdd(); });
    $('jr-app-go').addEventListener('click', () => { App.showTab('chart'); const c = $('at'); if (c) setTimeout(() => c.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); });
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
  App.on('spotStrategy', () => { if (!$('view-journal').hidden) refresh(); });
  App.on('journal', () => { if (!$('view-journal').hidden) render(); });
  I18n.onChange(() => render());
})();
