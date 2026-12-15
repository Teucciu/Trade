/*
 * Onglet Chart : graphique en direct.
 *  - mode Spot : supports / résistances, zones de stagnation, conseil d'entrée, Ma position, alertes achat / vente ;
 *  - mode Long/Short : Demand / Supply zones, liste et alertes.
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const SECONDS = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  const LIMIT = 1000; // assez de bougies pour l'EMA 200 et 500 bougies d'historique de niveaux

  let chart, series, canvas, ctx;
  let closed = [];        // bougies clôturées (servent à la détection)
  let live = null;        // bougie en cours
  let zones = [];         // Long/Short
  let analysis = null;    // Spot : résultat de Levels.advise
  let alerter = Zones.createAlerter(3600);
  let unsubscribe = null;
  let gen = 0;            // invalide les réponses d'un ancien chargement
  let syncing = false;
  let lastPrice = null;
  let statusCode = 'loading';
  let banner = null;      // L/S : {zone, entering}
  let bannerKey = null;
  let loadedInterval = null;
  let spotPrev = null;    // dernier état Spot (pour n'alerter qu'au changement)
  const spotLastAlert = {};
  let priceLines = [];
  let priceLinesKey = '';

  const isSpot = () => prefs.mode === 'spot';
  const col = () => App.colors().chart;
  const zoneName = z => t(z.type === 'demand' ? 'zone.demand' : 'zone.supply');
  const toBar = k => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close });
  const fmtTick = (tm, type) => {
    const d = new Date(tm * 1000), L = I18n.locale();
    if (type === 0) return String(d.getFullYear());
    if (type === 1) return d.toLocaleString(L, { month: 'short' });
    if (type === 2) return d.toLocaleString(L, { day: 'numeric', month: 'short' });
    return d.toLocaleString(L, { hour: '2-digit', minute: '2-digit' });
  };

  function createChart() {
    chart = LightweightCharts.createChart($('chart'), {
      autoSize: true,
      layout: { fontSize: 12, fontFamily: getComputedStyle(document.body).fontFamily },
      timeScale: { timeVisible: true, rightOffset: 6, tickMarkFormatter: fmtTick },
      crosshair: { mode: 0 },
      handleScale: { axisPressedMouseMove: true },
    });
    series = chart.addCandlestickSeries({ borderVisible: false });
    applyColors();
    applyLocale();
    canvas = $('overlay');
    ctx = canvas.getContext('2d');
    requestAnimationFrame(draw);
  }

  function applyColors() {
    const c = col();
    chart.applyOptions({
      layout: { background: { color: c.bg }, textColor: c.text },
      grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
      rightPriceScale: { borderColor: c.line },
      timeScale: { borderColor: c.line },
      crosshair: { vertLine: { color: c.text, labelBackgroundColor: c.line }, horzLine: { color: c.text, labelBackgroundColor: c.line } },
    });
    series.applyOptions({ upColor: c.up, downColor: c.down, wickUpColor: c.up, wickDownColor: c.down });
    priceLinesKey = ''; updatePriceLines();
  }

  function applyLocale() {
    chart.applyOptions({ localization: { locale: I18n.locale(), priceFormatter: App.price, timeFormatter: tm => App.date(tm) } });
  }

  // ---------- calque : zones (L/S) ou niveaux + stagnations (Spot) ----------
  function draw() {
    requestAnimationFrame(draw);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return; // onglet masqué
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ts = chart.timeScale();
    const paneW = ts.width(), paneH = h - ts.height();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, paneW, paneH); ctx.clip();
    ctx.font = '600 11px -apple-system, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    if (isSpot()) drawSpot(ts, paneW); else drawZones(ts, paneW);
    ctx.restore();
  }

  function band(ts, paneW, fromIndex, top, bottom) {
    const yTop = series.priceToCoordinate(top), yBot = series.priceToCoordinate(bottom);
    let x = ts.logicalToCoordinate(fromIndex);
    if (yTop == null || yBot == null || x == null) return null;
    x = Math.max(0, Math.min(paneW, x));
    return { x, y: Math.min(yTop, yBot), h: Math.max(2, Math.abs(yBot - yTop)) };
  }

  function drawZones(ts, paneW) {
    const c = col();
    for (const z of zones) {
      const b = band(ts, paneW, z.startIndex, z.top, z.bottom);
      if (!b) continue;
      const hex = z.type === 'demand' ? c.up : c.down;
      ctx.fillStyle = Theme.rgba(hex, 0.08 + (z.score / 100) * 0.22);
      ctx.fillRect(b.x, b.y, paneW - b.x, b.h);
      ctx.fillStyle = Theme.rgba(hex, 0.9);
      ctx.fillRect(b.x, z.type === 'demand' ? b.y : b.y + b.h - 1.5, paneW - b.x, 1.5); // bord proche
      const label = `${t(z.type === 'demand' ? 'zone.demandShort' : 'zone.supplyShort')} · ${z.score}`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.max(b.x + 4, paneW - tw - 8), b.y + b.h / 2);
    }
  }

  function drawSpot(ts, paneW) {
    if (!analysis || lastPrice == null) return;
    const c = col();
    // zones de stagnation : rectangles discrets
    ctx.setLineDash([3, 3]);
    for (const bx of analysis.boxes) {
      const b = band(ts, paneW, bx.startIndex, bx.top, bx.bottom);
      const x2 = ts.logicalToCoordinate(bx.endIndex);
      if (!b || x2 == null) continue;
      const wdt = Math.max(2, Math.min(paneW, x2) - b.x);
      ctx.fillStyle = Theme.rgba(c.text, 0.09);
      ctx.fillRect(b.x, b.y, wdt, b.h);
      ctx.strokeStyle = Theme.rgba(c.text, 0.45);
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, wdt - 1, b.h - 1);
    }
    ctx.setLineDash([]);
    // supports (sous le prix) et résistances (au-dessus)
    for (const l of analysis.levels) {
      const support = l.side === 's';
      const hex = support ? c.up : c.down;
      const b = band(ts, paneW, l.firstIndex, l.top, l.bottom);
      if (!b) continue;
      // plus un niveau a été touché, plus il est marqué ; les autres restent légers pour ne pas surcharger
      const strength = Math.min(l.touches, 8) / 8;
      ctx.fillStyle = Theme.rgba(hex, 0.04 + strength * 0.12);
      ctx.fillRect(b.x, b.y, paneW - b.x, b.h);
      ctx.fillStyle = Theme.rgba(hex, 0.35 + strength * 0.5);
      ctx.fillRect(b.x, support ? b.y : b.y + b.h - 1, paneW - b.x, 1);
      const label = `${support ? 'S' : 'R'} · ${l.touches}×`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.max(b.x + 4, paneW - tw - 8), b.y + b.h / 2);
    }
  }

  // lignes de prix natives (étiquette sur l'axe) : Entry, Take profit, Stop, Mon achat
  function updatePriceLines() {
    if (!series) return;
    const c = col();
    const want = [];
    const a = isSpot() ? analysis : null;
    if (a) {
      const pos = App.position();
      if (pos) {
        want.push({ price: pos.entry, color: c.ink, title: t('chart.mine'), style: 0 });
        if (a.target) want.push({ price: a.target, color: c.up, title: t('chart.target'), style: 2 });
      } else if (a.entry && ['buy', 'wait', 'tooNarrow'].includes(a.state)) {
        want.push({ price: a.entry, color: c.accent, title: t('chart.entry'), style: 2 });
        if (a.target) want.push({ price: a.target, color: c.up, title: t('chart.target'), style: 2 });
        if (a.stop) want.push({ price: a.stop, color: c.down, title: t('chart.stop'), style: 2 });
      }
    }
    const key = JSON.stringify(want);
    if (key === priceLinesKey) return;
    priceLinesKey = key;
    for (const pl of priceLines) series.removePriceLine(pl);
    priceLines = want.map(w => series.createPriceLine({
      price: w.price, color: w.color, lineWidth: 1, lineStyle: w.style, axisLabelVisible: true, title: w.title,
    }));
  }

  // ---------- Spot : analyse ----------
  function analyze(silent) {
    if (!isSpot()) return;
    const s = Strategies.activeSpot();
    analysis = lastPrice == null ? null : Levels.advise(closed, lastPrice, s, App.position());
    renderSpot();
    updatePriceLines();
    spotAlert(silent);
  }

  function stateText(a) {
    if (!a) return t(closed.length ? 'state.none' : 'state.loading');
    if (a.state === 'wait') return t('state.wait', { price: App.price(a.entry) });
    if (a.state === 'hold') return t('state.hold', { price: App.price(a.target) });
    return t('state.' + a.state);
  }

  function kv(dl, rows) {
    dl.textContent = '';
    for (const [k, v, cls] of rows) {
      if (v == null) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v;
      if (cls) dd.className = cls;
      dl.append(dt, dd);
    }
  }

  function renderSpot() {
    const a = analysis;
    $('sp-chip').textContent = t('sp.strategyChip', { name: Strategies.activeSpot().name });
    // tendance
    const tr = $('sp-trend');
    tr.textContent = a ? t('trend.' + a.trend) : '';
    tr.className = 'pill' + (a && a.trend === 'up' ? ' up' : a && a.trend === 'down' ? ' down' : '');
    $('sp-verdict').textContent = stateText(a);
    const pos = App.position();
    const pctCls = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');
    if (a && pos) {
      kv($('sp-kv'), [
        [t('sp.target'), App.price(a.target)],
        [t('sp.minSell'), App.price(a.minSell)],
        [t('sp.breakEven'), App.price(a.breakEven)],
        [t('sp.resistance'), a.resistance ? `${App.price(a.resistance.bottom)} – ${App.price(a.resistance.top)}` : null],
      ]);
    } else if (a && a.support) {
      kv($('sp-kv'), [
        [t('sp.support'), `${App.price(a.support.bottom)} – ${App.price(a.support.top)}`],
        [t('sp.entry'), a.entry ? App.price(a.entry) : null],
        [t('sp.target'), a.target ? App.price(a.target) : null],
        [t('sp.stop'), a.entry ? (a.stop ? App.price(a.stop) : t('sp.noStop')) : null],
        [t('sp.net'), a.netPct != null ? App.pct(a.netPct, 2) : null, a.netPct != null ? pctCls(a.netPct) : ''],
        [t('sp.distance'), a.distancePct != null && a.state === 'wait' ? App.num(a.distancePct, 2) + ' %' : null],
      ]);
    } else kv($('sp-kv'), []);
    renderPosition();
    renderLevels();
    renderBanner();
  }

  let posKey = '';
  function renderPosition() {
    const pos = App.position(), a = analysis;
    const view = $('sp-pos-view'), pill = $('sp-pnl');
    if (!$('sp-pos-form').hidden) { pill.textContent = ''; view.textContent = ''; posKey = 'form'; return; }
    // P&L mis à jour sur place ; les boutons ne sont recréés que si la position, l'état ou la langue changent
    // (les recréer à chaque tick ferait perdre un appui sur iPhone)
    const pnl = pos && a && a.pnlPct != null ? a.pnlPct : null;
    pill.textContent = pnl == null ? '' : `${t('sp.pnl')} ${App.pct(pnl, 2)}`;
    pill.className = 'pill' + (pnl > 0 ? ' up' : pnl < 0 ? ' down' : '');
    const key = JSON.stringify([pos, a && a.state === 'sell', I18n.getLang()]);
    if (key === posKey) return;
    posKey = key;
    view.textContent = '';
    const p = document.createElement('p');
    p.className = 'pos-text';
    const row = document.createElement('div');
    row.className = 'btnrow';
    const btn = (act, label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = act; b.textContent = t(label); if (cls) b.className = cls; row.appendChild(b); };
    if (!pos) {
      p.textContent = t('sp.noPosition');
      btn('buy', 'sp.bought', 'primary');
    } else {
      p.textContent = `${t('sp.boughtAt', { price: App.price(pos.entry) })} · ${App.date(pos.time)}`;
      btn('edit', 'sp.edit'); btn('sold', 'sp.sold', a && a.state === 'sell' ? 'primary' : '');
    }
    view.append(p, row);
  }

  function renderLevels() {
    const ol = $('sp-levels'), a = analysis;
    ol.textContent = '';
    const empty = txt => { const li = document.createElement('li'); li.className = 'empty'; li.textContent = txt; ol.appendChild(li); };
    if (!a || lastPrice == null) { empty(t('list.loading')); $('sp-boxes').textContent = ''; return; }
    if (!a.levels.length) empty(t('sp.levelsEmpty'));
    else {
      const res = a.levels.filter(l => l.side === 'r').sort((x, y) => x.price - y.price).slice(0, 4).reverse();
      const sup = a.levels.filter(l => l.side === 's').sort((x, y) => y.price - x.price).slice(0, 4);
      const item = (l, s) => {
        const li = document.createElement('li');
        li.className = s ? 's' : 'r';
        li.innerHTML = '<span class="lk"></span><span class="lp"></span><span class="lm"></span>';
        li.querySelector('.lk').textContent = s ? 'S' : 'R';
        li.querySelector('.lp').textContent = `${App.price(l.bottom)} – ${App.price(l.top)}`;
        const d = ((l.price - lastPrice) / lastPrice) * 100;
        li.querySelector('.lm').textContent = `${t('sp.touches', { n: l.touches })} · ${App.pct(d, 1)}`;
        ol.appendChild(li);
      };
      res.forEach(l => item(l, false));
      const now = document.createElement('li');
      now.className = 'now'; now.textContent = App.price(lastPrice);
      ol.appendChild(now);
      sup.forEach(l => item(l, true));
    }
    $('sp-boxes').textContent = t('sp.boxes', { n: a.boxes.length });
  }

  function spotAlert(silent) {
    const a = analysis;
    const state = a ? a.state : null;
    const prev = spotPrev;
    spotPrev = state;
    if (silent || !a || state === prev || !['buy', 'sell'].includes(state)) return;
    const now = Date.now() / 1000, cool = Math.max(300, SECONDS[prefs.interval] || 3600);
    const akey = prefs.symbol + ':' + state;
    if (spotLastAlert[akey] && now - spotLastAlert[akey] < cool) return;
    spotLastAlert[akey] = now;
    const b = $('banner'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
    if (!prefs.alerts) return;
    beep();
    const sym = App.symbolName();
    notify(t(state === 'buy' ? 'sp.alertBuy' : 'sp.alertSell', { sym, price: App.price(state === 'buy' ? a.entry : lastPrice) }), stateText(a));
  }

  // ---------- L/S : liste ----------
  function recompute() {
    if (isSpot()) { analyze(true); return; }
    zones = Zones.detectZones(closed, { impulse: +prefs.impulse });
    renderList();
  }

  function renderList() {
    const ol = $('zones');
    ol.textContent = '';
    const near = lastPrice == null ? [] : Zones.nearestZones(zones, lastPrice).slice(0, 6);
    if (!near.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = closed.length ? t('list.empty') : t('list.loading');
      ol.appendChild(li);
      return;
    }
    for (const z of near) {
      const li = document.createElement('li');
      if (z.distancePct === 0) li.className = 'inside';
      li.innerHTML =
        '<div class="zrow"><span class="tag"></span><span class="range"></span></div>' +
        '<div class="zrow meta"><span class="dist"></span><span class="note"></span></div>' +
        '<div class="bar"><i></i></div>';
      const tag = li.querySelector('.tag');
      tag.classList.add(z.type + '-c'); tag.textContent = zoneName(z);
      li.querySelector('.range').textContent = `${App.price(z.bottom)} – ${App.price(z.top)}`;
      const d = App.num(z.distancePct, 2);
      li.querySelector('.dist').textContent = z.distancePct === 0 ? t('list.inside')
        : t(z.top < lastPrice ? 'list.below' : 'list.above', { d });
      li.querySelector('.note').textContent =
        `${t('list.score', { s: z.score })} · ${z.tests === 0 ? t('list.fresh') : t('list.tested', { n: z.tests })}`;
      const bar = li.querySelector('.bar i');
      bar.classList.add(z.type); bar.style.width = z.score + '%';
      ol.appendChild(li);
    }
  }

  // ---------- alertes ----------
  let audio = null;
  function beep() {
    if (!audio) return;
    try {
      const tm = audio.currentTime;
      [0, 0.25].forEach(d => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, tm + d);
        g.gain.exponentialRampToValueAtTime(0.25, tm + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tm + d + 0.2);
        o.start(tm + d); o.stop(tm + d + 0.22);
      });
    } catch (e) { /* pas de son */ }
  }
  function ensureAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { /* pas de son */ }
  }

  // iPhone (app installée, iOS 16.4+) : seules les notifications du service worker sont acceptées
  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, icon: 'icons/icon-192.png', tag: 'zone' };
    const fallback = () => { try { new Notification(title, opts); } catch (e) { /* indisponible */ } };
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(title, opts)).catch(fallback);
    } else fallback();
  }

  function renderBanner() {
    const b = $('banner');
    const flash = b.classList.contains('flash');
    if (isSpot()) {
      b.hidden = false;
      b.className = 'banner ' + (analysis ? analysis.state : 'none') + (flash ? ' flash' : '');
      b.textContent = stateText(analysis);
      return;
    }
    const z = banner && banner.zone;
    if (!z) { b.hidden = true; return; }
    b.hidden = false;
    b.className = 'banner ' + z.type + (banner.entering ? ' flash' : '');
    b.textContent = t(banner.entering ? 'banner.enters' : 'banner.inside', {
      sym: App.symbolName(), zone: zoneName(z), range: `${App.price(z.bottom)} – ${App.price(z.top)}`, s: z.score,
    });
  }

  function checkAlert(price, silent) {
    if (isSpot()) return;
    const { zone: z, entered } = alerter.check(zones, price, Date.now() / 1000, silent);
    const key = z ? `${z.type}:${z.bottom}:${z.top}` : null;
    if (key !== bannerKey || entered) { banner = z ? { zone: z, entering: entered } : null; renderBanner(); }
    bannerKey = key;
    if (entered && prefs.alerts) {
      beep();
      notify(t('notify.title', { sym: App.symbolName(), zone: zoneName(z) }),
        `${App.price(z.bottom)} – ${App.price(z.top)} · ${t('list.score', { s: z.score })}`);
    }
  }

  // ---------- prix / statut ----------
  function setPrice(p) {
    const el = $('price');
    el.classList.toggle('up', lastPrice != null && p > lastPrice);
    el.classList.toggle('down', lastPrice != null && p < lastPrice);
    lastPrice = p;
    el.textContent = App.price(p);
    document.title = `${App.price(p)} ${App.symbolName()} — Zones`;
  }

  function setStatus(code) {
    statusCode = code;
    const s = $('status');
    s.textContent = t('status.' + code);
    s.className = 'status ' + (code === 'live' ? 'live' : code === 'disconnected' || code === 'unreachable' ? 'err' : '');
  }

  // ---------- flux ----------
  function onCandle(k, isClosed, myGen) {
    if (myGen !== gen || syncing) return;
    if (live && k.time > live.time) { resync(myGen); return; } // clôture manquée : historique exact
    series.update(toBar(k));
    setPrice(k.close);
    if (isClosed) {
      if (closed.length && closed[closed.length - 1].time === k.time) closed[closed.length - 1] = k;
      else closed.push(k);
      live = null;
      if (!isSpot()) zones = Zones.detectZones(closed, { impulse: +prefs.impulse });
    } else {
      live = k;
    }
    if (isSpot()) analyze(false);
    else { renderList(); checkAlert(k.close, false); }
  }

  function applyHistory(rows) {
    live = rows.length ? rows[rows.length - 1] : null;
    closed = rows.slice(0, -1);
    series.setData(rows.map(toBar));
    if (live) setPrice(live.close);
    recompute();
  }

  async function resync(myGen) {
    if (syncing) return;
    syncing = true;
    try {
      const rows = await Binance.fetchCandles(prefs.symbol, prefs.interval, LIMIT);
      if (myGen === gen) applyHistory(rows);
    } catch (e) { /* nouvelle tentative à la prochaine reconnexion */ }
    if (myGen === gen) syncing = false;
  }

  async function load() {
    const myGen = ++gen;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    closed = []; live = null; zones = []; analysis = null; lastPrice = null; syncing = false; bannerKey = null; banner = null;
    spotPrev = null;
    loadedInterval = prefs.interval;
    App.setSeg($('intervals'), prefs.interval);
    alerter = Zones.createAlerter(Math.max(300, SECONDS[prefs.interval] || 3600));
    $('pair').textContent = App.symbolName();
    $('price').textContent = '—';
    series.setData([]);
    updatePriceLines();
    renderAll();
    setStatus('loading');
    let rows;
    try {
      rows = await Binance.fetchCandles(prefs.symbol, prefs.interval, LIMIT);
    } catch (e) {
      if (myGen !== gen) return;
      setStatus('unreachable');
      setTimeout(() => { if (myGen === gen) load(); }, 10000);
      return;
    }
    if (myGen !== gen) return;
    applyHistory(rows);
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, rows.length - 120), to: rows.length + 6 });
    if (live) checkAlert(live.close, true);
    unsubscribe = Binance.subscribe(prefs.symbol, prefs.interval,
      (k, isClosed) => onCandle(k, isClosed, myGen),
      code => { if (myGen === gen) setStatus(code); },
      () => { if (myGen === gen) resync(myGen); });
  }

  function renderAll() {
    if (isSpot()) { analyze(true); return; }
    renderList(); renderBanner();
  }

  // ---------- Ma position ----------
  function openPosForm() {
    const f = $('sp-pos-form'), pos = App.position();
    const v = pos ? pos.entry : lastPrice;
    f.elements.entry.value = v ? v.toFixed(2) : '';
    $('sp-pos-error').hidden = true;
    f.hidden = false;
    renderPosition();
    f.elements.entry.focus();
  }
  function closePosForm() { $('sp-pos-form').hidden = true; renderPosition(); }

  // ---------- contrôles ----------
  function syncAlerts() {
    const b = $('alerts');
    b.setAttribute('aria-pressed', String(!!prefs.alerts));
    b.textContent = t(prefs.alerts ? 'alerts.on' : 'alerts.off');
  }

  App.on('start', () => {
    createChart();

    const iv = $('intervals');
    iv.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.dataset.v === prefs.interval) return;
      prefs.interval = b.dataset.v; App.save(); load();
    });

    const sens = $('sensitivity');
    sens.value = prefs.impulse;
    if (sens.value !== prefs.impulse) { prefs.impulse = '1.8'; sens.value = '1.8'; }
    sens.addEventListener('change', () => {
      prefs.impulse = sens.value; App.save(); alerter.reset(); bannerKey = null;
      recompute(); if (lastPrice != null) checkAlert(lastPrice, true);
    });

    $('alerts').addEventListener('click', () => {
      prefs.alerts = !prefs.alerts; App.save(); syncAlerts();
      if (prefs.alerts) {
        ensureAudio(); beep();
        try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ignore */ }
      }
    });
    // le son n'est autorisé qu'après un geste de l'utilisateur
    document.addEventListener('pointerdown', () => { if (prefs.alerts) ensureAudio(); }, { passive: true });
    syncAlerts();

    $('sp-chip').addEventListener('click', () => App.showTab('strategy'));
    $('sp-pos-view').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      if (b.dataset.act === 'sold') App.setPosition(prefs.symbol, null);
      else openPosForm();
    });
    $('sp-pos-cancel').addEventListener('click', closePosForm);
    $('sp-pos-form').addEventListener('input', () => { $('sp-pos-error').hidden = true; });
    $('sp-pos-form').addEventListener('submit', e => {
      e.preventDefault();
      const input = e.target.elements.entry;
      const v = Number(input.value.replace(/[\s  ]/g, '').replace(',', '.'));
      if (!(v > 0)) {
        $('sp-pos-error').textContent = t('f.invalid', { field: t('sp.buyPrice') });
        $('sp-pos-error').hidden = false; input.focus(); return;
      }
      const old = App.position();
      $('sp-pos-form').hidden = true;
      App.setPosition(prefs.symbol, { entry: v, time: old ? old.time : undefined });
    });

    load();
  });

  App.on('symbol', () => { $('sp-pos-form').hidden = true; load(); });
  App.on('mode', () => {
    if (!chart) return;
    alerter.reset(); bannerKey = null; banner = null; spotPrev = null;
    $('banner').classList.remove('flash');
    recompute();
    updatePriceLines();
    renderAll();
    if (!isSpot() && lastPrice != null) checkAlert(lastPrice, true);
  });
  App.on('spotStrategy', () => {
    if (!chart) return;
    if (prefs.interval !== loadedInterval) load();
    else { spotPrev = null; analyze(true); }
  });
  App.on('position', () => { if (chart) { spotPrev = null; analyze(true); } });
  App.on('theme', () => { if (chart) applyColors(); });

  // iOS met l'app en pause en arrière-plan : au retour, on recharge et on se reconnecte tout de suite
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (chart && hiddenAt && Date.now() - hiddenAt > 5000) load();
    hiddenAt = 0;
  });

  I18n.onChange(() => {
    if (!chart) return;
    applyLocale();
    syncAlerts();
    setStatus(statusCode);
    priceLinesKey = ''; updatePriceLines();
    renderAll();
    if (lastPrice != null) setPrice(lastPrice);
  });
})();
