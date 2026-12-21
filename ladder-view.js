/*
 * Panneau Paliers (onglet Marché) : 3 achats en cascade sous le plus haut 24 h, chacun revendu à son propre +2 % net
 * (le plus haut à +5 %, hors cycle dès qu'il dépasse +2 %).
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
    // v19 (docs/memoire.md §15) : P1 +5 % fait moins bien hors échantillon → retour à +2 % ; filtre score ≥ 80 % par défaut
    if (!prefs.ladder.v19) {
      if (prefs.ladder.cfg.topGainPct === 5) prefs.ladder.cfg = Ladder.normalize(Object.assign({}, prefs.ladder.cfg, { topGainPct: prefs.ladder.cfg.gainPct }));
      if (prefs.ladder.scoreMin == null) prefs.ladder.scoreMin = 80;
      prefs.ladder.v19 = true;
      App.save();
    }
    // v22 (docs/memoire.md §18) : au moins 2 confirmations sur 4 en plus du score ≥ 80 % (sauf réglage différent choisi par l'utilisateur)
    if (prefs.ladder.confMin == null) { prefs.ladder.confMin = prefs.ladder.scoreMin === 80 && !prefs.ladder.struct4h ? 2 : 0; App.save(); }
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
  const feed = {};      // { BTCUSDT: { h1, hTime, daily, dTime } } : données du score d'entrée

  // bougies 1h (agitation 24 h, toutes les 10 min) et 1d (hausse 200 j, toutes les heures)
  async function loadFeed() {
    const sym = prefs.symbol, f = (feed[sym] = feed[sym] || {}), now = Date.now();
    try {
      if (!f.daily || now - f.dTime > 3600e3 || Math.floor(now / 864e5) !== Math.floor(f.dTime / 864e5)) { f.daily = (await Market.fetchCandles(sym, '1d', Phase.DAILY)).slice(0, -1); f.dTime = now; f.phase = undefined; }
      if (!f.h1 || now - f.hTime > 600e3) { f.h1 = await Market.fetchCandles(sym, '1h', 300); f.hTime = now; f.phase = undefined; }
      // Stage, amplitude, momentum, acheteurs (4 confirmations), balayages
      if (f.phase === undefined) { f.phase = Phase.now(f.h1, f.daily); if (sym === prefs.symbol) App.emit('phase'); }
      // structure 4h (indicateur LGS) : 50 jours de bougies 4h terminées
      if (!f.h4 || now - f.h4Time > 600e3) { f.h4 = (await Market.fetchCandles(sym, '4h', 300)).filter(k => (k.time + 14400) * 1000 <= now); f.h4Time = now; f.struct = Structure.last(f.h4); if (sym === prefs.symbol) App.emit('struct'); }
      // profil de volume (veille + 7 jours) : bougies 15 min des 8 derniers jours
      if (!f.m15 || now - f.mTime > 900e3) { f.m15 = await Market.fetchCandles(sym, '15m', 8 * 96 + 8); f.mTime = now; }
      // ETH : le score utilise aussi BTC sur 50 jours (tout le marché crypto suit BTC)
      const b = (feed.BTCUSDT = feed.BTCUSDT || {});
      if (sym !== 'BTCUSDT' && (!b.daily || now - b.dTime > 3600e3)) { b.daily = (await Market.fetchCandles('BTCUSDT', '1d', 215)).slice(0, -1); b.dTime = now; }
    } catch (e) { /* score indisponible : on réessaie au prochain passage */ }
    if (sym === prefs.symbol) render(true);
  }

  // analyse au prix actuel (bouton) : le 1er palier suit le prix en direct ; repositionné quand le prix bouge de 0,1 %
  let anchor = null;
  const liveOn = () => !!(prefs.ladder && prefs.ladder.live);
  function liveAnchor(price) {
    if (price == null) return anchor;
    if (anchor == null || Math.abs(price / anchor - 1) >= 0.001) anchor = price;
    return anchor;
  }

  function compute() {
    const st = window.ChartView ? ChartView.state() : { price: null, candles: [] };
    const ref = Ladder.high24(st.candles);
    const baseSlots = Ladder.plan(cfg(), ref, held(), st.price).slots;
    const baseZone = Ladder.entryZone(cfg(), baseSlots);
    // bouton actif et aucun cycle en cours : le 1er palier se met sur le prix en direct
    const canLive = !!(baseZone && baseZone.start && st.price != null);
    const live = liveOn() && canLive;
    const slots = live ? Ladder.plan(cfg(), Ladder.liveRef(cfg(), liveAnchor(st.price)), held(), st.price).slots : baseSlots;
    if (!live) anchor = null;
    const zone = live ? Ladder.entryZone(cfg(), slots) : baseZone;
    const fd = feed[prefs.symbol];
    const bd = feed.BTCUSDT && feed.BTCUSDT.daily;
    const f = fd && st.price != null && (prefs.symbol === 'BTCUSDT' || bd) ? Ladder.features(fd.h1, fd.daily, st.price, prefs.symbol === 'BTCUSDT' ? null : bd) : null;
    const score = f && zone ? Ladder.entryScore(cfg(), f) : null;
    const vp = fd && fd.m15 ? VolProfile.context(fd.m15, Date.now() / 1000) : null;
    const rt = vp && zone ? VolProfile.route(vp, zone.top, Ladder.sellPrice(cfg(), zone.top)) : null;
    return { price: st.price, ref, slots, zone, f, score, vp, rt, live, canLive, base: { slots: baseSlots, zone: baseZone } };
  }

  // zone surlignée sur le graphique : prochain palier à acheter, couleur selon le score
  function zone() {
    if (!current || !current.zone) return null;
    const s = current.score;
    return Object.assign({}, current.zone, { color: s ? Ladder.scoreColor(s.prob, App.colors().chart.score) : null, label: 'P' + current.zone.n + (s ? ` · ${Ladder.scoreShown(s.prob, current.zone.start ? gate() : 0)} %` : '') });
  }

  // pourquoi ce moment est bon ou non : chaque variable du score, plus le contexte
  function reasons(f, c, rt, vp) {
    const g = n1(c.gainPct), out = [];
    const v = { v: App.num(f.vol24, 2), g };
    out.push(f.vol24 >= 0.79 ? ['pos', t('ld.why.volHigh', v)] : f.vol24 <= 0.6 ? ['neg', t('ld.why.volLow', v)] : ['neu', t('ld.why.volMid', v)]);
    const tr = { p: App.pct(f.tr200, 0) };
    out.push(f.tr200 >= 47 ? ['neg', t('ld.why.trHigh', tr)] : f.tr200 <= 3 ? ['pos', t('ld.why.trLow', tr)] : ['neu', t('ld.why.trMid', tr)]);
    // risque de crash : un marché endormi depuis 30 jours précède souvent les décrochages (cycles bloqués 3 fois plus souvent)
    const vd = { v: App.num(f.vold, 1) };
    out.push(f.vold < 2.45 ? ['neg', t('ld.why.voldLow', vd)] : f.vold >= 3.05 ? ['pos', t('ld.why.voldHigh', vd)] : ['neu', t('ld.why.voldMid', vd)]);
    out.push(f.tr50 < 0 ? ['warn', t('ld.why.bgDown', { p: App.pct(f.tr50, 0) })] : ['neu', t('ld.why.bgUp', { p: App.pct(f.tr50, 0) })]);
    if (prefs.symbol !== 'BTCUSDT') out.push(f.btc50 < 0 ? ['warn', t('ld.why.btcDown', { p: App.pct(f.btc50, 0) })] : ['neu', t('ld.why.btcUp', { p: App.pct(f.btc50, 0) })]);
    // profil de volume : un POC sur la route ralentit la revente, une zone creuse l'accélère (mesuré sur 1 751 cycles)
    if (rt) {
      if (rt.pocDay || rt.pocWeek) out.push(['warn', t('ld.why.poc', { w: t(rt.pocDay ? 'ld.why.pocDay' : 'ld.why.pocWeek'), p: App.price(rt.pocDay ? vp.day.poc : vp.week.poc) })]);
      else if (rt.dayRoute < 0.3) out.push(['pos', t('ld.why.routeEmpty')]);
      else out.push(['neu', t('ld.why.routeFull')]);
    } else out.push(['neu', t('ld.why.dd30', { p: App.pct(f.dd30, 1) })]);
    return out;
  }

  function renderScore(x) {
    const box = $('ld-score'), c = cfg();
    if (!x.zone) { box.hidden = false; box.textContent = t('ld.allHeld'); box.removeAttribute('style'); box.className = 'ld-score none'; return; }
    if (!x.score) { box.hidden = false; box.textContent = t('ld.scoreLoading'); box.removeAttribute('style'); box.className = 'ld-score none'; return; }
    const p = x.score.prob, col = Ladder.scoreColor(p, App.colors().chart.score), band = Ladder.scoreBand(p);
    box.hidden = false;
    box.className = 'ld-score';
    box.style.borderColor = col;
    box.style.background = col + '1f';
    box.textContent = '';
    const head = document.createElement('div'); head.className = 'ld-score-head';
    const pct = document.createElement('b'); pct.className = 'ld-score-pct'; pct.style.color = col; pct.textContent = `${Ladder.scoreShown(p, x.zone.start ? (prefs.ladder && prefs.ladder.scoreMin) || 0 : 0)} %`;
    const lab = document.createElement('span'); lab.textContent = x.live ? t('ld.scoreLive') : t('ld.scoreLabel', { n: x.zone.n });
    head.append(pct, lab);
    const meter = document.createElement('div'); meter.className = 'ld-meter';
    const mk = document.createElement('i'); mk.style.left = `${Math.min(100, Math.max(0, p))}%`; meter.appendChild(mk);
    const verdict = document.createElement('p'); verdict.className = 'ld-verdict';
    verdict.textContent = !x.zone.start ? t('ld.verdict.next', { n: x.zone.n }) : t('ld.verdict.' + band.key, { n: x.zone.n });
    // filtre de la strategy : score minimum pour lancer un cycle
    const gate = (prefs.ladder && prefs.ladder.scoreMin) || 0;
    if (gate && x.zone.start) verdict.textContent += ' ' + t(p >= gate ? 'ld.gateOk' : 'ld.gate', { m: gate });
    const sx = struct();
    if (structGate() && x.zone.start && sx) verdict.textContent += ' ' + t(sx.dir === 1 ? 'ld.structOk' : 'ld.structWait');
    const ph = phase();
    if (confMin() && x.zone.start && ph) verdict.textContent += ' ' + t(ph.points >= confMin() ? 'ld.confOk' : 'ld.confWait', { n: ph.points, m: confMin() });
    const crash = document.createElement('p'); crash.className = 'ld-crash' + (band.crash >= 10 ? ' hi' : '');
    crash.textContent = t('ld.crash', { c: band.crash, f: band.full3 });
    const ul = document.createElement('ul'); ul.className = 'ld-why';
    for (const [cls, txt] of reasons(x.f, c, x.rt, x.vp)) { const li = document.createElement('li'); li.className = 'why-' + cls; li.textContent = txt; ul.appendChild(li); }
    const def = document.createElement('p'); def.className = 'fine';
    const avg = (band.avg30 > 0 ? '+' : band.avg30 < 0 ? '−' : '') + App.num(Math.abs(band.avg30), 0) + ' €';
    def.textContent = t('ld.scoreDef', { g: n1(c.gainPct) }) + ' ' + t('ld.band', { lo: band.lo, hi: band.hi, real: band.real, d: App.num(band.medianDays, 1), r30: band.real30, avg });
    box.append(head, meter, verdict, crash, ul, def);
  }

  // lignes du graphique : achats prévus (pointillés) ; paliers achetés : prix d'achat et revente
  function lines(c) {
    if (!current) return [];
    const out = [];
    for (const s of current.slots) {
      // achats proposés par l'app : vert ; vos paliers achetés : bleu électrique
      if (s.kind === 'buy') out.push({ price: s.buy, color: c.app || c.accent, title: 'P' + s.n, style: 1 });
      else {
        out.push({ price: s.entry, color: c.mine || c.ink, title: 'P' + s.n, style: 0 });
        out.push({ price: s.sell, color: c.up, title: 'P' + s.n + ' ↗', style: 1 });
      }
    }
    return out;
  }

  let scoreKey = '';
  function render(force) {
    const view = $('ld');
    if (!view) return;
    const x = compute();
    const c = cfg(), r = eurRate();
    const slotsSig = JSON.stringify(x.slots.map(s => [s.kind, s.entry || s.buy, !!s.runner, !!s.top]));
    const linesChanged = !current || JSON.stringify(current.slots.map(s => [s.kind, s.entry || s.buy, !!s.runner, !!s.top])) !== slotsSig;
    current = x;
    if (linesChanged) App.emit('ladder');
    alerts(x);
    // structure (reconstruite seulement si les paliers changent : les boutons ne bougent pas sous le doigt)
    const k = JSON.stringify([I18n.getLang(), prefs.symbol, c, r && r.toFixed(4), x.ref, slotsSig, x.live, x.canLive]);
    if (force || k !== key) { key = k; build(x, c); }
    // score : reconstruit si le % arrondi ou une explication change
    const sk = JSON.stringify([I18n.getLang(), k, x.live, x.score && Math.round(x.score.prob), x.f && [x.f.vol24.toFixed(2), Math.round(x.f.tr200), Math.round(x.f.tr50), x.f.dd30.toFixed(1), x.f.vold.toFixed(1), Math.round(x.f.btc50)], held().length, x.rt && [x.rt.pocDay, x.rt.pocWeek, x.rt.dayRoute < 0.3], confMin(), phase() && phase().points]);
    if (force || sk !== scoreKey) { scoreKey = sk; renderScore(x); }
    live(x, c, r);
    App.emit('ladderState');
  }

  function build(x, c) {
    $('ld-sum').textContent = t('ld.sum', { n: c.parts, a: App.num(Ladder.trancheEur(c), 0) });
    $('ld-ref').textContent = x.live
      ? t('ld.liveRef', { p: App.price(x.zone.top), b: App.price(x.zone.bottom), s: n1(c.stepPct) })
      : x.ref ? t(c.topGainPct > c.gainPct ? 'ld.refTop' : 'ld.ref', { h: App.price(x.ref), s: n1(c.stepPct), g: n1(c.gainPct), tg: n1(c.topGainPct) }) : t('state.loading');
    const lb = $('ld-live');
    lb.setAttribute('aria-pressed', String(x.live));
    lb.textContent = t(x.live ? 'ld.liveOn' : 'ld.liveOff');
    lb.disabled = !x.canLive && !x.live;
    $('ld-live-note').textContent = !x.canLive && liveOn() && x.base.zone ? t('ld.liveBusy') : '';
    $('ld-live-note').hidden = !$('ld-live-note').textContent;
    const ol = $('ld-list');
    ol.textContent = '';
    let firstBuy = true;
    for (const s of x.slots) {
      const li = document.createElement('li');
      li.className = 'ld-slot ' + s.kind;
      li.dataset.n = String(s.n);
      const head = document.createElement('div');
      head.className = 'ld-head';
      const badge = document.createElement('span'); badge.className = 'rank'; badge.textContent = String(s.n);
      const title = document.createElement('b');
      const right = document.createElement('span'); right.className = 'pill';
      title.textContent = s.kind === 'buy' ? t('ld.buyAt', { p: App.price(s.buy) }) : t('ld.heldAt', { p: App.price(s.entry), d: App.date(s.tranche.time) });
      head.append(badge, title, right);
      li.appendChild(head);
      const meta = document.createElement('p');
      meta.className = 'meta';
      meta.textContent = t('ld.sellAt', { p: App.price(s.sell), g: n1(s.gain) });
      li.appendChild(meta);
      // palier le plus haut : vise plus loin ; au-dessus de +2 % il ne bloque plus le cycle
      if (s.top) {
        const tp = document.createElement('p');
        tp.className = 'meta ld-top' + (s.runner ? ' on' : '');
        tp.textContent = t(s.runner ? 'ld.runner' : 'ld.top', { g: n1(c.gainPct), tg: n1(c.topGainPct) });
        li.appendChild(tp);
      }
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

  // valeurs qui suivent le prix : écart / « prix atteint » des achats, P&L des paliers achetés (texte seulement)
  function live(x, c, r) {
    for (const s of x.slots) {
      const pill = document.querySelector(`#ld-list li[data-n="${s.n}"] .ld-head .pill`);
      if (!pill) continue;
      let txt = '', cls = 'pill';
      if (s.kind === 'buy') {
        txt = s.dropPct != null ? App.pct(s.dropPct, 1) : '';
        if (x.price != null && x.price <= s.buy) { txt += ' · ' + t('ld.reached'); cls = 'pill up'; }
      } else if (x.price != null) {
        const pl = Ladder.pnl(c, s.tranche, x.price);
        txt = `${App.pct(pl.pct, 1)} · ${r ? (pl.usdt * r > 0 ? '+' : '') + App.num(pl.usdt * r, 0) + ' €' : App.num(pl.usdt, 0) + ' USDT'}`;
        cls = 'pill ' + (pl.pct > 0 ? 'up' : pl.pct < 0 ? 'down' : '');
      }
      if (pill.textContent !== txt) pill.textContent = txt;
      if (pill.className !== cls) pill.className = cls;
    }
  }

  // ---------- alertes : prix qui atteint un achat prévu ou une revente ----------
  // très bonne zone d'achat (app ouverte ; app fermée : scripts/alerts.js) : score ≥ 80 % (ou le seuil de la strategy)
  // et prix dans la zone du 1er palier ou à moins de 1 %
  const ALERT_STATE = 'zones-alert-state';
  function zoneAlert(x) {
    const z = x.base.zone;
    if (!z || !z.start || !x.score || x.price == null) return;
    const gate = Math.max(Alerts.GREAT, (prefs.ladder && prefs.ladder.scoreMin) || 0);
    if (x.score.prob < gate || x.price > z.top * (1 + Alerts.NEAR / 100)) return;
    if (structGate() && !(feed[prefs.symbol] && feed[prefs.symbol].struct && feed[prefs.symbol].struct.dir === 1)) return; // option prudente
    if (confMin() && !(phase() && phase().points >= confMin())) return; // confirmations manquantes
    let st = {};
    try { st = JSON.parse(localStorage.getItem(ALERT_STATE) || '{}'); } catch (e) { /* vide */ }
    if (!Alerts.shouldSend(st, prefs.symbol, { type: 'zone', level: z.top }, Date.now() / 1000)) return;
    try { localStorage.setItem(ALERT_STATE, JSON.stringify(st)); } catch (e) { /* mémoire */ }
    ChartView.alert(t('ld.alertZone', { sym: App.symbolName(), p: Math.round(x.score.prob) }), t('ld.alertZoneBody', { buy: App.price(z.top), price: App.price(x.price) }));
  }

  function alerts(x) {
    if (prefs.alerts && window.ChartView) zoneAlert(x);
    const p = x.price, prev = prevPrice;
    prevPrice = p;
    if (p == null || prev == null || p === prev) return;
    const now = Date.now() / 1000;
    for (const s of x.base.slots) {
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
      held().push(Ladder.buyTranche(cfg(), uid(), price, u, now, form.slot.top));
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
    f.elements.topgain.value = String(c.topGainPct);
    App.setSeg($('ld-parts'), String(c.parts));
  }
  function saveSettings(e) {
    if (e) e.preventDefault();
    const f = $('ld-set-form');
    const parts = +($('ld-parts').querySelector('[aria-pressed="true"]') || {}).dataset.v || cfg().parts;
    prefs.ladder.cfg = Ladder.normalize({ totalEur: f.elements.total.value, parts, stepPct: f.elements.step.value, gainPct: f.elements.gain.value, feePct: cfg().feePct, topGainPct: f.elements.topgain.value });
    App.save();
    fillSettings();
    render(true);
    App.emit('ladderCfg');
  }

  // détail pour la fiche de la double touche (chart-view.js) : paliers, score, réglages
  const detail = () => current && { zone: current.zone, score: current.score, slots: current.slots, rt: current.rt, cfg: cfg(), eur: eurRate() };
  // carte Décision (decision-view.js) : état courant, seuil de score, ouverture des formulaires
  const gate = () => (prefs.ladder && prefs.ladder.scoreMin) || 0;
  const structGate = () => !!(prefs.ladder && prefs.ladder.struct4h);
  const confMin = () => (prefs.ladder && prefs.ladder.confMin) || 0;
  const phase = () => (feed[prefs.symbol] && feed[prefs.symbol].phase) || null;
  const struct = () => (feed[prefs.symbol] && feed[prefs.symbol].struct) || null;
  const state = () => current && Object.assign({}, current, { gate: gate(), cfg: cfg(), trancheUsdt: trancheUsdt(), struct: struct(), structGate: structGate(), phase: phase(), confMin: confMin() });
  function openFormPublic(mode, n) {
    const fold = $('ld').closest('details');
    if (fold && !fold.open) fold.open = true;
    openForm(mode, n);
  }
  window.LadderView = { phase, h1: () => (feed[prefs.symbol] && feed[prefs.symbol].h1) || null, daily: () => (feed[prefs.symbol] && feed[prefs.symbol].daily) || null, h4: () => (feed[prefs.symbol] && feed[prefs.symbol].h4) || null, profile: () => current && current.vp, lines, zone, detail, state, openForm: openFormPublic };

  App.on('start', () => {
    store();
    fillSettings();
    App.emit('ladderCfg'); // réglages migrés : l'« Active » de l'onglet Strategy suit
    loadFeed();
    setInterval(loadFeed, 300e3);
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
    $('ld-live').addEventListener('click', () => {
      prefs.ladder.live = !liveOn();
      App.save();
      anchor = null;
      // nouvelle analyse : données du score rechargées tout de suite
      const f = feed[prefs.symbol];
      if (f) f.hTime = 0;
      if (prefs.ladder.live) loadFeed();
      key = ''; scoreKey = '';
      render(true);
    });
    $('ld-form').addEventListener('submit', submitForm);
    $('ld-cancel').addEventListener('click', closeForm);
    $('ld-set-form').addEventListener('submit', saveSettings);
    $('ld-parts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; App.setSeg($('ld-parts'), b.dataset.v); saveSettings(); });
  });
  App.on('analysis', () => render(false));
  App.on('symbol', () => { closeForm(); prevPrice = null; current = null; anchor = null; key = ''; scoreKey = ''; loadFeed(); });
  I18n.onChange(() => { key = ''; scoreKey = ''; render(true); });
  App.on('theme', () => { key = ''; scoreKey = ''; render(true); });
  // strategy Paliers choisie dans l'onglet Strategy
  App.on('ladderCfg', () => { if (!$('ld')) return; fillSettings(); key = ''; scoreKey = ''; render(true); });
})();
