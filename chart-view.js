/* Onglet Chart : graphique en direct, zones dessinées, liste et alertes. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const t = (k, v) => I18n.t(k, v);
  const prefs = App.prefs;
  const COLORS = { demand: [31, 191, 117], supply: [240, 82, 92] };
  const SECONDS = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };

  let chart, series, canvas, ctx;
  let closed = [];        // bougies clôturées (servent à la détection)
  let live = null;        // bougie en cours
  let zones = [];
  let alerter = Zones.createAlerter(3600);
  let unsubscribe = null;
  let gen = 0;            // invalide les réponses d'un ancien chargement
  let syncing = false;
  let lastPrice = null;
  let statusCode = 'loading';
  let banner = null;      // {zone, entering}
  let bannerKey = null;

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
      layout: { background: { color: '#0e1014' }, textColor: '#8b93a1', fontSize: 12 },
      grid: { vertLines: { color: '#1a1d24' }, horzLines: { color: '#1a1d24' } },
      rightPriceScale: { borderColor: '#262a33' },
      timeScale: { borderColor: '#262a33', timeVisible: true, rightOffset: 6, tickMarkFormatter: fmtTick },
      crosshair: { mode: 0 },
      handleScale: { axisPressedMouseMove: true },
    });
    applyLocale();
    series = chart.addCandlestickSeries({
      upColor: '#1fbf75', downColor: '#f0525c', borderVisible: false,
      wickUpColor: '#1fbf75', wickDownColor: '#f0525c',
    });
    canvas = $('overlay');
    ctx = canvas.getContext('2d');
    requestAnimationFrame(drawZones);
  }

  function applyLocale() {
    chart.applyOptions({
      localization: {
        locale: I18n.locale(),
        priceFormatter: App.price,
        timeFormatter: tm => App.date(tm),
      },
    });
  }

  // ---------- calque des zones ----------
  function drawZones() {
    requestAnimationFrame(drawZones);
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
    for (const z of zones) {
      const yTop = series.priceToCoordinate(z.top), yBot = series.priceToCoordinate(z.bottom);
      let x = ts.logicalToCoordinate(z.startIndex);
      if (yTop == null || yBot == null || x == null) continue;
      x = Math.max(0, Math.min(paneW, x));
      const [r, g, b] = COLORS[z.type];
      const y = Math.min(yTop, yBot), hh = Math.max(2, Math.abs(yBot - yTop));
      ctx.fillStyle = `rgba(${r},${g},${b},${0.08 + (z.score / 100) * 0.22})`;
      ctx.fillRect(x, y, paneW - x, hh);
      ctx.fillStyle = `rgba(${r},${g},${b},0.9)`;
      ctx.fillRect(x, z.type === 'demand' ? y : y + hh - 1.5, paneW - x, 1.5); // bord proche
      const label = `${t(z.type === 'demand' ? 'zone.demandShort' : 'zone.supplyShort')} · ${z.score}`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.max(x + 4, paneW - tw - 8), y + hh / 2);
    }
    ctx.restore();
  }

  // ---------- liste ----------
  function recompute() {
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
    const z = banner && banner.zone;
    if (!z) { b.hidden = true; return; }
    b.hidden = false;
    b.className = 'banner ' + z.type + (banner.entering ? ' flash' : '');
    b.textContent = t(banner.entering ? 'banner.enters' : 'banner.inside', {
      sym: App.symbolName(), zone: zoneName(z), range: `${App.price(z.bottom)} – ${App.price(z.top)}`, s: z.score,
    });
  }

  function checkAlert(price, silent) {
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
    if (isClosed) {
      if (closed.length && closed[closed.length - 1].time === k.time) closed[closed.length - 1] = k;
      else closed.push(k);
      live = null;
      recompute();
    } else {
      live = k;
    }
    series.update(toBar(k));
    setPrice(k.close);
    renderList();
    checkAlert(k.close, false);
  }

  function applyHistory(rows) {
    live = rows.length ? rows[rows.length - 1] : null;
    closed = rows.slice(0, -1);
    series.setData(rows.map(toBar));
    recompute();
    if (live) { setPrice(live.close); renderList(); }
  }

  async function resync(myGen) {
    if (syncing) return;
    syncing = true;
    try {
      const rows = await Binance.fetchCandles(prefs.symbol, prefs.interval, 500);
      if (myGen === gen) applyHistory(rows);
    } catch (e) { /* nouvelle tentative à la prochaine reconnexion */ }
    if (myGen === gen) syncing = false;
  }

  async function load() {
    const myGen = ++gen;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    closed = []; live = null; zones = []; lastPrice = null; syncing = false; bannerKey = null; banner = null;
    alerter = Zones.createAlerter(Math.max(300, SECONDS[prefs.interval] || 3600));
    $('pair').textContent = App.symbolName();
    $('price').textContent = '—';
    renderBanner();
    renderList();
    setStatus('loading');
    let rows;
    try {
      rows = await Binance.fetchCandles(prefs.symbol, prefs.interval, 500);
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

  // ---------- contrôles ----------
  function syncAlerts() {
    const b = $('alerts');
    b.setAttribute('aria-pressed', String(!!prefs.alerts));
    b.textContent = t(prefs.alerts ? 'alerts.on' : 'alerts.off');
  }

  App.on('start', () => {
    createChart();

    const iv = $('intervals');
    App.setSeg(iv, prefs.interval);
    iv.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.dataset.v === prefs.interval) return;
      prefs.interval = b.dataset.v; App.save(); App.setSeg(iv, prefs.interval); load();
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

    load();
  });

  App.on('symbol', load);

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
    renderList();
    renderBanner();
    if (lastPrice != null) setPrice(lastPrice);
  });
})();
