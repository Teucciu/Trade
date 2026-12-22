/*
 * Graphique en direct (prix OKX). À droite des bougies, le « profil de rebond » : pour chaque prix sous le marché, une barre
 * d'autant plus longue que la chance de rebond est forte ; elle s'allume à partir de 80 % (la zone). Toucher le graphique
 * donne la chance au prix touché. Lignes : prochains achats, vos paliers et leur prix de vente. Rien d'autre.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const LIMIT = 300, BARS = 96, PROFILE = 76; // largeur (px) du profil de rebond
  let chart, series, canvas, ctx, live = null, gen = 0, unsubscribe = null, price = null, syncing = false, picked = null, dirty = true, sweepAt = 0, cut = null;

  const fmtTick = (tm, type) => {
    const d = new Date(tm * 1000), L = I18n.locale();
    if (type === 0) return String(d.getFullYear());
    if (type === 1) return d.toLocaleString(L, { month: 'short' });
    if (type === 2) return d.toLocaleString(L, { day: 'numeric', month: 'short' });
    return d.toLocaleString(L, { hour: '2-digit', minute: '2-digit' });
  };
  const bar = k => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close });

  function create() {
    chart = LightweightCharts.createChart($('chart'), {
      autoSize: true, layout: { attributionLogo: false, fontSize: 11, fontFamily: getComputedStyle(document.body).fontFamily },
      timeScale: { timeVisible: true, tickMarkFormatter: fmtTick, borderVisible: false }, rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
      crosshair: { mode: 0 }, handleScale: { axisPressedMouseMove: true },
    });
    series = chart.addCandlestickSeries({ borderVisible: false, priceLineStyle: 1, autoscaleInfoProvider: autoscale });
    canvas = $('overlay'); ctx = canvas.getContext('2d');
    chart.subscribeClick(p => { const v = p.point ? series.coordinateToPrice(p.point.y) : null; picked = v == null || (picked && Math.abs(series.priceToCoordinate(picked) - p.point.y) < 12) ? null : v; readout(); });
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => { dirty = true; });
    colors(); locale();
    requestAnimationFrame(loop);
  }
  function colors() {
    const c = App.colors().chart;
    chart.applyOptions({
      layout: { background: { color: c.bg }, textColor: c.text }, grid: { vertLines: { visible: false }, horzLines: { color: c.grid } },
      crosshair: { vertLine: { color: c.text, labelBackgroundColor: c.line }, horzLine: { color: c.text, labelBackgroundColor: c.line } },
    });
    series.applyOptions({ upColor: c.up, downColor: c.down, wickUpColor: c.up, wickDownColor: c.down });
    dirty = true;
  }
  function locale() { chart.applyOptions({ localization: { locale: I18n.locale(), priceFormatter: App.price, timeFormatter: tm => App.date(tm) } }); }

  // lignes utiles : prochain achat et paliers détenus (dans l'échelle s'ils ne sont pas trop loin)
  function lines() { return window.HomeView ? HomeView.lines() : []; }
  function autoscale(original) {
    const r = original();
    if (!r || !r.priceRange) return r;
    let { minValue: lo, maxValue: hi } = r.priceRange;
    const span = hi - lo;
    for (const l of lines()) if (l.main && l.price < lo && lo - l.price < span * 1.2) lo = l.price - span * 0.06;
    for (const l of lines()) if (l.kind === 'sell' && l.price > hi && l.price - hi < span * 0.8) hi = l.price;
    return { priceRange: { minValue: lo, maxValue: hi }, margins: r.margins };
  }

  // ---------- dessin ----------
  function loop() {
    if (!$('view-market').hidden) draw();
    requestAnimationFrame(loop);
  }
  let last = '';
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
    if (!w || !h) return;
    const s = window.HomeView && HomeView.state(), y0 = price ? series.priceToCoordinate(price) : null;
    const plotW = w - chart.priceScale('right').width(), plotH = h - chart.timeScale().height();
    const sweep = sweepAt ? (performance.now() - sweepAt) / 1300 : 1;
    const key = [w, h, y0, plotW, plotH, picked, s && s.rb && s.rb.f.time, s && s.zone && s.zone.price, series.coordinateToPrice(0), series.coordinateToPrice(100), lines().map(l => l.kind + l.price).join()].join('|');
    if (key === last && !dirty && sweep >= 1) return;
    last = key; dirty = false;
    if (sweep >= 1) sweepAt = 0;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, plotW, plotH); ctx.clip();
    const c = App.colors().chart;
    ctx.font = '600 11px ' + getComputedStyle(document.body).fontFamily;
    ctx.textBaseline = 'middle';
    if (s && s.rb && y0 != null) profile(s, c, y0, plotW, plotH, sweep);
    levels(s, c, plotW, plotH);
    if (picked) { const y = series.priceToCoordinate(picked); if (y != null) { ctx.setLineDash([2, 3]); line(0, plotW, y, c.ink, 1); ctx.setLineDash([]); } }
    ctx.restore();
  }
  function line(x0, x1, y, col, width) { ctx.strokeStyle = col; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }

  // longueur : 50 % → 0, 95 % → pleine largeur
  const len = p => Math.max(2, Math.min(1, (p - 50) / 45) * PROFILE);
  function profile(s, c, y0, W, H, sweep) {
    const top = Math.max(0, y0), end = top + (H - top) * Math.min(1, sweep), x80 = W - len(Rebound.MIN);
    for (let y = Math.ceil(top) + 2; y < end; y += 4) {
      const p = series.coordinateToPrice(y), v = HomeView.chanceAt(p);
      if (v == null) continue;
      const on = v >= Rebound.MIN;
      ctx.fillStyle = on ? c.accent : c.text;
      ctx.globalAlpha = on ? 0.9 : 0.3;
      ctx.fillRect(W - len(v), y, len(v), 2);
    }
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([1, 3]); ctx.strokeStyle = c.text; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x80, top + 4); ctx.lineTo(x80, H); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (sweep < 1) { line(0, W, end, c.accent, 1.5); }
  }

  function levels(s, c, W, H) {
    const col = { buy: c.accent, next: c.text, held: c.mine, sell: c.up };
    const used = [];
    let below = null;
    for (const l of lines()) {
      const y = series.priceToCoordinate(l.price);
      if (y == null) continue;
      if (y > H - 4) { if (l.main) below = l; continue; }
      if (y < 0) continue;
      ctx.setLineDash(l.kind === 'held' ? [] : l.main ? [] : [4, 4]);
      ctx.globalAlpha = l.main || l.kind === 'held' ? 1 : 0.7;
      line(0, l.main || l.kind === 'next' ? W - PROFILE - 6 : W, y, col[l.kind], l.main ? 2 : 1);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (used.some(q => Math.abs(q - y) < 15)) continue;
      used.push(y);
      chip(8, y, l.label, l.kind === 'buy' ? c.accent : c.surface, l.kind === 'buy' ? (Theme.contrast('#0a1d28', c.accent) > 4.5 ? '#0a1d28' : '#ffffff') : l.kind === 'next' ? c.text : l.kind === 'held' ? c.mine : c.ink);
    }
    if (below) chip(8, H - 16, t('ch.below', { l: below.label, p: App.price(below.price) }), c.accent, '#0a1d28');
  }
  function chip(x, y, text, bg, ink) {
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y - 9, w, 18, 5) : ctx.rect(x, y - 9, w, 18); ctx.fill();
    ctx.fillStyle = ink; ctx.fillText(text, x + 7, y + 0.5);
  }

  /** Prix touché : la chance de rebond à cet endroit. */
  function readout() {
    const el = $('readout'), v = picked ? HomeView.chanceAt(picked) : null;
    dirty = true;
    el.hidden = !picked;
    if (!picked) return;
    el.textContent = picked > price ? t('ch.above', { p: App.price(picked) }) : v == null ? t('ch.none') : t('ch.at', { p: App.price(picked), d: App.pct((picked / price - 1) * 100), c: Math.floor(v) });
  }

  // ---------- flux ----------
  function setPrice(p) { price = p; App.emit('price', p); }
  function onCandle(k, closed, my) {
    if (my !== gen || syncing) return;
    if (live && k.time > live.time + Market.INTERVAL_MS[prefs.interval] / 1000) { resync(my); return; } // coupure : historique exact
    if (live && k.time < live.time) return;
    live = k;
    series.update(bar(k));
    setPrice(k.close);
  }
  function apply(rows) { live = rows[rows.length - 1]; series.setData(rows.map(bar)); setPrice(live.close); dirty = true; }
  async function resync(my) {
    if (syncing) return;
    syncing = true;
    try { const rows = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT); if (my === gen) apply(rows); } catch (e) { /* prochaine reconnexion */ }
    if (my === gen) syncing = false;
  }
  function status(code) {
    const el = $('status');
    el.className = 'status ' + (code === 'live' ? 'live' : code === 'loading' || code === 'connecting' ? '' : 'err');
    el.setAttribute('aria-label', t('status.' + code)); el.title = t('status.' + code);
    // message seulement si la coupure dure (OKX coupe et reprend souvent en une seconde)
    clearTimeout(cut);
    if (code === 'live') $('offline').hidden = true;
    else if (code !== 'loading') cut = setTimeout(() => { $('offline').hidden = false; }, 12000);
  }
  async function load() {
    const my = ++gen;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    live = null; picked = null; syncing = false; price = null;
    App.setSeg($('intervals'), prefs.interval);
    series.setData([]); readout(); status('loading');
    let rows;
    try { rows = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT); } catch (e) {
      if (my === gen) { status('unreachable'); setTimeout(() => { if (my === gen) load(); }, 10000); }
      return;
    }
    if (my !== gen) return;
    apply(rows);
    // place libre à droite pour le profil de rebond
    const w = Math.max(200, $('chart').clientWidth - 56);
    chart.timeScale().setVisibleLogicalRange({ from: rows.length - BARS, to: rows.length + Math.ceil(BARS * (PROFILE + 8) / (w - PROFILE - 8)) });
    unsubscribe = Market.subscribe(prefs.symbol, prefs.interval, (k, closed) => onCandle(k, closed, my), code => { if (my === gen) status(code); }, () => { if (my === gen) resync(my); });
  }

  window.ChartView = { price: () => price, refresh() { dirty = true; if (series) series.applyOptions({ autoscaleInfoProvider: autoscale }); }, sweep() { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) sweepAt = performance.now(); dirty = true; } };

  App.on('start', () => {
    create();
    $('intervals').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.v === prefs.interval) return; prefs.interval = b.dataset.v; App.save(); load(); });
    load();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { chart.applyOptions({ layout: { fontFamily: getComputedStyle(document.body).fontFamily } }); dirty = true; });
  });
  App.on('symbol', load);
  App.on('theme', () => { if (chart) colors(); });
  App.on('home', () => { if (series) ChartView.refresh(); });
  I18n.onChange(() => { if (chart) { locale(); readout(); dirty = true; } });
})();
