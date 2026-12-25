/*
 * Marché : le prix, le verdict (acheter, poser un ordre, attendre), l'ordre à saisir sur OKX, vos paliers, et où en est
 * la strategy rejouée par l'app. Le graphique est dessiné par chart-view.js, l'analyse détaillée par analysis-view.js.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const part = () => { const r = App.rate(); return r ? Ladder.buyEur(App.cfg()) / r : null; }; // le prochain achat, en USDC
  const MAYBE = 70; // % : à partir de là, acheter sans attendre la zone se défend (docs/memoire.md §23)
  let shown = null, prev = null;

  function state() {
    const d = Feed.get(prefs.symbol), price = ChartView.price(), rb = d.rb, held = App.held();
    const zone = rb && (prefs.allIn ? !rb.fall && rb.sure : rb.zone), mine = held.filter(x => prefs.allIn || !x.free);
    if (rb && price) rb.now = Rebound.chance(rb.f, price);
    const v = rb && price ? Rebound.verdict(rb, price, prefs.allIn) : null;
    // prix de l'achat : la zone (celle des paliers suivants si le 1er est détenu), ou le prix actuel s'il est déjà dedans
    const z = mine.length ? rb && rb.next : zone, start = z && price ? Math.min(z.price, price) : null;
    const live = Direct.state(d.h1, price, prefs.symbol === 'ETHUSDT'), away = prefs.allIn && !held.length ? App.SYMBOLS.find(q => q !== prefs.symbol && App.held(q).length) : null; // ALL IN : le capital est déjà sur l'autre crypto
    const slots = away ? [] : Ladder.plan(App.cfg(), start, held);
    if (live) for (const s of slots) if (s.kind === 'held') s.live = Direct.track(live, App.cfg(), s.tranche); // chance d'atteindre la vente, au prix du moment
    return { away, price, rb, zone, held, mine, verdict: v, start, slots, live, error: d.error, phase: d.phase };
  }
  const chanceAt = p => { const rb = Feed.get(prefs.symbol).rb, now = ChartView.price(); return rb && p > 0 && now && p <= now * 1.0005 ? Rebound.chance(rb.f, p) : null; };

  /** Lignes du graphique : zone / prochain achat, achats suivants, paliers détenus et leur vente. */
  function lines() {
    if (!shown || !shown.verdict) return [];
    const out = [];
    for (const s of shown.slots) {
      if (s.kind === 'held') { out.push({ kind: 'held', price: s.entry, label: s.n ? t('ln.held', { n: s.n }) : t('ln.free') }, { kind: 'sell', price: s.sell, label: s.live && s.live.sell ? t('ln.sellC', { c: Math.floor(s.live.sell) }) : t('ln.sell') }); } else if (s.next && !s.wait) out.push({ kind: 'buy', main: true, price: s.buy, label: s.start ? t('ln.zone', { c: Math.floor(shown.verdict.chance) }) : t('ln.buy', { n: s.n }) });
      else out.push({ kind: 'next', price: s.buy, label: t('ln.buy', { n: s.n }) });
    }
    return out;
  }

  // ---------- rendu ----------
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /** Palier suivant : dans la zone du moment et au moins 2 % sous le précédent, sinon on attend. */
  function nextText(s, nx) {
    if (prefs.allIn) return t('v.holdOne');
    if (!nx) return t(s.mine.length > 1 ? 'v.holdFull' : 'v.holdAll');
    const n = Ladder.used(s.mine), p = App.price(nx.buy);
    return nx.wait ? t('v.holdWait', { n, p }) : t(nx.buy >= s.price ? 'v.holdNow' : 'v.holdNext', { n, p, c: Math.floor(Rebound.chance(s.rb.f, nx.buy)) });
  }

  function verdictText(s) {
    const v = s.verdict;
    if (s.error && !s.rb) return ['wait', t('v.error'), t('v.errorSub')];
    if (!v) return ['wait', t('v.loading'), ''];
    if (s.mine.length) {
      const done = s.slots.find(x => x.kind === 'held' && x.tranche && !x.free && s.price >= x.sell);
      if (done) return ['buy', t('v.sold', { p: App.price(done.sell) }), t('v.soldSub')];
      const nx = s.slots.find(x => x.next), first = s.slots.filter(x => x.kind === 'held' && (prefs.allIn || !x.tranche.free)).reduce((a, x) => (x.sell < a.sell ? x : a));
      return ['hold', t('v.hold', { p: App.price(first.sell) }), nextText(s, nx)];
    }
    if (s.away) return ['hold', t('v.away', { c: App.coin(s.away) }), t('v.awaySub', { c: App.coin(s.away) })];
    if (v.kind === 'fall') return ['wait', t('v.fall'), t('v.fallSub', { p: App.price(v.low), d: App.date(v.time), u: App.date(v.until) })];
    const c = Math.floor(v.chance);
    if (v.kind === 'buy') return ['buy', t('v.buy'), t('v.buySub', { c })];
    if (v.kind === 'order') {
      const maybe = s.rb.now >= MAYBE, d = App.num(v.dist / (1 + v.dist / 100), 1); // ALL IN : jamais d'achat sous 84 %, le capital resterait bloqué (docs/memoire.md §51)
      return ['order', t(maybe && !prefs.allIn ? 'v.maybe' : v.near ? 'v.near' : 'v.order', { p: App.price(v.price) }), t('v.orderSub', { d }) + (maybe && prefs.allIn ? ' ' + t('v.allInWait', { m: Rebound.SURE }) : '')];
    }
    return ['wait', t('v.wait'), t('v.waitSub', { c: Math.floor(s.rb.best.chance), m: Rebound.need(App.cfg()) })];
  }
  /** ALL IN : l'autre crypto, si sa zone est plus près de son prix que celle-ci (un seul ordre à la fois). */
  function closer(s) {
    const sym = App.SYMBOLS.find(q => q !== prefs.symbol), o = Feed.get(sym), p = o.h1 && o.h1[o.h1.length - 1].close, v = o.rb && p ? Rebound.verdict(Object.assign({}, o.rb, { now: Rebound.chance(o.rb.f, p) }), p, true) : null;
    if (!v || (v.kind !== 'order' && v.kind !== 'buy') || !s.verdict || s.verdict.kind === 'buy' || (s.verdict.kind === 'order' && s.verdict.dist <= v.dist)) return '';
    return ' ' + (v.kind === 'buy' ? t('ai.otherBuy', { c: App.coin(sym) }) : t('ai.other', { c: App.coin(sym), d: App.pct((v.price / p - 1) * 100) }));
  }

  /** Position en cours : la chance de vendre, celle de repasser d'abord par l'achat, et jusqu'où ça peut bouger des deux côtés. */
  function renderHold(box, s) {
    const x = s.slots.filter(q => q.kind === 'held' && s.mine.includes(q.tranche)).reduce((a, q) => (q.sell < a.sell ? q : a));
    if (!x.live || !x.live.sell) { box.hidden = true; return; }
    const row = (id, title, c, cls) => {
      const d = el('div', 'way' + cls), h = el('p', 'duo'), m = el('div', 'meter'); d.id = id;
      h.append(el('span', '', title), el('b', '', Math.floor(c) + ' %')); m.innerHTML = `<i style="width:${Math.floor(c)}%"></i>`;
      d.append(h, m); box.append(d);
    };
    row('ho-sell', t('ho.sell'), x.live.sell, ' ok');
    if (x.live.back != null) row('ho-back', t('ho.back'), x.live.back, '');
    const u = Direct.far(s.live, 50, 24, 1), d = Direct.far(s.live, 50, 24, -1);
    if (u && d) { const p = el('p', 'fine', t('ho.range', { u: App.price(u), d: App.price(d) })); p.id = 'ho-range'; box.append(p); }
  }

  /** « J'achète maintenant ou j'attends ? » : la chance de chaque choix, le risque d'être bloqué, et celui de louper la hausse. */
  function renderChoice(s) {
    const box = $('choice'), v = s.verdict;
    box.textContent = ''; box.hidden = !v || !s.live;
    if (box.hidden) return;
    if (s.mine.length) return renderHold(box, s);
    const need = Rebound.need(App.cfg()), row = (title, chance, sub, id) => {
      const d = el('div', 'way' + (chance >= need ? ' ok' : '')), h = el('p', 'duo'), m = el('div', 'meter'); d.id = id;
      h.append(el('span', '', title), el('b', '', Math.floor(chance) + ' %'));
      m.innerHTML = `<i style="width:${Math.floor(chance)}%"></i><u style="left:${need}%"></u>`;
      d.append(h, m, el('p', 'fine', sub)); box.append(d);
    };
    const stuck = c => t('ci.stuck', { b: Math.round(Rebound.stuck(c)) });
    box.append(el('p', 'fine', t('ci.lead')));
    row(t('ci.now'), s.rb.now, stuck(s.rb.now), 'ci-now');
    const dn = el('p', 'duo down'); dn.id = 'ci-down'; // l'autre côté : la chance de voir le prix 2 % plus bas, dans le même délai
    dn.append(el('span', '', t('ci.down')), el('b', '', Math.floor(Direct.reach(s.live, s.price * 0.98, 72)) + ' %'));
    $('ci-now').insertBefore(dn, $('ci-now').lastChild);
    $('ci-now').lastChild.textContent = t('ci.both') + ' ' + stuck(s.rb.now);
    if (v.kind !== 'order') return;
    const f = Direct.first(s.live, Ladder.sellPrice(App.cfg(), s.price), v.price);
    row(t('ci.wait', { p: App.price(v.price) }), v.chance, stuck(v.chance) + ' ' + t('ci.race', { d: Math.round(f.down), u: Math.round(f.up) }), 'ci-wait');
  }

  function copyBtn(label, value, raw) {
    const b = el('button', 'copy'); b.type = 'button'; b.dataset.copy = raw;
    b.append(el('span', 'k', label), el('b', '', value), el('span', 'ok', t('copied')));
    return b;
  }

  function renderOrder(s) {
    const box = $('order'), nx = s.slots.find(x => x.next), u = part();
    box.hidden = !nx || nx.wait || !s.price;
    if (box.hidden) return;
    const c = App.cfg(), o = u ? Market.limitOrder(prefs.symbol, 'buy', nx.buy, u) : null;
    box.textContent = '';
    box.append(el('h2', '', t(nx.buy >= s.price ? 'or.now' : nx.start ? 'or.title' : 'or.next', { n: nx.n, c: App.coin() })));
    const row = el('div', 'copies');
    row.append(copyBtn(t('or.price'), App.exact(o ? o.price : nx.buy), String(o ? o.price : nx.buy)));
    if (o) row.append(copyBtn(t('or.qty', { c: App.coin() }), App.num(o.qty, prefs.symbol === 'BTCUSDT' ? 5 : 4), String(o.qty)));
    box.append(row);
    box.append(el('p', 'then', t('or.then', { p: App.exact(Ladder.sellPrice(c, o ? o.price : nx.buy)), e: App.eur(Ladder.buyEur(c) * c.gainPct / 100), a: App.eur(Ladder.buyEur(c), false) })));
    const b = el('button', 'line', t('or.bought')); b.type = 'button'; b.dataset.buy = nx.buy;
    box.append(b);
  }

  function renderSteps(s) {
    const ol = $('steps'), r = App.rate(), c = App.cfg();
    $('ladder').hidden = !s.slots.length || !s.price;
    ol.textContent = '';
    $('to-widget').hidden = !Object.values(prefs.held).some(a => a.length);
    if (!s.price) return;
    for (const x of s.slots) {
      const li = el('li', x.kind + (x.next ? ' next' : '')), held = x.kind === 'held', p = held ? x.entry : x.buy;
      li.append(el('span', 'n', x.n || '•'));
      const mid = el('div', 'mid');
      mid.append(el('b', '', !held && (x.wait || !x.next) ? t('st.max', { p: App.price(p) }) : App.price(p)), el('span', '', t('st.sell', { p: App.price(x.sell) })));
      li.append(mid);
      const end = el('div', 'end');
      if (held) {
        const g = Ladder.pnl(c, x.tranche, s.price);
        const v = el('b', g.usdt > 0 ? 'up' : 'down', r ? App.eur(g.usdt * r) : App.pct(g.pct)); v.dataset.pnl = '';
        const b = el('button', 'mini', t('st.sold')); b.type = 'button'; b.dataset.sell = x.tranche.id;
        end.append(v, b);
      } else end.append(el('span', '', x.wait || (!x.next && !x.start) ? t('st.wait') : App.pct((p / s.price - 1) * 100)));
      li.append(end);
      if (x.live && x.live.sell) {
        const c = Math.floor(x.live.sell), w = el('div', 'live'), m = el('div', 'meter'), i = el('i'); i.style.width = c + '%'; m.append(i);
        w.append(m, el('p', '', t('st.live', { c }) + (x.live.back == null ? '' : ' ' + t('st.back', { c: Math.floor(x.live.back) }))));
        li.append(w);
      }
      ol.append(li);
    }
  }

  // ce que ferait la strategy suivie à la lettre depuis juillet (même calcul que le Journal)
  function renderApp() {
    const box = $('app-now'), st = Feed.simState(prefs.symbol), r = st.res;
    const txt = $('app-text');
    if (!r) { txt.textContent = t(st.error ? 'ap.error' : 'ap.loading'); box.classList.remove('on'); return; }
    box.classList.toggle('on', r.held.length > 0);
    const last = r.trades[r.trades.length - 1];
    txt.textContent = r.held.length
      ? t(prefs.allIn ? 'ap.heldA' : r.held.length === 1 ? 'ap.held1' : 'ap.held', { n: r.held.length, p: r.held.map(x => App.price(x.entry)).join(' / '), s: App.price(Math.min(...r.held.map(x => x.sell))) })
      : last ? t('ap.idle', { d: App.date(last.exitTime), p: App.price(last.exit), e: App.eur(last.pnlEur) }) : t('ap.none');
  }

  function render() {
    const s = shown = state();
    const [cls, title, sub] = verdictText(s);
    $('verdict').className = 'verdict ' + cls;
    $('v-title').textContent = title; $('v-sub').textContent = sub; $('v-sub').hidden = !sub;
    $('allin').setAttribute('aria-checked', String(!!prefs.allIn));
    $('allin-note').hidden = !prefs.allIn || !!s.held.length || !!s.away; $('allin-note').textContent = t('ai.note', { a: App.eur(App.cfg().totalEur, false) }) + (prefs.allIn ? closer(s) : '');
    renderChoice(s); renderOrder(s); renderSteps(s);
    App.emit('home', s);
  }

  // prix en direct : on ne redessine l'écran que si quelque chose de visible change
  let key = '';
  function onPrice(p) {
    const el0 = $('price');
    if (p == null) return;
    el0.textContent = App.price(p);
    el0.classList.toggle('up', prev != null && p > prev); el0.classList.toggle('down', prev != null && p < prev);
    const r = App.rate(), h1 = Feed.get(prefs.symbol).h1, ref = h1 && h1.length > 24 ? h1[h1.length - 25].close : null;
    const chg = ref ? (p / ref - 1) * 100 : null;
    $('price-sub').textContent = [r ? App.num(p * r, p * r >= 1000 ? 0 : 2) + ' €' : null].filter(Boolean).join('');
    $('chg').textContent = chg == null ? '' : t('p.d24', { p: App.pct(chg) });
    $('chg').className = chg > 0 ? 'up' : chg < 0 ? 'down' : '';
    document.title = `${App.price(p)} ${App.coin()}`;
    Feed.follow(prefs.symbol, p);
    const s = state(), k = [prefs.symbol, I18n.getLang(), s.rb && s.rb.f.time, s.rb && s.rb.f.open, s.rb && Math.floor(s.rb.now), s.verdict && [s.verdict.kind, Math.floor(s.verdict.chance), (s.verdict.dist || 0).toFixed(1)], s.held.length, s.verdict && s.verdict.kind === 'buy' ? App.price(p) : '', s.slots.map(x => x.kind === 'held' && p >= x.sell).join(), s.held.map(x => Math.round(Ladder.pnl(App.cfg(), x, p).usdt)).join(), s.slots.map(x => x.live && x.live.sell && [Math.floor(x.live.sell), x.live.back == null ? '' : Math.floor(x.live.back)].join('/')).join(), !!r].join('|');
    if (k !== key) { key = k; render(); }
    alerts(s, prev, p);
    prev = p;
  }

  // ---------- alertes, app ouverte ----------
  const sent = {};
  function alerts(s, a, b) {
    if (a == null || a === b) return;
    for (const l of lines()) {
      const hit = l.kind === 'sell' ? a < l.price && b >= l.price : l.main && a > l.price && b <= l.price;
      if (!hit) continue;
      const k = prefs.symbol + l.kind + Math.round(l.price);
      if (sent[k] && Date.now() - sent[k] < 900e3) continue;
      sent[k] = Date.now();
      notify(t(l.kind === 'sell' ? 'al.sell' : 'al.buy', { c: App.coin(), p: App.price(l.price) }), l.label);
    }
  }
  // iPhone (app installée) : seules les notifications du service worker sont acceptées
  function notify(title, body) {
    const v = $('verdict'); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash');
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'zone' })).catch(() => {});
  }

  // ---------- achat / vente d'un palier ----------
  let form = null, unit = 'USDC';
  const localTime = d => new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
  /** Montant saisi, en USDC ; null si le taux € manque. */
  const usdc = () => { const a = App.readNumber($('trade-form').elements.amount.value), r = App.rate(); return unit === 'USDC' ? a : r ? a / r : null; };
  /** Prix de vente à poser, dès que le prix d'achat est tapé. */
  function preview() {
    const f = $('trade-form'), p = App.readNumber(f.elements.price.value), a = usdc(), r = App.rate(), c = App.cfg(), box = $('f-sell');
    box.hidden = form.mode === 'sell' || !(p > 0);
    if (!box.hidden) box.textContent = t(a > 0 && r ? 'f.sellAt' : 'f.sellOnly', { p: App.exact(Ladder.sellPrice(c, p)), e: a > 0 && r ? App.eur(a * r * c.gainPct / 100) : '' });
  }
  function setUnit(u) {
    const f = $('trade-form'), a = App.readNumber(f.elements.amount.value), r = App.rate();
    if (u !== unit && a > 0 && r) f.elements.amount.value = String(+(u === 'EUR' ? a * r : a / r).toFixed(2));
    unit = u; App.setSeg($('f-unit'), unit); preview();
  }
  function open(mode, x) {
    form = { mode, x };
    const f = $('trade-form'), buy = mode !== 'sell', add = mode === 'add', r = App.rate(); // buy : l'ordre proposé est passé ; add : position saisie à la main
    $('trade-title').textContent = t(add ? 'pos.title' : buy ? 'f.buy' : 'f.sell', { c: App.coin() });
    f.elements.price.value = add ? '' : String(+(buy ? x : Ladder.sellPrice(App.cfg(), x.entry)).toFixed(2));
    f.elements.time.value = f.elements.time.max = localTime(new Date());
    $('f-time').hidden = !add; $('f-price').textContent = t(buy ? 'sp.buyPrice' : 'sell.price');
    $('f-amount').hidden = !buy;
    unit = r ? 'USDC' : 'EUR'; App.setSeg($('f-unit'), unit);
    f.elements.amount.value = add ? '' : String(Math.round(Ladder.buyEur(App.cfg()) / (r || 1)));
    preview();
    $('f-delete').hidden = buy;
    $('f-error').hidden = true;
    $('trade').showModal();
  }
  function submit(e) {
    e.preventDefault();
    const f = $('trade-form'), price = App.readNumber(f.elements.price.value), sell = form.mode === 'sell', now = Math.floor(Date.now() / 1000);
    const fail = k => { $('f-error').textContent = t(k); $('f-error').hidden = false; };
    if (!(price > 0) || (!sell && !(App.readNumber(f.elements.amount.value) > 0))) return fail('f.invalid');
    if (!sell) {
      const amount = usdc(), at = form.mode === 'add' ? Math.floor(new Date(f.elements.time.value).getTime() / 1000) : now;
      if (!amount) return fail('f.noRate');
      if (!(at > 0) || at > now + 60) return fail('f.badTime');
      if (form.mode === 'add' && App.held().some(x => Math.abs(x.entry / price - 1) < 0.002 && Math.abs(x.amountUsdt / amount - 1) < 0.02)) return fail('f.dup');
      const tr = Ladder.buyTranche(App.cfg(), App.uid(), price, amount, Math.min(at, now));
      const rb = Feed.get(prefs.symbol).rb;
      if (rb && now - at < 3600) tr.chance = +Rebound.chance(rb.f, price).toFixed(1); // la chance affichée à l'achat, comparée au résultat dans le Journal (achat plus ancien : journal-view.js la calcule)
      tr.parts = Ladder.partsOf(App.cfg(), amount * (App.rate() || 1));
      if (Ladder.used(App.held()) >= App.cfg().parts) tr.free = true;
      App.held().push(tr);
    } else {
      const x = form.x;
      JournalView.addTrade(Object.assign({ sym: prefs.symbol, entry: x.entry, exit: price, amount: x.amountUsdt, buyTime: x.time || now, sellTime: now },
        x.chance == null ? {} : { chance: x.chance }, x.calc ? { calc: true } : {}, x.hit == null ? {} : { hit: x.hit }));
      remove(x.id);
    }
    done();
  }
  function remove(id) { prefs.held[prefs.symbol] = App.held().filter(x => x.id !== id); }
  function done() { App.save(); $('trade').close(); render(); App.emit('journal'); }

  window.HomeView = { state, lines, chanceAt, render, part };

  async function eur() {
    try { prefs.eur = { rate: await Market.fetchTicker('USDC-EUR'), time: Date.now() }; App.save(); key = ''; onPrice(ChartView.price()); App.emit('eur'); } catch (e) { /* dernier taux connu gardé */ }
  }
  const all = () => { if (!$('price')) return; key = ''; onPrice(ChartView.price()); render(); renderApp(); };

  App.on('start', () => {
    eur(); setInterval(eur, 600e3);
    $('to-widget').addEventListener('click', e => App.copy(t('st.widgetMsg') + '\n' + JSON.stringify(Ladder.widget(prefs.held, Date.now())), e.currentTarget));
    document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) App.copy(b.dataset.copy, b); });
    $('order').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (b) open('buy', +b.dataset.buy); });
    $('steps').addEventListener('click', e => { const b = e.target.closest('[data-sell]'); if (b) open('sell', App.held().find(x => x.id === b.dataset.sell)); });
    $('trade-form').addEventListener('submit', submit);
    $('trade-form').addEventListener('input', () => { $('f-error').hidden = true; preview(); });
    $('f-unit').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setUnit(b.dataset.v); });
    $('add-pos').addEventListener('click', () => open('add'));
    $('allin').addEventListener('click', () => { prefs.allIn = !prefs.allIn; App.save(); App.emit('capital'); });
    $('f-delete').addEventListener('click', () => { if (!window.confirm(t('f.confirmDelete'))) return; remove(form.x.id); done(); });
    $('app-now').addEventListener('click', () => App.showTab('journal'));
    render(); renderApp();
  });
  App.on('price', onPrice);
  App.on('feed', sym => { if (sym !== prefs.symbol) return prefs.allIn && render(); all(); Feed.sim(sym); });
  App.on('sim', sym => { if (sym === prefs.symbol) renderApp(); });
  App.on('symbol', () => { prev = null; key = ''; $('price').textContent = '—'; $('price-sub').textContent = ''; $('chg').textContent = ''; render(); renderApp(); });
  App.on('capital', () => { all(); Feed.sim(prefs.symbol); });
  App.on('theme', all);
  I18n.onChange(all);
})();
