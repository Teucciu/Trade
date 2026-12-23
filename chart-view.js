/*
 * Graphique en direct (prix OKX). À droite des bougies, le « profil de rebond » : pour chaque prix sous le marché, une barre
 * d'autant plus longue que la chance de rebond est forte ; elle s'allume dans la zone. Au-dessus du prix, la barre donne la
 * chance d'y monter en 24 h. Toucher le graphique donne la chance au prix touché. Lignes : prochains achats, vos paliers et leur prix de vente. Pendant l'analyse : les 6 dernières heures
 * encadrées, avec la chance de rebond si on achète maintenant.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const LIMIT = 300, BARS = 96, CLOSE = { '15m': 64, '1h': 26 }, PROFILE = 76, DAY = 24; // largeur (px) du profil de rebond ; heures pour « y monter »
  let chart, series, canvas, ctx, live = null, gen = 0, unsubscribe = null, price = null, syncing = false, picked = null, dirty = true, sweepAt = 0, cut = null, rows = [], boxed = false;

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
    countdown(y0, plotW, plotH, w);
    const key = [w, h, y0, plotW, plotH, picked, s && s.rb && s.rb.f.time, s && s.rb && s.rb.f.open, s && s.zone && s.zone.price, series.coordinateToPrice(0), series.coordinateToPrice(100), lines().map(l => l.kind + l.price).join(), boxed && s && s.rb && Math.floor(s.rb.now)].join('|');
    if (key === last && !dirty && !sweepAt) return; // après l'animation : une dernière image, sans le trait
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
    const area = boxed && CLOSE[prefs.interval] && s && s.rb && price && rows.length ? box(s, c, plotW, plotH, sweep) : null;
    levels(s, c, plotW, plotH, area);
    if (picked) { const y = series.priceToCoordinate(picked); if (y != null) { ctx.setLineDash([2, 3]); line(0, plotW, y, c.ink, 1); ctx.setLineDash([]); } }
    ctx.restore();
  }
  /** Compte à rebours de la bougie en cours, sous l'étiquette du prix (au-dessus tout en bas du graphique). */
  let shown = '';
  function countdown(y0, plotW, plotH, w) {
    const el = $('countdown');
    if (y0 == null || !live) { if (!el.hidden) { el.hidden = true; shown = ''; } return; }
    const text = Market.countdown(prefs.interval, Date.now()), c = App.colors().chart, bg = live.close >= live.open ? c.up : c.down;
    const y = Math.max(0, Math.min(plotH, y0)), top = Math.round(y + 8 + 18 > plotH ? y - 26 : y + 8), k = [text, bg, top, plotW, w].join('|');
    if (k === shown) return;
    shown = k; el.hidden = false; el.textContent = text;
    Object.assign(el.style, { top: top + 'px', left: plotW + 'px', width: w - plotW + 'px', background: bg, color: Theme.contrast('#0a1d28', bg) > 4.5 ? '#0a1d28' : '#ffffff' });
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
    if (s.live) {
      ctx.fillStyle = c.up; ctx.globalAlpha = 0.55;
      for (let y = Math.floor(Math.min(H, y0)) - 3; y > Math.max(0, y0 - y0 * Math.min(1, sweep)); y -= 4) {
        const w = (Direct.reach(s.live, series.coordinateToPrice(y), DAY) / 100) * PROFILE;
        if (w < 1.5) break;
        ctx.fillRect(W - w, y, w, 2);
      }
    }
    ctx.globalAlpha = 0.5;
    ctx.setLineDash([1, 3]); ctx.strokeStyle = c.text; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x80, top + 4); ctx.lineTo(x80, H); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (sweep < 1) { line(0, W, end, c.accent, 1.5); }
  }

  /** Les 6 dernières heures encadrées. Au-dessus : la chance au prix actuel ; en dessous : la chance en bas de la zone. */
  function box(s, c, W, H, sweep) {
    const b = Rebound.box(rows, price), ts = chart.timeScale(), half = ts.options().barSpacing / 2;
    const xa = ts.timeToCoordinate(b.from), xb = ts.timeToCoordinate(b.to), ya = series.priceToCoordinate(b.high), yb = series.priceToCoordinate(b.low);
    if (xa == null || xb == null || ya == null || yb == null) return null;
    const x0 = xa - half, w = Math.max(4, (xb - xa + 2 * half) * Math.min(1, sweep * 1.6)), y0 = ya - 5, h = Math.max(12, yb - ya + 10), good = s.rb.now >= Rebound.MIN, col = good ? c.accent : c.ink;
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, 5) : ctx.rect(x0, y0, w, h);
    ctx.globalAlpha = good ? 0.24 : 0.12; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    if (sweep < 0.6) return null;
    const font = ctx.font, fam = font.slice(font.indexOf('px') + 3), mid = x0 + w / 2, text = (str, size, y, weight) => {
      ctx.font = `${weight} ${size}px ${fam}`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = c.bg; ctx.strokeText(str, mid, y); ctx.fillStyle = col; ctx.fillText(str, mid, y);
    };
    const over = y0 > 52, y = over ? y0 - 16 : y0 + h + 18;
    text(Math.floor(s.rb.now) + ' %', 24, y, 700);
    text(t('ch.box', { h: Rebound.BOX }), 11, over ? y - 21 : y + 21, 600);
    ctx.font = font; ctx.textAlign = 'left';
    return { x0, y0: over ? y0 - 46 : y0, y1: over ? y0 + h : y0 + h + 48 };
  }

  function levels(s, c, W, H, area) {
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
    const live = HomeView.state().live;
    el.textContent = picked > price ? (live ? t('ch.above', { p: App.price(picked), d: App.pct((picked / price - 1) * 100), c: Math.floor(Direct.reach(live, picked, DAY)) }) : t('ch.none')) : v == null ? t('ch.none') : t(live ? 'ch.at' : 'ch.atOnly', { p: App.price(picked), d: App.pct((picked / price - 1) * 100), c: Math.floor(v), r: live ? Math.floor(Direct.reach(live, picked, DAY)) : 0 });
  }

  // ---------- flux ----------
  function setPrice(p) { price = p; App.emit('price', p); }
  function onCandle(k, closed, my) {
    if (my !== gen || syncing) return;
    if (live && k.time > live.time + Market.INTERVAL_MS[prefs.interval] / 1000) { resync(my); return; } // coupure : historique exact
    if (live && k.time < live.time) return;
    if (rows.length && rows[rows.length - 1].time === k.time) rows[rows.length - 1] = k; else rows.push(k);
    live = k;
    series.update(bar(k));
    setPrice(k.close);
  }
  function apply(list) { rows = list.slice(); live = rows[rows.length - 1]; series.setData(rows.map(bar)); setPrice(live.close); dirty = true; }
  async function resync(my) {
    if (syncing) return;
    syncing = true;
    try { const list = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT); if (my === gen) apply(list); } catch (e) { /* prochaine reconnexion */ }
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
    live = null; picked = null; syncing = false; price = null; rows = [];
    App.setSeg($('intervals'), prefs.interval);
    series.setData([]); readout(); status('loading');
    let list;
    try { list = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT); } catch (e) {
      if (my === gen) { status('unreachable'); setTimeout(() => { if (my === gen) load(); }, 10000); }
      return;
    }
    if (my !== gen) return;
    apply(list);
    view();
    unsubscribe = Market.subscribe(prefs.symbol, prefs.interval, (k, closed) => onCandle(k, closed, my), code => { if (my === gen) status(code); }, () => { if (my === gen) resync(my); });
  }

  /** Bougies visibles : 4 jours, ou la dernière journée pendant l'analyse ; place libre à droite pour le profil de rebond. */
  function view() {
    const n = (boxed && CLOSE[prefs.interval]) || BARS, w = Math.max(200, $('chart').clientWidth - 56);
    if (rows.length) chart.timeScale().setVisibleLogicalRange({ from: rows.length - n, to: rows.length + Math.ceil((n * (PROFILE + 8)) / (w - PROFILE - 8)) });
  }
  /** Encadre (ou non) les dernières heures. En 4 h et 1 jour, on repasse en 1 h : la zone ferait une bougie. */
  function setBox(on) {
    if (boxed === on && (!on || CLOSE[prefs.interval])) return;
    boxed = on; dirty = true;
    if (on && !CLOSE[prefs.interval]) { prefs.interval = '1h'; App.save(); load(); } else view();
  }

  /** Repères pour les dessins : bougie n° i ↔ x, prix ↔ y (null tant que le graphique est vide). */
  function map() {
    if (!chart || !rows.length || series.priceToCoordinate(rows[0].close) == null) return null;
    const ts = chart.timeScale(), x0 = ts.logicalToCoordinate(0), gap = ts.options().barSpacing, sec = Market.INTERVAL_MS[prefs.interval] / 1000;
    if (x0 == null) return null;
    return { rows, sec, w: canvas.clientWidth - chart.priceScale('right').width(), h: canvas.clientHeight - ts.height(), x: i => x0 + i * gap, index: x => (x - x0) / gap, y: p => series.priceToCoordinate(p), price: y => series.coordinateToPrice(y) };
  }
  const at = q => { const m = map(); return m ? { x: m.x(Drawings.toIndex(m.rows, m.sec, q.t)), y: m.y(q.p) } : { x: null, y: null }; };

  window.ChartView = { box: setBox, map, at, price: () => price, refresh() { dirty = true; if (series) series.applyOptions({ autoscaleInfoProvider: autoscale }); }, sweep() { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) sweepAt = performance.now(); dirty = true; } };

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
