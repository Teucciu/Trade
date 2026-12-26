/*
 * Marché : le prix, le verdict (acheter, poser un ordre, attendre), l'ordre à saisir sur OKX ou votre position, puis les
 * chances derrière cette décision. Le graphique est dessiné par chart-view.js, l'analyse détaillée par analysis-view.js.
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
    const live = Direct.state(d.h1, price, prefs.symbol === 'ETHUSDT', Date.now() / 1000), away = prefs.allIn && !held.length ? App.SYMBOLS.find(q => q !== prefs.symbol && App.held(q).length) : null; // ALL IN : le capital est déjà sur l'autre crypto
    const slots = away ? [] : Ladder.plan(App.cfg(), start, held);
    if (live) for (const s of slots) if (s.kind === 'held') s.live = Direct.track(live, App.cfg(), s.tranche); // chance d'atteindre la vente, au prix du moment
    const nx = slots.find(x => x.next), order = away || (prefs.allIn && held.length) ? null : orderState(prefs.symbol, price, nx && !nx.wait ? nx.buy : null, mine);
    const other = prefs.allIn && !held.length && !away ? App.SYMBOLS.filter(q => q !== prefs.symbol).map(q => ({ sym: q, o: activeOrder(q) })).find(x => x.o) : null; // ALL IN : l'ordre est déjà posé sur l'autre crypto
    const o2 = prefs.allIn && !held.length && !away ? across() : null; // l'autre crypto : l'ordre, s'il est à refaire, irait-il mieux là-bas ?
    if (other && o2) { const st = orderState(other.sym, o2.price, o2.v && (o2.v.kind === 'buy' ? o2.price : o2.v.price), []); other.move = !!st && Orders.elsewhere(st.state, far(o2.v), far(v)); }
    return { away, price, rb, zone, held, mine, verdict: v, start, slots, live, order, other: order ? null : other || null, across: o2, better: order && o2 && Orders.elsewhere(order.state, far(v), far(o2.v)) ? o2 : null, error: d.error, phase: d.phase };
  }
  /** Distance du prix à la zone (%), 0 s'il y est déjà, null sans zone. */
  const far = v => (!v ? null : v.kind === 'buy' ? 0 : v.kind === 'order' ? v.dist : null);
  /** L'autre crypto : son dernier prix et son verdict (null tant qu'elle n'est pas chargée). */
  function across() {
    const sym = App.SYMBOLS.find(q => q !== prefs.symbol), d = Feed.get(sym), price = d.h1 && d.h1.length ? d.h1[d.h1.length - 1].close : null;
    return { sym, price, v: d.rb && price ? Rebound.verdict(Object.assign({}, d.rb, { now: Rebound.chance(d.rb.f, price) }), price, true) : null };
  }
  const activeOrder = sym => Orders.active(prefs.orders[sym], prefs.allIn ? App.SYMBOLS.flatMap(q => App.held(q)) : App.held(sym), prefs.journal.filter(x => x.sym === sym));
  /** L'ordre posé sur OKX pour cette crypto, et ce qu'il faut en faire (orders.js). null : aucun. target : prix que l'app poserait maintenant. */
  function orderState(sym, price, target, mine) {
    const o = activeOrder(sym), d = Feed.get(sym);
    if (!o || !d.rb || !(price > 0)) return null;
    const need = mine.length ? Rebound.NEXT : Rebound.need(App.cfg(), sym), cap = mine.length ? Math.min(...mine.map(x => x.entry)) * (1 - App.cfg().stepPct / 100) : 0;
    return Object.assign({ price: o.price }, Orders.check(o, { rb: d.rb, need, target, cap, fall: prefs.allIn ? d.rb.fall : null, h1: d.h1, usdc: d.usdc, price, now: Date.now() / 1000 }));
  }
  /** Note l'ordre (prix > 0) ou l'efface (0). ALL IN : un seul ordre pour les deux cryptos. */
  function setOrder(price) {
    const now = Math.floor(Date.now() / 1000), d = Feed.get(prefs.symbol), k = d.h1 && d.h1[d.h1.length - 1];
    if (prefs.allIn && price) for (const q of App.SYMBOLS) if (q !== prefs.symbol && activeOrder(q)) prefs.orders[q] = Orders.cancel(now);
    prefs.orders[prefs.symbol] = price ? Orders.place(price, now, k ? k.low : NaN) : Orders.cancel(now);
    App.save(); render();
  }
  const chanceAt = p => { const rb = Feed.get(prefs.symbol).rb, now = ChartView.price(); return rb && p > 0 && now && p <= now * 1.0005 ? Rebound.chance(rb.f, p) : null; };

  /** Lignes du graphique : zone / prochain achat, achats suivants, paliers détenus et leur vente. */
  function lines() {
    if (!shown || !shown.verdict) return [];
    const out = [], o = shown.order, stay = o && (o.state === 'keep' || o.state === 'hit');
    if (o) out.push({ kind: 'buy', main: stay, price: o.price, label: t('ln.order', { c: Math.floor(o.chance) }) });
    for (const s of shown.slots) {
      if (stay && s.next) continue; // l'ordre est bon : inutile d'afficher un deuxième prix à côté
      if (s.kind === 'held') { out.push({ kind: 'held', price: s.entry, label: s.n && !prefs.allIn ? t('ln.held', { n: s.n }) : t('ln.free') }, { kind: 'sell', price: s.sell, label: s.live && s.live.sell ? t('ln.sellC', { c: Math.floor(s.live.sell) }) : t('ln.sell') }); } else if (s.next && !s.wait) out.push({ kind: 'buy', main: true, price: s.buy, label: s.start ? t('ln.zone', { c: Math.floor(shown.verdict.chance) }) : t('ln.buy', { n: s.n }) });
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

  /** Dernier jour où le prix était aussi bas que p (rien s'il n'y a pas 24 h, ou s'il y a plus d'un mois) : une zone basse n'est pas forcément loin. */
  function seen(p) {
    const k = (Feed.get(prefs.symbol).h1 || []).findLast(x => x.low <= p);
    return k && Date.now() / 1000 - k.time > 86400 ? t('v.seen', { j: new Date(k.time * 1000).toLocaleDateString(I18n.locale(), { day: 'numeric', month: 'long' }) }) : '';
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
    const o = s.order && orderText(s, s.order);
    if (o) return o;
    if (s.other && v.kind !== 'buy' && !s.other.move) return ['hold', t('v.other', { c: App.coin(s.other.sym), p: App.exact(s.other.o.price, s.other.sym) }), t('v.otherSub', { c: App.coin(s.other.sym) })];
    if (v.kind === 'fall') return ['wait', t('v.fall'), t('v.fallSub', { p: App.price(v.low), d: App.date(v.time), u: App.date(v.until) })];
    const c = Math.floor(v.chance);
    if (v.kind === 'buy') return ['buy', t('v.buy'), t('v.buySub', { c })];
    if (v.kind === 'order') {
      const maybe = s.rb.now >= MAYBE, d = App.num(v.dist / (1 + v.dist / 100), 1); // ALL IN : jamais d'achat sous la zone, le capital resterait bloqué (docs/memoire.md §51)
      return ['order', t(maybe && !prefs.allIn ? 'v.maybe' : v.near ? 'v.near' : 'v.order', { p: App.price(v.price) }), t('v.orderSub', { d, s: seen(v.price) }) + (s.other ? ' ' + t('v.oFirst', { c: App.coin(s.other.sym), p: App.exact(s.other.o.price, s.other.sym) }) : '') + (maybe && prefs.allIn ? ' ' + t('v.allInWait', { m: App.need() }) : '')];
    }
    return ['wait', t('v.wait'), t('v.waitSub', { c: Math.floor(s.rb.best.chance), m: App.need() })];
  }
  /** Verdict quand un ordre est posé. null : le prix est dans la zone, le verdict « achetez maintenant » passe devant. */
  function orderText(s, o) {
    const p = App.exact(o.price), n = o.target ? App.exact(Market.limitOrder(prefs.symbol, 'buy', o.target, 1).price) : '', c = Math.floor(o.chance), v = s.verdict;
    if (o.state === 'hit') return ['buy', t('v.oHit', { p }), t('v.oHitSub', { d: App.date(o.time) })];
    if (v.kind === 'buy') return null;
    if (s.better) { const c2 = App.coin(s.better.sym), d2 = far(s.better.v); return ['order', t('v.oSwitch', { c: c2 }), t(d2 > 0 ? 'v.oSwitchSub' : 'v.oSwitchNow', { p, c: c2, a: App.coin(), d: App.num(d2 / (1 + d2 / 100), 1) })]; }
    if (o.state === 'keep') return ['order', t('v.oKeep', { p }), t('v.oKeepSub', { c, d: App.num((1 - o.price / s.price) * 100, 1) })];
    if (o.state === 'up') return ['order', t('v.oUp', { n }), t('v.oUpSub', { p })];
    if (o.state === 'down') return ['order', t('v.oDown', { n }), t('v.oDownSub', { p, c })];
    return ['wait', t('v.oCancel', { p }), v.kind === 'fall' ? t('v.fallSub', { p: App.price(v.low), d: App.date(v.time), u: App.date(v.until) }) : t('v.oCancelSub', { c })];
  }
  /** ALL IN, une seule position : passer sur l'autre crypto si l'argent, l'ordre ou la zone la plus proche y est. → [crypto, texte] ou null. */
  function nearer(s) {
    if (!prefs.allIn || s.held.length) return null;
    const { sym, price: p, v } = s.across || across(), c = App.coin(sym), buy = s.verdict && s.verdict.kind === 'buy';
    if (s.other && buy) return [sym, t('ai.swap', { c })];
    if (s.away || s.other || s.better) return [sym, t('ai.see', { c })];
    if (s.order || !v || (v.kind !== 'order' && v.kind !== 'buy') || !s.verdict || buy || (s.verdict.kind === 'order' && s.verdict.dist < v.dist + 0.5)) return null; // presque à égalité : inutile de changer
    return [sym, v.kind === 'buy' ? t('ai.otherBuy', { c }) : t('ai.other', { c, d: App.pct((v.price / p - 1) * 100) })];
  }

  /** Position en cours : la chance de vendre, celle de repasser d'abord par l'achat, et jusqu'où ça peut bouger des deux côtés. */
  function renderHold(s) {
    const box = $('hold'), mine = s.slots.filter(q => q.kind === 'held' && q.live && q.live.sell), x = mine[0];
    box.textContent = ''; box.hidden = !x || !s.live;
    if (box.hidden) return;
    const row = (id, title, c, cls) => {
      const d = el('div', 'way' + cls), h = el('p', 'duo'), m = el('div', 'meter'); d.id = id;
      h.append(el('span', '', title), el('b', '', Math.floor(c) + App.per())); m.innerHTML = `<i style="width:${Math.floor(c)}%"></i>`;
      d.append(h, m); box.append(d);
    };
    if (s.held.length === 1) { // plusieurs paliers : chacun a déjà sa chance sous son prix
      row('ho-sell', t('ho.sell'), x.live.sell, ' ok');
      if (x.live.back != null) row('ho-back', t('ho.back'), x.live.back, '');
    }
    const u = Direct.far(s.live, 50, 24, 1), d = Direct.far(s.live, 50, 24, -1);
    if (u && d) { const p = el('p', 'fine', t('ho.range', { u: App.price(u), d: App.price(d) })); p.id = 'ho-range'; box.append(p); }
  }

  /** « J'achète maintenant ou j'attends ? » : la chance de chaque choix, le risque d'être bloqué, et celui de louper la hausse. */
  function renderChoice(s) {
    const box = $('choice'), v = s.verdict;
    box.textContent = ''; box.hidden = !v || !s.live || !!s.mine.length || !!s.away;
    if (box.hidden) return;
    const need = App.need(), row = (title, chance, sub, id) => {
      const d = el('div', 'way' + (chance >= need ? ' ok' : '')), h = el('p', 'duo'), m = el('div', 'meter'); d.id = id;
      h.append(el('span', '', title), el('b', '', Math.floor(chance) + App.per()));
      m.innerHTML = `<i style="width:${Math.floor(chance)}%"></i><u style="left:${need}%"></u>`;
      d.append(h, m, el('p', 'fine', sub)); box.append(d);
    };
    const stuck = c => t('ci.stuck', { b: Math.round(Rebound.stuck(c)) });
    box.append(el('h2', '', t('ci.title')), el('p', 'fine', t('ci.lead')));
    row(t('ci.now'), s.rb.now, stuck(s.rb.now), 'ci-now');
    const dn = el('p', 'duo down'); dn.id = 'ci-down'; // l'autre côté : la chance de voir le prix 2 % plus bas, dans le même délai
    dn.append(el('span', '', t('ci.down')), el('b', '', Math.floor(Direct.reach(s.live, s.price * 0.98, 72)) + App.per()));
    $('ci-now').insertBefore(dn, $('ci-now').lastChild);
    $('ci-now').lastChild.textContent = t('ci.both') + ' ' + stuck(s.rb.now);
    if (v.kind !== 'order') return;
    const reach = T => { const c = Direct.reach(s.live, v.price, T); return c < 1 ? t('fc.lt') : Math.round(c); };
    row(t('ci.wait', { p: App.price(v.price) }), v.chance, t('ci.reach', { a: reach(24), b: reach(72), c: reach(168) }) + ' ' + stuck(v.chance), 'ci-wait');
  }

  function copyBtn(label, value, raw) {
    const b = el('button', 'copy'); b.type = 'button'; b.dataset.copy = raw;
    b.append(el('span', 'k', label), el('b', '', value), el('span', 'ok', t('copied')));
    return b;
  }

  const btn = (cls, txt, act, val) => { const b = el('button', cls, txt); b.type = 'button'; b.dataset.act = act; if (val) b.dataset.val = val; return b; };
  function renderOrder(s) {
    const box = $('order'), nx = s.slots.find(x => x.next), u = part(), o = s.order, c = App.cfg(), now = s.verdict && s.verdict.kind === 'buy' && !s.mine.length;
    box.hidden = !s.price || !!s.away || (!o && (!nx || nx.wait || (!!s.other && !s.other.move && !now)));
    box.textContent = '';
    if (box.hidden) return;
    // le prix dont parle la carte : l'ordre déjà posé s'il est bon, sinon celui où le mettre
    const st = o ? (now && o.state !== 'hit' ? 'now' : s.better ? 'cancel' : o.state) : null, stay = st === 'keep' || st === 'hit' || st === 'cancel', want = stay ? o.price : nx.buy, x = Market.limitOrder(prefs.symbol, 'buy', want, u || 1), price = stay ? o.price : x.price;
    box.append(el('h2', '', o && st !== 'now' ? t(stay ? 'or.mine' : 'or.move', { c: App.coin() }) : t(want >= s.price ? 'or.now' : nx.start ? 'or.title' : 'or.next', { n: nx.n, c: App.coin() })));
    const row = el('div', 'copies');
    row.append(copyBtn(t(st === 'up' || st === 'down' ? 'or.newPrice' : 'or.price'), App.exact(price), String(price)));
    if (u && st !== 'cancel') row.append(copyBtn(t('or.qty', { c: App.coin() }), App.num(x.qty, prefs.symbol === 'BTCUSDT' ? 5 : 4), String(x.qty)));
    box.append(row);
    if (st === 'now') box.append(el('p', 'then', t('or.swap', { p: App.exact(o.price) })));
    if (st !== 'cancel') box.append(el('p', 'then', t('or.then', { p: App.exact(Ladder.sellPrice(c, price)), e: App.eur(Ladder.buyEur(c) * c.gainPct / 100), a: App.eur(Ladder.buyEur(c), false) })));
    const acts = el('div', 'acts'), bought = cls => btn(cls, t('or.bought'), 'buy', price);
    if (!o) acts.append(...(want >= s.price ? [bought('line')] : [btn('line', t('or.placed'), 'place', price), bought('line')]));
    else if (st === 'hit' || st === 'now') acts.append(bought('primary'), ...(st === 'hit' ? [btn('line', t('or.notYet'), 'again')] : []));
    else if (st === 'keep') acts.append(bought('line'));
    else if (st === 'cancel') acts.append(btn('primary', t('or.gone'), 'cancel'));
    else acts.append(btn('primary', t('or.moved', { p: App.exact(price) }), 'place', price), bought('line'));
    box.append(acts);
    if (o) { const l = el('div', 'links'); if (st !== 'cancel') l.append(btn('text', t('or.edit'), 'edit')); if (st !== 'cancel') l.append(btn('text', t('or.gone'), 'cancel')); if (l.children.length) box.append(l); }
  }

  function renderSteps(s) {
    const ol = $('steps'), r = App.rate(), c = App.cfg(), many = s.held.length > 1, first = s.held.length ? $('ladder') : $('order'), then = s.held.length ? $('order') : $('ladder');
    if (first.nextElementSibling !== then) first.after(then); // la position d'abord dès qu'il y en a une
    $('st-title').textContent = t(prefs.allIn ? 'st.mine' : 'st.title');
    $('ladder').hidden = !s.slots.length || !s.price || (!!prefs.allIn && !s.held.length); // ALL IN : la carte de l'ordre dit déjà tout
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
      if (many && x.live && x.live.sell) {
        const c = Math.floor(x.live.sell), w = el('div', 'live'), m = el('div', 'meter'), i = el('i'); i.style.width = c + '%'; m.append(i);
        w.append(m, el('p', '', t('st.live', { c }) + (x.live.back == null ? '' : ' ' + t('st.back', { c: Math.floor(x.live.back) }))));
        li.append(w);
      }
      ol.append(li);
    }
  }

  function render() {
    const s = shown = state();
    const [cls, title, sub] = verdictText(s);
    $('verdict').className = 'verdict ' + cls;
    $('v-title').textContent = title; $('v-sub').textContent = sub; $('v-sub').hidden = !sub;
    $('allin').setAttribute('aria-checked', String(!!prefs.allIn));
    const go = nearer(s);
    $('nearer').hidden = !go; $('nearer').textContent = go ? go[1] : ''; $('nearer').dataset.sym = go ? go[0] : '';
    $('add-pos').hidden = !!s.away;
    renderHold(s); renderChoice(s); renderOrder(s); renderSteps(s);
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
    $('price-sub').textContent = [r ? App.num(p * r, p * r >= 1000 ? 0 : 2) + '\u00a0€' : null].filter(Boolean).join('');
    $('chg').textContent = chg == null ? '' : t('p.d24', { p: App.pct(chg) });
    $('chg').className = chg > 0 ? 'up' : chg < 0 ? 'down' : '';
    document.title = `${App.price(p)} ${App.coin()}`;
    Feed.follow(prefs.symbol, p);
    const s = state(), k = [prefs.symbol, I18n.getLang(), s.rb && s.rb.f.time, s.rb && s.rb.f.open, s.rb && Math.floor(s.rb.now), s.verdict && [s.verdict.kind, Math.floor(s.verdict.chance), (s.verdict.dist || 0).toFixed(1)], s.held.length, s.verdict && s.verdict.kind === 'buy' ? App.price(p) : '', s.order && [s.order.state, s.order.price, Math.floor(s.order.chance), s.order.state === 'keep' ? '' : s.order.target], s.other && [s.other.o.price, s.other.move], s.better && [s.better.sym, far(s.better.v).toFixed(1)], s.slots.map(x => x.kind === 'held' && p >= x.sell).join(), s.held.map(x => Math.round(Ladder.pnl(App.cfg(), x, p).usdt)).join(), s.slots.map(x => x.live && x.live.sell && [Math.floor(x.live.sell), x.live.back == null ? '' : Math.floor(x.live.back)].join('/')).join(), !!r].join('|');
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
  /** La vente en cours de saisie, comme le Journal la gardera. */
  const sale = price => { const x = form.x, now = Math.floor(Date.now() / 1000); return { sym: prefs.symbol, entry: x.entry, exit: price, amount: x.amountUsdt, buyTime: x.time || now, sellTime: now }; };
  /** Capital (€) une fois le gain de cette vente ajouté : l'achat suivant le remet en jeu. */
  const grown = price => Ladder.normalize({ totalEur: Math.round(prefs.capital + Journal.fromMine([Object.assign({ id: 'x', feePct: Ladder.DEFAULTS.feePct, eurRate: App.rate() }, sale(price))])[0].pnlEur) }).totalEur;
  /** Prix de vente à poser, dès que le prix d'achat est tapé. */
  function preview() {
    const f = $('trade-form'), p = App.readNumber(f.elements.price.value), a = usdc(), r = App.rate(), c = App.cfg(), box = $('f-sell');
    box.hidden = form.mode === 'sell' || !(p > 0);
    const next = form.mode === 'sell' && p > 0 ? grown(p) : 0;
    $('f-grow').hidden = !next || next === prefs.capital;
    if (next) $('f-grow-text').textContent = t('f.grow', { a: App.eur(prefs.capital, false), b: App.eur(next, false) });
    if (!box.hidden) box.textContent = t(a > 0 && r ? 'f.sellAt' : 'f.sellOnly', { p: App.exact(Ladder.sellPrice(c, p)), e: a > 0 && r ? App.eur(a * r * c.gainPct / 100) : '' });
  }
  function setUnit(u) {
    const f = $('trade-form'), a = App.readNumber(f.elements.amount.value), r = App.rate();
    if (u !== unit && a > 0 && r) f.elements.amount.value = String(+(u === 'EUR' ? a * r : a / r).toFixed(2));
    unit = u; App.setSeg($('f-unit'), unit); preview();
  }
  function open(mode, x) {
    form = { mode, x };
    const f = $('trade-form'), buy = mode !== 'sell', add = mode === 'add', ord = mode === 'order', r = App.rate(); // buy : l'ordre proposé est passé ; add : position saisie à la main ; order : prix de l'ordre posé
    $('trade-title').textContent = t(ord ? 'f.order' : add ? 'pos.title' : buy ? 'f.buy' : 'f.sell', { c: App.coin() });
    f.elements.price.value = add ? '' : String(+(buy ? x : Ladder.sellPrice(App.cfg(), x.entry)).toFixed(2));
    f.elements.time.value = f.elements.time.max = localTime(new Date());
    $('f-time').hidden = !add; $('f-price').textContent = t(ord ? 'or.price' : buy ? 'sp.buyPrice' : 'sell.price');
    $('f-amount').hidden = !buy || ord;
    unit = r ? 'USDC' : 'EUR'; App.setSeg($('f-unit'), unit);
    f.elements.amount.value = add ? '' : String(Math.round(Ladder.buyEur(App.cfg()) / (r || 1)));
    preview();
    $('f-delete').hidden = buy; f.elements.grow.checked = prefs.grow !== false;
    $('f-error').hidden = true;
    $('trade').showModal();
  }
  function submit(e) {
    e.preventDefault();
    const f = $('trade-form'), price = App.readNumber(f.elements.price.value), sell = form.mode === 'sell', now = Math.floor(Date.now() / 1000);
    let grow = 0;
    const fail = k => { $('f-error').textContent = t(k); $('f-error').hidden = false; };
    if (!(price > 0) || (!sell && form.mode !== 'order' && !(App.readNumber(f.elements.amount.value) > 0))) return fail('f.invalid');
    if (form.mode === 'order') { setOrder(price); $('trade').close(); return; }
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
      grow = $('f-grow').hidden ? 0 : grown(price); prefs.grow = f.elements.grow.checked;
      JournalView.addTrade(Object.assign(sale(price),
        x.chance == null ? {} : { chance: x.chance }, x.calc ? { calc: true } : {}, x.hit == null ? {} : { hit: x.hit }));
      remove(x.id);
      if (grow && prefs.grow) prefs.capital = grow; else grow = 0;
    }
    done();
    if (grow) App.emit('capital');
  }
  function remove(id) { prefs.held[prefs.symbol] = App.held().filter(x => x.id !== id); }
  function done() { App.save(); $('trade').close(); render(); App.emit('journal'); }

  window.HomeView = { state, lines, chanceAt, render, part, setOrder };

  async function eur() {
    try { prefs.eur = { rate: await Market.fetchTicker('USDC-EUR'), time: Date.now() }; App.save(); key = ''; onPrice(ChartView.price()); App.emit('eur'); } catch (e) { /* dernier taux connu gardé */ }
  }
  const all = () => { if (!$('price')) return; key = ''; onPrice(ChartView.price()); render(); };

  App.on('start', () => {
    eur(); setInterval(eur, 600e3);
    $('to-widget').addEventListener('click', e => App.copy(t('st.widgetMsg') + '\n' + JSON.stringify(Ladder.widget(prefs.held, Date.now())), e.currentTarget));
    document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) App.copy(b.dataset.copy, b); });
    $('order').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'), o = b && activeOrder(prefs.symbol);
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'buy') open('buy', +b.dataset.val);
      else if (act === 'place') setOrder(+b.dataset.val);
      else if (act === 'cancel') { const to = shown && shown.better; setOrder(0); if (to) { App.setSymbol(to.sym); window.scrollTo({ top: 0 }); } } // la suite se passe sur l'autre crypto
      else if (act === 'edit') open('order', o ? o.price : 0);
      else if (act === 'again' && o) setOrder(o.price); // pas encore passé : on repart de maintenant
    });
    $('steps').addEventListener('click', e => { const b = e.target.closest('[data-sell]'); if (b) open('sell', App.held().find(x => x.id === b.dataset.sell)); });
    $('trade-form').addEventListener('submit', submit);
    $('trade-form').addEventListener('input', () => { $('f-error').hidden = true; preview(); });
    $('f-unit').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setUnit(b.dataset.v); });
    $('add-pos').addEventListener('click', () => open('add'));
    $('allin').addEventListener('click', () => { prefs.allIn = !prefs.allIn; App.save(); App.emit('capital'); });
    $('f-delete').addEventListener('click', () => { if (!window.confirm(t('f.confirmDelete'))) return; remove(form.x.id); done(); });
    $('nearer').addEventListener('click', e => { App.setSymbol(e.currentTarget.dataset.sym); window.scrollTo({ top: 0 }); });
    render();
  });
  App.on('price', onPrice);
  App.on('feed', sym => { if (sym !== prefs.symbol) return prefs.allIn && render(); all(); });
  App.on('symbol', () => { prev = null; key = ''; $('price').textContent = '—'; $('price-sub').textContent = ''; $('chg').textContent = ''; render(); });
  App.on('capital', all);
  App.on('theme', all);
  I18n.onChange(all);
})();
