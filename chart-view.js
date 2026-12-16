/*
 * Onglet Chart (Spot, prix OKX) : graphique en direct, supports / résistances, zones de stagnation,
 * verdict, zones d'achat classées, Ma position (prix + montant), alertes achat / vente.
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const SECONDS = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  const LIMIT = 1000;   // assez de bougies pour l'EMA 200 et 500 bougies d'historique de niveaux
  const SHOWN = 3;      // supports / résistances dessinés de chaque côté du prix

  let chart, series, canvas, ctx;
  // EMA 10 / 20 / 50 / 200 et volume (boutons d'affichage)
  const EMA_P = [10, 20, 50, 200];
  const EMA_COL = { 10: '#0ea5e9', 20: '#8b5cf6', 50: '#ec4899', 200: null }; // 200 : couleur du texte (thème)
  let emaSeries = {}, emaPrev = {}, volSeries = null;
  let closed = [];        // bougies clôturées (servent à l'analyse)
  let live = null;        // bougie en cours
  let analysis = null;    // résultat de Levels.advise
  let unsubscribe = null;
  let gen = 0;            // invalide les réponses d'un ancien chargement
  let syncing = false;
  let lastPrice = null;
  let statusCode = 'loading';
  let loadedInterval = null;
  let spotPrev = null;    // dernier état (pour n'alerter qu'au changement)
  const spotLastAlert = {};
  let priceLines = [];
  let priceLinesKey = '';
  // long terme : bougies 1D d'OKX sur 3 ans, en cache 1 h par actif
  const LT_COLOR = '#e0981a', LT_TTL = 3600e3, LT_DAYS = 1100, LT_SHOWN = 3;
  const ltCache = {};       // { BTCUSDT: { time, daily, levels } }
  const bgCache = {};       // tendance de fond : { BTCUSDT: { time, daily } } (60 bougies 1d)
  const BG_DAYS = 50;
  let ltStatus = 'off';     // off | loading | error | ok
  let ltLevels = [];        // niveaux long terme, côté à jour avec le prix
  let ltRetry = null;
  // taux USDT → EUR (OKX), dernier connu gardé sur l'appareil
  let eur = prefs.eur && prefs.eur.rate > 0 ? prefs.eur : null;

  const col = () => App.colors().chart;
  const fee = () => Strategies.activeSpot().feePct;
  const coin = () => prefs.symbol.replace(/USDT$/, '');
  const toBar = k => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close });
  const usdt = x => `${x > 0 ? '+' : ''}${App.num(x, 2)} USDT`;
  const euro = x => `${x > 0 ? '+' : ''}${App.num(x * eur.rate, 2)} €`;
  const money = x => (eur ? euro(x) : usdt(x)); // P&L : en € si le taux est connu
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
    for (const p of EMA_P) emaSeries[p] = chart.addLineSeries({ lineWidth: p === 200 ? 2 : 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, visible: false });
    volSeries = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false, visible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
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
    for (const p of EMA_P) emaSeries[p].applyOptions({ color: EMA_COL[p] || c.ink });
    document.querySelector('#ema-legend .e200').style.color = c.ink;
    setIndicatorData();
    priceLinesKey = ''; updatePriceLines();
  }

  function applyLocale() {
    chart.applyOptions({ localization: { locale: I18n.locale(), priceFormatter: App.price, timeFormatter: tm => App.date(tm) } });
  }

  // les niveaux les plus proches du prix, de chaque côté (le graphique reste lisible)
  function nearestLevels(a) {
    const sup = a.levels.filter(l => l.side === 's').sort((x, y) => y.price - x.price).slice(0, SHOWN);
    const res = a.levels.filter(l => l.side === 'r').sort((x, y) => x.price - y.price).slice(0, SHOWN);
    return { sup, res };
  }

  // ---------- calque : niveaux + stagnations ----------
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
    if (!analysis || lastPrice == null) return;
    const ts = chart.timeScale();
    const paneW = ts.width(), paneH = h - ts.height();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, paneW, paneH); ctx.clip();
    ctx.font = '600 11px -apple-system, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const c = col();
    // profil de volume de la veille (à droite) + POC / VAH / VAL de la veille et POC des 7 jours
    const vp = prefs.vprofile && window.LadderView && LadderView.profile();
    if (vp) drawProfile(vp, paneW, paneH, c);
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
    // niveaux long terme : sur toute la largeur, trait épais ambre, étiquette à gauche
    const near = prefs.longTerm ? nearestLT() : { sup: [], res: [] };
    for (const l of [...near.sup, ...near.res]) {
      const yTop = series.priceToCoordinate(l.top), yBot = series.priceToCoordinate(l.bottom), yMid = series.priceToCoordinate(l.price);
      if (yTop == null || yBot == null || yMid == null) continue;
      const strength = Math.min(l.touches, 16) / 16;
      ctx.fillStyle = Theme.rgba(LT_COLOR, 0.05 + strength * 0.08);
      ctx.fillRect(0, Math.min(yTop, yBot), paneW, Math.max(2, Math.abs(yBot - yTop)));
      ctx.fillStyle = Theme.rgba(LT_COLOR, 0.55 + strength * 0.4);
      ctx.fillRect(0, Math.round(yMid) - 1, paneW, 2);
      const label = `LT · ${l.touches}×`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = Theme.rgba(c.bg, 0.8);
      ctx.fillRect(4, yMid - 8, tw + 8, 16);
      ctx.fillStyle = LT_COLOR;
      ctx.fillText(label, 8, yMid);
    }
    // niveau long terme le plus proche hors de l'écran : étiquette collée en haut / en bas avec sa distance
    if (near.sup.length || near.res.length) {
      const above = near.res[0], below = near.sup[0];
      const edge = (l, up) => {
        const y = series.priceToCoordinate(l.price);
        if (y != null && y >= 0 && y <= paneH) return; // déjà visible
        const label = `LT ${up ? '↑' : '↓'} ${App.price(l.price)} · ${App.pct(((l.price - lastPrice) / lastPrice) * 100, 1)} · ${l.touches}×`;
        // en bas : décalé pour ne pas couvrir le logo du graphique (coin bas gauche)
        const tw = ctx.measureText(label).width, yy = up ? 14 : paneH - 14, x0 = up ? 4 : 56;
        ctx.fillStyle = Theme.rgba(c.bg, 0.85);
        ctx.fillRect(x0, yy - 10, tw + 12, 20);
        ctx.strokeStyle = LT_COLOR; ctx.lineWidth = 1;
        ctx.strokeRect(x0 + 0.5, yy - 9.5, tw + 11, 19);
        ctx.fillStyle = LT_COLOR;
        ctx.fillText(label, x0 + 6, yy);
      };
      if (above) edge(above, true);
      if (below) edge(below, false);
    }
    const { sup, res } = nearestLevels(analysis);
    for (const l of [...sup, ...res]) {
      const support = l.side === 's';
      const hex = support ? c.up : c.down;
      const b = band(ts, paneW, l.firstIndex, l.top, l.bottom);
      if (!b) continue;
      // plus un niveau a été touché, plus il est marqué
      const strength = Math.min(l.touches, 8) / 8;
      ctx.fillStyle = Theme.rgba(hex, 0.06 + strength * 0.12);
      ctx.fillRect(b.x, b.y, paneW - b.x, b.h);
      ctx.fillStyle = Theme.rgba(hex, 0.45 + strength * 0.45);
      ctx.fillRect(b.x, support ? b.y : b.y + b.h - 1, paneW - b.x, 1);
      const label = `${support ? 'S' : 'R'} · ${l.touches}×`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.max(b.x + 4, paneW - tw - 8), b.y + b.h / 2);
    }
    // zone d'entrée des paliers : depuis 24 h, couleur selon le score (rouge 0 % → vert 100 %)
    const lz = window.LadderView && LadderView.zone();
    if (lz && closed.length) {
      const t0 = (live || closed[closed.length - 1]).time - 86400;
      let i0 = closed.findIndex(k => k.time >= t0);
      if (i0 < 0) i0 = closed.length;
      const b = band(ts, paneW, i0, lz.top, lz.bottom);
      if (b) {
        const zc = lz.color || c.accent;
        ctx.fillStyle = Theme.rgba(zc, 0.3);
        ctx.fillRect(b.x, b.y, paneW - b.x, b.h);
        ctx.strokeStyle = zc; ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 0.75, b.y + 0.75, paneW - b.x - 1.5, b.h - 1.5);
        ctx.font = '700 12px -apple-system, system-ui, sans-serif';
        const tw = ctx.measureText(lz.label).width, lx = Math.max(b.x + 4, paneW - tw - 14), ly = b.y + b.h / 2;
        ctx.fillStyle = Theme.rgba(c.bg, 0.85);
        ctx.fillRect(lx - 4, ly - 9, tw + 8, 18);
        ctx.fillStyle = zc;
        ctx.fillText(lz.label, lx, ly);
      }
    }
    ctx.restore();
  }

  function drawProfile(vp, paneW, paneH, c) {
    const P = vp.day, W = Math.round(paneW * 0.22);
    const max = Math.max(...P.bins);
    if (!(max > 0)) return;
    for (let i = 0; i <= P.n; i++) {
      if (!P.bins[i]) continue;
      const yA = series.priceToCoordinate(VolProfile.binPrice(P, i) * (1 + VolProfile.BIN / 2));
      const yB = series.priceToCoordinate(VolProfile.binPrice(P, i) / (1 + VolProfile.BIN / 2));
      if (yA == null || yB == null || Math.max(yA, yB) < 0 || Math.min(yA, yB) > paneH) continue;
      const len = (P.bins[i] / max) * W, inVa = VolProfile.binPrice(P, i) >= P.val && VolProfile.binPrice(P, i) <= P.vah;
      ctx.fillStyle = Theme.rgba(inVa ? c.accent : c.text, inVa ? 0.32 : 0.16);
      ctx.fillRect(paneW - len, Math.min(yA, yB), len, Math.max(1, Math.abs(yB - yA)));
    }
    const line = (price, label, color, dash, width) => {
      const y = series.priceToCoordinate(price);
      if (y == null || y < 0 || y > paneH) return;
      ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(paneW, Math.round(y) + 0.5); ctx.stroke();
      ctx.setLineDash([]);
      const tw = ctx.measureText(label).width, x = Math.max(4, paneW - W - tw - 12);
      ctx.fillStyle = Theme.rgba(c.bg, 0.85); ctx.fillRect(x - 4, y - 8, tw + 8, 16);
      ctx.fillStyle = color; ctx.fillText(label, x, y);
    };
    line(P.vah, 'VAH', Theme.rgba(c.accent, 0.7), [4, 4], 1);
    line(P.val, 'VAL', Theme.rgba(c.accent, 0.7), [4, 4], 1);
    line(P.poc, t('vp.poc'), c.accent, [], 1.5);
    line(vp.week.poc, t('vp.poc7'), Theme.rgba(c.text, 0.75), [6, 3], 1.5);
  }

  function band(ts, paneW, fromIndex, top, bottom) {
    const yTop = series.priceToCoordinate(top), yBot = series.priceToCoordinate(bottom);
    let x = ts.logicalToCoordinate(fromIndex);
    if (yTop == null || yBot == null || x == null) return null;
    x = Math.max(0, Math.min(paneW, x));
    return { x, y: Math.min(yTop, yBot), h: Math.max(2, Math.abs(yBot - yTop)) };
  }

  // lignes de prix natives (étiquette sur l'axe) : Entry, Take profit, Stop, Mon achat
  function updatePriceLines() {
    if (!series) return;
    const c = col(), a = analysis, want = [];
    if (a) {
      const pos = App.position();
      if (pos) {
        want.push({ price: pos.entry, color: c.ink, title: t('chart.mine'), style: 0 });
        if (a.target) want.push({ price: a.target, color: c.up, title: t('chart.target'), style: 2 });
      } else if (a.entry && ['buy', 'wait', 'tooNarrow', 'confirm'].includes(a.state)) {
        want.push({ price: a.entry, color: c.accent, title: t('chart.entry'), style: 2 });
        if (a.target) want.push({ price: a.target, color: c.up, title: t('chart.target'), style: 2 });
        if (a.stop) want.push({ price: a.stop, color: c.down, title: t('chart.stop'), style: 2 });
      }
    }
    if (window.LadderView) for (const l of LadderView.lines(c)) want.push(l);
    const key = JSON.stringify(want);
    if (key === priceLinesKey) return;
    priceLinesKey = key;
    for (const pl of priceLines) series.removePriceLine(pl);
    priceLines = want.map(w => series.createPriceLine({
      price: w.price, color: w.color, lineWidth: 1, lineStyle: w.style, axisLabelVisible: true, title: w.title,
    }));
  }

  // ---------- EMA et volume ----------
  const volBar = (k, c) => ({ time: k.time, value: k.volume || 0, color: Theme.rgba(k.close >= k.open ? c.up : c.down, 0.45) });
  function setIndicatorData() {
    if (!series) return;
    const all = live ? closed.concat([live]) : closed, c = col();
    const closes = closed.map(k => k.close);
    for (const p of EMA_P) {
      const e = closes.length ? Levels.ema(closes, p) : [];
      emaPrev[p] = e.length ? e[e.length - 1] : null;
      const pts = closed.map((k, i) => ({ time: k.time, value: e[i] })).slice(Math.min(p, Math.max(0, closed.length - 1))); // départ après p bougies
      if (live && emaPrev[p] != null) pts.push({ time: live.time, value: liveEma(p, live.close) });
      emaSeries[p].setData(pts);
    }
    volSeries.setData(all.map(k => volBar(k, c)));
  }
  const liveEma = (p, close) => { const m = 2 / (p + 1); return close * m + emaPrev[p] * (1 - m); };
  function updateIndicators(k, isClosed) {
    for (const p of EMA_P) {
      if (emaPrev[p] == null) continue;
      const v = liveEma(p, k.close);
      emaSeries[p].update({ time: k.time, value: v });
      if (isClosed) emaPrev[p] = v;
    }
    volSeries.update(volBar(k, col()));
  }
  function syncViews() {
    for (const [id, key] of [['tg-ema', 'ema'], ['tg-volume', 'volume'], ['longterm', 'longTerm'], ['tg-vp', 'vprofile']]) $(id).setAttribute('aria-pressed', String(!!prefs[key]));
    $('tg-ema').textContent = t('tg.ema'); $('tg-volume').textContent = t('tg.volume'); $('longterm').textContent = t('lt.toggle'); $('tg-vp').textContent = t('tg.vprofile');
    if (!series) return;
    for (const p of EMA_P) emaSeries[p].applyOptions({ visible: !!prefs.ema });
    volSeries.applyOptions({ visible: !!prefs.volume });
    $('ema-legend').hidden = !prefs.ema;
    // place pour le volume sous les bougies
    series.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: prefs.volume ? 0.24 : 0.08 } });
  }

  // ---------- analyse ----------
  function analyze(silent) {
    analysis = lastPrice == null ? null : Levels.advise(closed, lastPrice, Strategies.activeSpot(), App.position());
    updateLT();
    renderAll();
    updatePriceLines();
    spotAlert(silent);
    App.emit('analysis');
  }

  function stateText(a) {
    if (!a) return t(closed.length ? 'state.none' : 'state.loading');
    let txt;
    if (a.state === 'wait') txt = t('state.wait', { price: App.price(a.entry) });
    else if (a.state === 'hold') txt = t('state.hold', { price: App.price(a.target) });
    else txt = t('state.' + a.state);
    if (['buy', 'wait', 'confirm'].includes(a.state) && a.win) txt += ' · ' + t('sp.chanceShort', { p: Math.round(a.win.prob) });
    return txt;
  }
  const chanceText = w => (!w ? null : w.mode === 'stop' ? t('sp.chanceStop', { p: Math.round(w.prob) })
    : t('sp.chanceTime', { p: Math.round(w.prob), d: App.duration(300 * (SECONDS[prefs.interval] || 3600)) }));

  function kv(dl, rows) {
    dl.textContent = '';
    for (const [k, v, cls] of rows) {
      if (v == null) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      if (Array.isArray(v)) { // [principal, détail en petit]
        dd.textContent = v[0];
        if (v[1]) { const sub = document.createElement('small'); sub.className = 'sub'; sub.textContent = v[1]; dd.appendChild(sub); }
      } else dd.textContent = v;
      if (cls) dd.className = cls;
      dl.append(dt, dd);
    }
  }
  const pctCls = x => (x > 0 ? 'pos' : x < 0 ? 'neg' : '');

  function renderAll() {
    const a = analysis;
    $('sp-chip').textContent = t('sp.strategyChip', { name: Strategies.activeSpot().name });
    const tr = $('sp-trend');
    tr.textContent = a ? t('trend.' + a.trend) : '';
    tr.className = 'pill' + (a && a.trend === 'up' ? ' up' : a && a.trend === 'down' ? ' down' : '');
    $('sp-verdict').textContent = stateText(a);
    renderBg();
    const pos = App.position();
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
        [t('sp.chance'), a.entry && a.state !== 'downtrend' ? chanceText(a.win) : null],
        [t('sp.distance'), a.distancePct != null && a.state === 'wait' ? App.num(a.distancePct, 2) + ' %' : null],
      ]);
    } else kv($('sp-kv'), []);
    renderOrder();
    renderZones();
    renderPosition();
    renderLTNote();
    renderBanner();
  }

  // ---------- ordre à passer (OKX) ----------
  const confirmMode = () => (Strategies.activeSpot().confirm || 'none') !== 'none';
  const LOT_MIN = { BTCUSDT: 0.00001, ETHUSDT: 0.0001 };
  function copyBtn(value) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.dataset.copy = String(value); b.textContent = t('ord.copy');
    return b;
  }
  // « Achat limite · Prix 44 690,8 [Copier] · Quantité 0,01118 BTC [Copier] »
  function orderLine(side, price, amount) {
    const o = Market.limitOrder(prefs.symbol, side, price, amount);
    const div = document.createElement('div');
    div.className = 'ordline';
    if (!o.ok) { div.classList.add('warn'); div.textContent = t('ord.tooSmall', { min: LOT_MIN[prefs.symbol], coin: coin() }); return div; }
    const decs = x => (String(x).split('.')[1] || '').length;
    const head = document.createElement('b'); head.textContent = t(side === 'buy' ? 'ord.buy' : 'ord.sell');
    div.appendChild(head);
    // tableau : libellé | valeur | Copier
    for (const [label, value, raw] of [[t('ord.price'), App.num(o.price, decs(o.price)) + ' USDT', o.price], [t('ord.qty'), `${App.num(o.qty, decs(o.qty))} ${coin()}`, o.qty]]) {
      const l = document.createElement('span'); l.className = 'olab'; l.textContent = label;
      const v = document.createElement('span'); v.className = 'oval'; v.textContent = value;
      div.append(l, v, copyBtn(raw));
    }
    return div;
  }
  let orderKey = '';
  function renderOrder() {
    const box = $('sp-order'), a = analysis, pos = App.position();
    let what = null; // [type, price, amount]
    if (a && pos) {
      if (a.target) what = pos.amount > 0 ? ['sell', a.target, (pos.amount * (1 - fee() / 100)) / pos.entry] : ['noAmount'];
    } else if (a && a.entry) {
      if (a.state === 'confirm' || (confirmMode() && a.state === 'wait')) what = ['wait'];
      else if (['buy', 'wait'].includes(a.state)) what = prefs.budget > 0 ? ['buy', a.entry, prefs.budget] : ['hint'];
    }
    const key = JSON.stringify([I18n.getLang(), prefs.symbol, what && what[0], what && what[1] ? Market.limitOrder(prefs.symbol, what[0] === 'sell' ? 'sell' : 'buy', what[1], what[2]) : null]);
    if (key === orderKey) return;
    orderKey = key;
    box.textContent = '';
    box.hidden = !what;
    if (!what) return;
    const h = document.createElement('p'); h.className = 'ordtitle'; h.textContent = t('ord.title');
    box.appendChild(h);
    if (what[0] === 'buy' || what[0] === 'sell') box.appendChild(orderLine(what[0], what[1], what[2]));
    else { const n = document.createElement('p'); n.className = 'fine'; n.textContent = t({ wait: 'ord.wait', hint: 'bz.budgetHint', noAmount: 'ord.noAmount' }[what[0]]); box.appendChild(n); }
  }

  // ---------- zones d'achat ----------
  let zonesKey = '';
  function renderZones() {
    const ol = $('bz-list'), a = analysis;
    const minProfit = Strategies.activeSpot().minProfitPct;
    const zs = a ? a.buyZones : [];
    // reconstruit seulement si le contenu change (pas à chaque tick)
    const lts = prefs.longTerm ? ltLevels : [];
    const key = JSON.stringify([I18n.getLang(), lastPrice == null, zs.map(z => [z.entry, z.target, z.tests, z.bounces, z.distancePct.toFixed(2), !!Levels.ltMatch(z.level, lts), z.win && z.win.mode, z.win && Math.round(z.win.prob)]), prefs.interval, prefs.budget, confirmMode()]);
    if (key === zonesKey) return;
    zonesKey = key;
    const opened = new Set([...ol.querySelectorAll('details[open]')].map(d => d.dataset.k));
    ol.textContent = '';
    $('bz-budget').closest('.budget').hidden = !zs.length;
    if (!zs.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = a ? t('bz.empty') : t('list.loading');
      ol.appendChild(li);
      return;
    }
    zs.forEach((z, i) => {
      const li = document.createElement('li');
      if (z.distancePct === 0) li.className = 'inside';
      // ligne compacte (zone, distance, chance) ; le détail et l'ordre s'ouvrent au toucher
      const zk = String(z.level.price);
      li.innerHTML =
        '<details><summary class="zrow"><span class="rank"></span><span class="range"></span><span class="dist"></span><span class="zch"></span></summary>' +
        '<div class="meta bnc"></div><div class="meta pln"></div><div class="bar"><i></i></div></details>';
      const det = li.querySelector('details');
      det.dataset.k = zk;
      if (opened.has(zk)) det.open = true;
      li.querySelector('.rank').textContent = String(i + 1);
      li.querySelector('.range').textContent = `${App.price(z.level.bottom)} – ${App.price(z.entry)}`;
      li.querySelector('.dist').textContent = z.distancePct === 0 ? t('bz.inside') : t('bz.below', { d: App.num(z.distancePct, 1) });
      const zch = li.querySelector('.zch');
      const good = z.netPct >= minProfit;
      zch.textContent = !good ? t('bz.narrowShort') : z.win ? `${Math.round(z.win.prob)} %` : '—';
      zch.className = 'zch' + (!good ? ' warn' : '');
      zch.title = t('sp.chance');
      const parts = [z.tests ? t('bz.bounces', { b: z.bounces, n: z.tests }) : t('bz.noHistory')];
      if (z.tests) parts.push(t('bz.avg', { p: App.num(z.avgBouncePct, 1) }));
      parts.push(t('bz.touches', { n: z.level.touches }));
      li.querySelector('.bnc').textContent = parts.join(' · ');
      const m = Levels.ltMatch(z.level, lts);
      if (m) { const tag = document.createElement('span'); tag.className = 'lt-tag'; tag.textContent = `${t('bz.lt')} · ${m.touches}×`; li.querySelector('.bnc').append(' ', tag); }
      const pln = li.querySelector('.pln');
      pln.textContent = `${t('bz.plan', { e: App.price(z.entry), t: App.price(z.target) })} · ${t('bz.net', { p: App.pct(z.netPct, 2) })}`;
      if (!good) { const w = document.createElement('span'); w.className = 'warn'; w.textContent = t('bz.narrow'); pln.append(' ', w); }
      const ch = document.createElement('div');
      ch.className = 'meta chance';
      ch.textContent = `${t('sp.chance')} : ${chanceText(z.win)}`;
      pln.after(ch);
      // ordre limite au haut de la zone (pas en mode confirmation : on attend le rebond)
      if (!confirmMode() && prefs.budget > 0 && good) ch.after(orderLine('buy', z.entry, prefs.budget));
      else if (confirmMode() && good) { const n = document.createElement('div'); n.className = 'meta'; n.textContent = t('bz.waitBounce'); ch.after(n); }
      li.querySelector('.bar i').style.width = Math.round(z.solidity * 100) + '%';
      ol.appendChild(li);
    });
  }

  // ---------- Ma position ----------
  let posKey = '';
  function renderPosition() {
    const pos = App.position(), a = analysis;
    const view = $('sp-pos-view'), pill = $('sp-pnl');
    if (!$('sp-pos-form').hidden || !$('sp-sell-form').hidden) { pill.textContent = ''; view.textContent = ''; posKey = 'form'; return; }
    // chiffres mis à jour sur place ; boutons recréés seulement si la position, l'état ou la langue changent
    // (les recréer à chaque tick ferait perdre un appui sur iPhone)
    const val = pos && lastPrice != null ? Levels.positionValue(pos, lastPrice, fee()) : null;
    const pnl = pos && a && a.pnlPct != null ? a.pnlPct : null;
    pill.textContent = pnl == null ? '' : `${t('sp.pnl')} ${App.pct(pnl, 2)}${val ? ' · ' + money(val.pnlUsdt) : ''}`;
    pill.className = 'pill' + (pnl > 0 ? ' up' : pnl < 0 ? ' down' : '');
    const key = JSON.stringify([pos, a && a.state === 'sell', I18n.getLang()]);
    if (key !== posKey) {
      posKey = key;
      view.textContent = '';
      const p = document.createElement('p');
      p.className = 'pos-text';
      const dl = document.createElement('dl');
      dl.className = 'kv';
      dl.id = 'sp-pos-kv';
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
      const note = document.createElement('p');
      note.className = 'fine'; note.id = 'sp-eur';
      view.append(p, dl, note, row);
    }
    const dl = $('sp-pos-kv');
    if (!dl) return;
    if (val) {
      const atTarget = a && a.target ? Levels.positionValue(pos, a.target, fee()) : null;
      const qty = t('sp.qty', { q: App.num(val.qty, val.qty < 1 ? 5 : 3), coin: coin() });
      const amt = x => `${App.num(x, 2)} USDT`;
      // en € (principal) avec l'USDT en petit ; sans taux connu : USDT seul
      const both = (e, u) => (eur ? [e, u] : u);
      kv(dl, [
        [t('sp.invested'), eur ? [`${App.num(pos.amount * eur.rate, 2)} €`, `${amt(pos.amount)} · ${qty}`] : `${amt(pos.amount)} · ${qty}`],
        [t('sp.value'), both(eur && `${App.num(val.value * eur.rate, 2)} €`, amt(val.value))],
        [t('sp.pnl'), both(eur && euro(val.pnlUsdt), usdt(val.pnlUsdt)), pctCls(val.pnlUsdt)],
        [t('sp.atTarget'), atTarget ? both(eur && euro(atTarget.pnlUsdt), usdt(atTarget.pnlUsdt)) : null, atTarget ? pctCls(atTarget.pnlUsdt) : ''],
      ]);
    } else kv(dl, []);
    const note = $('sp-eur');
    if (note) note.textContent = val && eur ? t('sp.eurRate', { r: App.num(eur.rate, 4) }) : '';
  }

  // ---------- long terme ----------
  // les 3 plus proches de chaque côté (graphique et liste identiques, le graphique reste lisible)
  function nearestLT() {
    return {
      sup: ltLevels.filter(l => l.side === 's').sort((x, y) => y.price - x.price).slice(0, LT_SHOWN),
      res: ltLevels.filter(l => l.side === 'r').sort((x, y) => x.price - y.price).slice(0, LT_SHOWN),
    };
  }
  function updateLT() {
    const c = ltCache[prefs.symbol];
    if (!prefs.longTerm || !c || lastPrice == null) { ltLevels = []; return; }
    ltLevels = c.levels.map(l => Object.assign({}, l, { side: Levels.sideOf(l, lastPrice, c.daily, c.daily.length - 1) }));
  }

  // les niveaux long terme sont sur le graphique ; ici seulement « chargement » ou « indisponible »
  function renderLTNote() {
    const n = $('lt-note');
    const st = !prefs.longTerm || ltCache[prefs.symbol] ? 'ok' : ltStatus === 'error' ? 'error' : 'loading';
    n.hidden = st === 'ok';
    if (st !== 'ok') n.textContent = t(st === 'error' ? 'lt.error' : 'lt.loading');
  }

  async function loadLT() {
    clearTimeout(ltRetry);
    const sym = prefs.symbol, c = ltCache[sym];
    if (!prefs.longTerm) { ltStatus = 'off'; return; }
    if (c && Date.now() - c.time < LT_TTL) { ltStatus = 'ok'; return; }
    ltStatus = 'loading';
    try {
      const daily = (await Market.fetchCandles(sym, '1d', LT_DAYS)).slice(0, -1); // sans la bougie du jour (pas clôturée)
      const ref = daily.length ? daily[daily.length - 1].close : 0;
      ltCache[sym] = { time: Date.now(), daily, levels: Levels.longTermLevels(daily, ref) };
      if (sym === prefs.symbol) ltStatus = 'ok';
    } catch (e) {
      if (sym !== prefs.symbol || !prefs.longTerm) return;
      ltStatus = 'error';
      ltRetry = setTimeout(() => { if (prefs.longTerm) loadLT().then(refreshLT); }, 30000);
    }
  }
  function refreshLT() { updateLT(); zonesKey = ''; renderAll(); }

  // ---------- tendance de fond (prix vs il y a 50 jours) ----------
  async function loadBg() {
    const sym = prefs.symbol, c = bgCache[sym];
    if (c && Date.now() - c.time < LT_TTL) return;
    try {
      const daily = (await Market.fetchCandles(sym, '1d', BG_DAYS + 10)).slice(0, -1); // sans la bougie du jour
      bgCache[sym] = { time: Date.now(), daily };
      if (sym === prefs.symbol) renderBg();
    } catch (e) { /* indicateur facultatif : on réessaie au prochain chargement */ }
  }
  function renderBg() {
    const el = $('sp-bg');
    const c = bgCache[prefs.symbol] || ltCache[prefs.symbol];
    const tr = c && lastPrice != null ? Levels.longTrend(c.daily, lastPrice, BG_DAYS) : null;
    el.hidden = !tr;
    if (!tr) return;
    el.textContent = t(tr.state === 'up' ? 'bg.up' : 'bg.down', { p: App.pct(tr.pct, 1), d: tr.days });
    el.className = 'bg-trend ' + tr.state;
  }

  // ---------- taux € ----------
  async function refreshEur() {
    try {
      const rate = await Market.fetchTicker('USDT-EUR');
      eur = { rate, time: Date.now() };
      prefs.eur = eur; App.save();
      renderPosition();
    } catch (e) { /* on garde le dernier taux connu */ }
  }

  function renderBanner() {
    const b = $('banner');
    const flash = b.classList.contains('flash');
    b.hidden = false;
    b.className = 'banner ' + (analysis ? analysis.state : 'none') + (flash ? ' flash' : '');
    b.textContent = stateText(analysis);
  }

  // ---------- alertes ----------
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
    if (closed.length && k.time <= closed[closed.length - 1].time) return; // bougie déjà clôturée (message en retard)
    series.update(toBar(k));
    updateIndicators(k, isClosed);
    setPrice(k.close);
    if (isClosed) {
      closed.push(k);
      live = null;
    } else {
      live = k;
    }
    analyze(false);
  }

  function applyHistory(rows) {
    live = rows.length ? rows[rows.length - 1] : null;
    closed = rows.slice(0, -1);
    series.setData(rows.map(toBar));
    setIndicatorData();
    if (live) setPrice(live.close);
    analyze(true);
  }

  async function resync(myGen) {
    if (syncing) return;
    syncing = true;
    try {
      const rows = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT);
      if (myGen === gen) applyHistory(rows);
    } catch (e) { /* nouvelle tentative à la prochaine reconnexion */ }
    if (myGen === gen) syncing = false;
  }

  async function load() {
    const myGen = ++gen;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    closed = []; live = null; analysis = null; lastPrice = null; syncing = false; spotPrev = null;
    loadedInterval = prefs.interval;
    App.setSeg($('intervals'), prefs.interval);
    $('pair').textContent = App.symbolName();
    $('price').textContent = '—';
    series.setData([]);
    for (const p of EMA_P) emaSeries[p].setData([]);
    volSeries.setData([]);
    updatePriceLines();
    renderAll();
    setStatus('loading');
    let rows;
    try {
      rows = await Market.fetchCandles(prefs.symbol, prefs.interval, LIMIT);
    } catch (e) {
      if (myGen !== gen) return;
      setStatus('unreachable');
      setTimeout(() => { if (myGen === gen) load(); }, 10000);
      return;
    }
    if (myGen !== gen) return;
    applyHistory(rows);
    loadBg();
    if (prefs.longTerm) { const s0 = prefs.symbol; renderLTNote(); loadLT().then(() => { if (myGen === gen && s0 === prefs.symbol) refreshLT(); }); }
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, rows.length - 120), to: rows.length + 6 });
    unsubscribe = Market.subscribe(prefs.symbol, prefs.interval,
      (k, isClosed) => onCandle(k, isClosed, myGen),
      code => { if (myGen === gen) setStatus(code); },
      () => { if (myGen === gen) resync(myGen); });
  }

  // ---------- formulaire Ma position ----------
  const readNumber = v => Number(String(v).replace(/[\s  ]/g, '').replace(',', '.'));
  function openPosForm() {
    const f = $('sp-pos-form'), pos = App.position();
    const v = pos ? pos.entry : lastPrice;
    f.elements.entry.value = v ? v.toFixed(2) : '';
    f.elements.amount.value = pos && pos.amount ? String(pos.amount) : '';
    $('sp-pos-error').hidden = true;
    f.hidden = false;
    renderPosition();
    f.elements.entry.focus();
  }
  function closePosForm() { $('sp-pos-form').hidden = true; renderPosition(); }
  function openSellForm() {
    const f = $('sp-sell-form'), pos = App.position();
    if (!pos) return;
    f.elements.exit.value = lastPrice ? lastPrice.toFixed(2) : '';
    f.elements.amount.value = pos.amount ? String(pos.amount) : prefs.budget > 0 ? String(prefs.budget) : '';
    $('sp-sell-error').hidden = true;
    f.hidden = false;
    renderPosition();
    f.elements.exit.focus();
  }
  function closeSellForm() { $('sp-sell-form').hidden = true; renderPosition(); }

  // ---------- contrôles ----------
  function syncAlerts() {
    const b = $('alerts');
    b.setAttribute('aria-pressed', String(!!prefs.alerts));
    b.textContent = t(prefs.alerts ? 'alerts.on' : 'alerts.off');
  }

  App.on('start', () => {
    createChart();

    $('intervals').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.dataset.v === prefs.interval) return;
      prefs.interval = b.dataset.v; App.save(); load();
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

    // menu « Affichage » : EMA, Volume, Long terme
    const vb = $('views-btn'), vm = $('views-menu');
    const setMenu = open => { vm.hidden = !open; vb.setAttribute('aria-expanded', String(open)); };
    vb.addEventListener('click', () => setMenu(vm.hidden));
    document.addEventListener('click', e => { if (!vm.hidden && !e.target.closest('.views-wrap')) setMenu(false); });
    $('tg-ema').addEventListener('click', () => { prefs.ema = !prefs.ema; App.save(); syncViews(); });
    $('tg-vp').addEventListener('click', () => { prefs.vprofile = !prefs.vprofile; App.save(); syncViews(); });
    $('tg-volume').addEventListener('click', () => { prefs.volume = !prefs.volume; App.save(); syncViews(); });
    syncViews();
    const bud = $('bz-budget');
    bud.value = prefs.budget > 0 ? String(prefs.budget).replace('.', I18n.getLang() === 'fr' ? ',' : '.') : '';
    bud.addEventListener('change', () => {
      const v = readNumber(bud.value);
      prefs.budget = bud.value.trim() !== '' && v > 0 ? v : null;
      if (bud.value.trim() !== '' && !(v > 0)) bud.value = '';
      App.save(); zonesKey = ''; orderKey = ''; renderAll();
    });
    // boutons Copier (ordre OKX) : valeur brute avec un point décimal
    document.getElementById('view-chart').addEventListener('click', async e => {
      const b = e.target.closest('button.copy');
      if (!b) return;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch (err) {
        const ta = document.createElement('textarea'); ta.value = b.dataset.copy; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove();
      }
      b.textContent = t('ord.copied');
      setTimeout(() => { b.textContent = t('ord.copy'); }, 1500);
    });

    $('longterm').addEventListener('click', () => {
      prefs.longTerm = !prefs.longTerm; App.save(); syncViews();
      if (!prefs.longTerm) { clearTimeout(ltRetry); ltStatus = 'off'; refreshLT(); return; }
      const s0 = prefs.symbol;
      ltStatus = 'loading'; refreshLT();
      loadLT().then(() => { if (s0 === prefs.symbol) refreshLT(); });
    });

    refreshEur();
    setInterval(() => { if (!document.hidden) refreshEur(); }, 60000);

    $('sp-chip').addEventListener('click', () => App.showTab('strategy'));
    $('sp-pos-view').addEventListener('click', e => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      if (b.dataset.act === 'sold') openSellForm();
      else openPosForm();
    });
    // « J'ai vendu » : prix de vente + montant → trade ajouté au Journal, puis position effacée
    $('sp-sell-cancel').addEventListener('click', closeSellForm);
    $('sp-sell-skip').addEventListener('click', () => { if (!window.confirm(t('sell.confirmSkip'))) return; $('sp-sell-form').hidden = true; App.setPosition(prefs.symbol, null); });
    $('sp-sell-form').addEventListener('input', () => { $('sp-sell-error').hidden = true; });
    $('sp-sell-form').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, err = $('sp-sell-error'), pos = App.position();
      if (!pos) { f.hidden = true; return; }
      const fail = (key, input) => { err.textContent = t('f.invalid', { field: t(key) }); err.hidden = false; input.focus(); };
      const exit = readNumber(f.elements.exit.value);
      if (!(exit > 0)) return fail('sell.price', f.elements.exit);
      const amount = readNumber(f.elements.amount.value);
      if (!(amount > 0)) return fail('sell.amount', f.elements.amount);
      JournalView.addTrade({ sym: prefs.symbol, entry: pos.entry, exit, amount, buyTime: pos.time, sellTime: Math.floor(Date.now() / 1000) });
      f.hidden = true;
      App.setPosition(prefs.symbol, null);
      App.emit('journal');
    });
    $('sp-pos-cancel').addEventListener('click', closePosForm);
    $('sp-pos-form').addEventListener('input', () => { $('sp-pos-error').hidden = true; });
    $('sp-pos-form').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, err = $('sp-pos-error');
      const fail = (key, input) => { err.textContent = t('f.invalid', { field: t(key) }); err.hidden = false; input.focus(); };
      const entry = readNumber(f.elements.entry.value);
      if (!(entry > 0)) return fail('sp.buyPrice', f.elements.entry);
      const rawAmount = f.elements.amount.value.trim();
      const amount = rawAmount === '' ? null : readNumber(rawAmount);
      if (amount !== null && !(amount > 0)) return fail('sp.amount', f.elements.amount);
      const old = App.position();
      f.hidden = true;
      App.setPosition(prefs.symbol, { entry, amount, time: old ? old.time : undefined });
    });

    load();
  });

  App.on('symbol', () => { $('sp-pos-form').hidden = true; $('sp-sell-form').hidden = true; load(); });
  App.on('spotStrategy', () => {
    if (!chart) return;
    if (prefs.interval !== loadedInterval) load();
    else { spotPrev = null; analyze(true); }
  });
  App.on('position', () => { if (chart) { spotPrev = null; analyze(true); } });
  App.on('theme', () => { if (chart) applyColors(); });
  App.on('ladder', () => updatePriceLines());

  // pour le panneau Paliers (ladder-view.js)
  window.ChartView = {
    orderLine,
    state: () => ({ price: lastPrice, candles: live ? closed.concat([live]) : closed }),
    alert(title, body) { if (!prefs.alerts) return; beep(); notify(title, body); },
  };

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
    syncViews();
    orderKey = '';
    setStatus(statusCode);
    priceLinesKey = ''; updatePriceLines();
    renderAll();
    if (lastPrice != null) setPrice(lastPrice);
  });
})();
