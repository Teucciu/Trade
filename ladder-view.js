/*
 * Panneau Paliers (onglet Marché) : 3 achats en cascade sous le plus haut 24 h, chacun revendu à son propre +2 % net.
 * Logique pure dans ladder.js ; prix et bougies fournis par chart-view.js (window.ChartView).
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const readNumber = v => Number(String(v).replace(/[\s  ]/g, '').replace(',', '.'));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function store() {
    if (!prefs.ladder || typeof prefs.ladder !== 'object') prefs.ladder = {};
    prefs.ladder.cfg = Ladder.normalize(prefs.ladder.cfg);
    if (!prefs.ladder.held || typeof prefs.ladder.held !== 'object') prefs.ladder.held = {};
    return prefs.ladder;
  }
  const cfg = () => store().cfg;
  const held = sym => { const h = store().held; return (h[sym || prefs.symbol] = h[sym || prefs.symbol] || []); };
  const eurRate = () => (prefs.eur && prefs.eur.rate > 0 ? prefs.eur.rate : null);
  const trancheUsdt = () => { const r = eurRate(); return r ? Ladder.trancheEur(cfg()) / r : null; };
  const coin = () => prefs.symbol.replace(/USDT$/, '');
  const n1 = x => App.num(x, Number.isInteger(x) ? 0 : 1); // 2 → « 2 », 1,5 → « 1,5 »

  let current = null;   // { ref, slots } du dernier rendu
  let key = '';
  let form = null;      // { mode: 'buy' | 'sell', slot }
  let prevPrice = null;
  const lastAlert = {};

  function compute() {
    const st = window.ChartView ? ChartView.state() : { price: null, candles: [] };
    const ref = Ladder.high24(st.candles);
    return { price: st.price, ref, slots: Ladder.plan(cfg(), ref, held()).slots };
  }

  // lignes du graphique : achats prévus (pointillés) ; paliers achetés : prix d'achat et revente
  function lines(c) {
    if (!current) return [];
    const out = [];
    for (const s of current.slots) {
      if (s.kind === 'buy') out.push({ price: s.buy, color: c.accent, title: 'P' + s.n, style: 1 });
      else {
        out.push({ price: s.entry, color: c.ink, title: 'P' + s.n, style: 0 });
        out.push({ price: s.sell, color: c.up, title: 'P' + s.n + ' ↗', style: 1 });
      }
    }
    return out;
  }

  function render(force) {
    const view = $('ld');
    if (!view) return;
    const x = compute();
    const c = cfg(), r = eurRate();
    const k = JSON.stringify([I18n.getLang(), prefs.symbol, c, r && r.toFixed(4), x.ref, x.price == null ? null : +x.price.toPrecision(5),
      x.slots.map(s => [s.kind, s.entry || s.buy])]);
    const linesChanged = !current || JSON.stringify(current.slots.map(s => [s.kind, s.entry || s.buy])) !== JSON.stringify(x.slots.map(s => [s.kind, s.entry || s.buy]));
    current = x;
    if (linesChanged) App.emit('ladder');
    alerts(x);
    if (!force && k === key) return;
    key = k;

    $('ld-sum').textContent = t('ld.sum', { n: c.parts, a: App.num(Ladder.trancheEur(c), 0) });
    $('ld-ref').textContent = x.ref ? t('ld.ref', { h: App.price(x.ref), s: n1(c.stepPct), g: n1(c.gainPct) }) : t('state.loading');
    const ol = $('ld-list');
    ol.textContent = '';
    let firstBuy = true;
    for (const s of x.slots) {
      const li = document.createElement('li');
      li.className = 'ld-slot ' + s.kind;
      const head = document.createElement('div');
      head.className = 'ld-head';
      const badge = document.createElement('span'); badge.className = 'rank'; badge.textContent = String(s.n);
      const title = document.createElement('b');
      const right = document.createElement('span'); right.className = 'pill';
      if (s.kind === 'buy') {
        title.textContent = t('ld.buyAt', { p: App.price(s.buy) });
        right.textContent = s.dropPct != null ? App.pct(s.dropPct, 1) : '';
        if (x.price != null && x.price <= s.buy) { right.textContent += ' · ' + t('ld.reached'); right.className = 'pill up'; }
      } else {
        title.textContent = t('ld.heldAt', { p: App.price(s.entry), d: App.date(s.tranche.time) });
        if (x.price != null) {
          const pl = Ladder.pnl(c, s.tranche, x.price);
          right.textContent = `${App.pct(pl.pct, 1)} · ${r ? (pl.usdt * r > 0 ? '+' : '') + App.num(pl.usdt * r, 0) + ' €' : App.num(pl.usdt, 0) + ' USDT'}`;
          right.className = 'pill ' + (pl.pct > 0 ? 'up' : pl.pct < 0 ? 'down' : '');
        }
      }
      head.append(badge, title, right);
      li.appendChild(head);
      const meta = document.createElement('p');
      meta.className = 'meta';
      meta.textContent = t('ld.sellAt', { p: App.price(s.sell), g: n1(c.gainPct) });
      li.appendChild(meta);
      // ordre limite à passer sur OKX
      if (window.ChartView) {
        if (s.kind === 'buy') {
          const u = trancheUsdt();
          if (u) li.appendChild(ChartView.orderLine('buy', s.buy, u));
          else { const w = document.createElement('p'); w.className = 'fine'; w.textContent = t('ld.noRate'); li.appendChild(w); }
        } else li.appendChild(ChartView.orderLine('sell', s.sell, s.tranche.qty));
      }
      const row = document.createElement('div');
      row.className = 'btnrow';
      const btn = (act, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = act; b.dataset.n = String(s.n); b.textContent = t(label); if (cls) b.className = cls; row.appendChild(b); };
      if (s.kind === 'buy') { if (firstBuy) btn('buy', 'ld.bought', 'primary'); firstBuy = false; }
      else { btn('sell', 'ld.sold', 'primary'); btn('del', 'ld.delete', 'link'); }
      if (row.children.length) li.appendChild(row);
      ol.appendChild(li);
    }
    if (form) renderForm();
  }

  // ---------- alertes : prix qui atteint un achat prévu ou une revente ----------
  function alerts(x) {
    const p = x.price, prev = prevPrice;
    prevPrice = p;
    if (p == null || prev == null || p === prev) return;
    const now = Date.now() / 1000;
    for (const s of x.slots) {
      const lvl = s.kind === 'buy' ? s.buy : s.sell;
      const hit = s.kind === 'buy' ? prev > lvl && p <= lvl : prev < lvl && p >= lvl;
      if (!hit) continue;
      const ak = prefs.symbol + s.kind + Math.round(lvl);
      if (lastAlert[ak] && now - lastAlert[ak] < 900) continue;
      lastAlert[ak] = now;
      ChartView.alert(t(s.kind === 'buy' ? 'ld.alertBuy' : 'ld.alertSell', { n: s.n, sym: App.symbolName(), p: App.price(lvl) }), t('ld.title'));
    }
  }

  // ---------- formulaire achat / vente d'un palier ----------
  function openForm(mode, n) {
    const slot = current && current.slots.find(s => s.n === n);
    if (!slot) return;
    form = { mode, slot };
    const f = $('ld-form');
    f.elements.price.value = String(+(mode === 'buy' ? slot.buy : slot.sell).toFixed(2));
    $('ld-form-error').hidden = true;
    renderForm();
    f.hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    f.elements.price.focus();
  }
  function renderForm() {
    $('ld-form-title').textContent = t(form.mode === 'buy' ? 'ld.formBuy' : 'ld.formSell', { n: form.slot.n });
    $('ld-form-amount').textContent = form.mode === 'buy'
      ? t('ld.formAmount', { a: App.num(Ladder.trancheEur(cfg()), 0), u: trancheUsdt() ? App.num(trancheUsdt(), 2) : '—' })
      : t('ld.formQty', { q: App.num(form.slot.tranche.qty, 6), c: coin() });
  }
  function closeForm() { form = null; $('ld-form').hidden = true; }
  function submitForm(e) {
    e.preventDefault();
    const price = readNumber($('ld-form').elements.price.value);
    const err = $('ld-form-error');
    if (!(price > 0)) { err.textContent = t('ld.invalid'); err.hidden = false; return; }
    const now = Math.floor(Date.now() / 1000);
    if (form.mode === 'buy') {
      const u = trancheUsdt();
      if (!u) { err.textContent = t('ld.noRate'); err.hidden = false; return; }
      if (held().length >= cfg().parts) { closeForm(); return; }
      held().push(Ladder.buyTranche(cfg(), uid(), price, u, now));
    } else {
      const tr = form.slot.tranche;
      if (window.JournalView) JournalView.addTrade({ sym: prefs.symbol, entry: tr.entry, exit: price, amount: tr.amountUsdt, buyTime: tr.time, sellTime: now, feePct: cfg().feePct });
      prefs.ladder.held[prefs.symbol] = held().filter(x => x.id !== tr.id);
      App.emit('journal');
    }
    App.save();
    closeForm();
    render(true);
  }

  // ---------- réglages ----------
  function fillSettings() {
    const f = $('ld-set-form'), c = cfg();
    f.elements.total.value = String(c.totalEur);
    f.elements.step.value = String(c.stepPct);
    f.elements.gain.value = String(c.gainPct);
    App.setSeg($('ld-parts'), String(c.parts));
  }
  function saveSettings(e) {
    if (e) e.preventDefault();
    const f = $('ld-set-form');
    const parts = +($('ld-parts').querySelector('[aria-pressed="true"]') || {}).dataset.v || cfg().parts;
    prefs.ladder.cfg = Ladder.normalize({ totalEur: f.elements.total.value, parts, stepPct: f.elements.step.value, gainPct: f.elements.gain.value, feePct: cfg().feePct });
    App.save();
    fillSettings();
    render(true);
  }

  window.LadderView = { lines };

  App.on('start', () => {
    store();
    fillSettings();
    $('ld-list').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const n = +b.dataset.n;
      if (b.dataset.act === 'buy') openForm('buy', n);
      else if (b.dataset.act === 'sell') openForm('sell', n);
      else if (b.dataset.act === 'del') {
        const slot = current.slots.find(s => s.n === n);
        if (!slot || !window.confirm(t('ld.confirmDelete'))) return;
        prefs.ladder.held[prefs.symbol] = held().filter(x => x.id !== slot.tranche.id);
        App.save(); closeForm(); render(true);
      }
    });
    $('ld-form').addEventListener('submit', submitForm);
    $('ld-cancel').addEventListener('click', closeForm);
    $('ld-set-form').addEventListener('submit', saveSettings);
    $('ld-parts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; App.setSeg($('ld-parts'), b.dataset.v); saveSettings(); });
  });
  App.on('analysis', () => render(false));
  App.on('symbol', () => { closeForm(); prevPrice = null; current = null; key = ''; });
  I18n.onChange(() => { key = ''; render(true); });
})();
