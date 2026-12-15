/* Interface : graphique en direct, zones dessinées, liste et alertes. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const NAMES = { BTCUSDT: 'BTC/USDT', ETHUSDT: 'ETH/USDT' };
  const COLORS = { demand: [31, 191, 117], supply: [240, 82, 92] };
  const LABEL = { demand: 'Achat', supply: 'Vente' };

  // ---------- préférences (localStorage peut être indisponible) ----------
  const PREF_KEY = 'zones-trading-prefs';
  let prefs = { symbol: 'BTCUSDT', interval: '1h', impulse: '1.8', alerts: false };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (e) { /* ignore */ }
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

  // ---------- état ----------
  let closed = [];        // bougies clôturées (servent à la détection)
  let live = null;        // bougie en cours
  let zones = [];
  let insideKey = null;   // zone dans laquelle se trouve le prix (pour n'alerter qu'à l'entrée)
  let unsubscribe = null;
  let gen = 0;            // invalide les réponses d'un ancien chargement
  let lastPrice = null;

  // Lightweight Charts affiche l'heure UTC : on décale vers l'heure locale.
  const local = t => t - new Date(t * 1000).getTimezoneOffset() * 60;
  const toBar = k => ({ time: local(k.time), open: k.open, high: k.high, low: k.low, close: k.close });

  const fmt = p => {
    const d = p >= 1000 ? 1 : 2;
    return p.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  };

  // ---------- graphique ----------
  const chart = LightweightCharts.createChart($('chart'), {
    autoSize: true,
    layout: { background: { color: '#0e1014' }, textColor: '#8b93a1', fontSize: 12 },
    grid: { vertLines: { color: '#1a1d24' }, horzLines: { color: '#1a1d24' } },
    rightPriceScale: { borderColor: '#262a33' },
    timeScale: { borderColor: '#262a33', timeVisible: true, rightOffset: 8 },
    crosshair: { mode: 0 },
    localization: { locale: 'fr-FR', priceFormatter: fmt },
  });
  const series = chart.addCandlestickSeries({
    upColor: '#1fbf75', downColor: '#f0525c', borderVisible: false,
    wickUpColor: '#1fbf75', wickDownColor: '#f0525c',
  });

  // ---------- calque des zones ----------
  const canvas = $('overlay');
  const ctx = canvas.getContext('2d');
  function drawZones() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ts = chart.timeScale();
    const paneW = ts.width();
    const paneH = h - (ts.height ? ts.height() : 28);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, paneW, paneH); ctx.clip();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    for (const z of zones) {
      const yTop = series.priceToCoordinate(z.top);
      const yBot = series.priceToCoordinate(z.bottom);
      if (yTop == null || yBot == null) continue;
      let x = ts.logicalToCoordinate(z.startIndex);
      if (x == null) continue;
      x = Math.max(0, Math.min(paneW, x));
      const [r, g, b] = COLORS[z.type];
      const a = 0.08 + (z.score / 100) * 0.22;
      const y = Math.min(yTop, yBot), hh = Math.max(2, Math.abs(yBot - yTop));
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
      ctx.fillRect(x, y, paneW - x, hh);
      // bord « proche » (celui que le prix touche en premier) plus marqué
      ctx.fillStyle = `rgba(${r},${g},${b},0.9)`;
      ctx.fillRect(x, z.type === 'demand' ? y : y + hh - 1.5, paneW - x, 1.5);
      const label = `${LABEL[z.type]} · ${z.score}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = `rgba(${r},${g},${b},0.95)`;
      ctx.fillText(label, Math.max(x + 4, paneW - tw - 8), y + hh / 2);
    }
    ctx.restore();
    requestAnimationFrame(drawZones);
  }
  requestAnimationFrame(drawZones);

  // ---------- détection + panneau ----------
  function recompute() {
    zones = Zones.detectZones(closed, { impulse: +prefs.impulse });
    renderList();
  }

  function renderList() {
    const ol = $('zones');
    ol.textContent = '';
    if (lastPrice == null) return;
    const near = Zones.nearestZones(zones, lastPrice).slice(0, 6);
    if (!near.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = closed.length ? 'Aucune zone active. Essayez la détection « Large » ou une autre unité de temps.' : 'Analyse en cours…';
      ol.appendChild(li);
      return;
    }
    for (const z of near) {
      const li = document.createElement('li');
      if (z.distancePct === 0) li.className = 'inside';
      const dir = z.distancePct === 0 ? 'Prix dans la zone'
        : `à ${z.distancePct.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} % ${z.top < lastPrice ? 'sous' : 'au-dessus'}`;
      li.innerHTML =
        '<div class="zrow"><span class="tag"></span><span class="range"></span></div>' +
        '<div class="zrow meta"><span class="dist"></span><span class="note"></span></div>' +
        '<div class="bar"><i></i></div>';
      const tag = li.querySelector('.tag');
      tag.classList.add(z.type); tag.textContent = z.type === 'demand' ? "Zone d'achat" : 'Zone de vente';
      li.querySelector('.range').textContent = `${fmt(z.bottom)} – ${fmt(z.top)}`;
      li.querySelector('.dist').textContent = dir;
      li.querySelector('.note').textContent =
        `Note ${z.score}/100 · ${z.tests === 0 ? 'intacte' : `testée ${z.tests}×`}`;
      const bar = li.querySelector('.bar i');
      bar.classList.add(z.type); bar.style.width = z.score + '%';
      ol.appendChild(li);
    }
  }

  // ---------- alertes ----------
  let audio = null;
  function beep() {
    if (!audio) return;
    const t = audio.currentTime;
    [0, 0.25].forEach(d => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      o.start(t + d); o.stop(t + d + 0.22);
    });
  }

  function showBanner(z, entering) {
    const b = $('banner');
    if (!z) { b.hidden = true; return; }
    b.hidden = false;
    b.className = 'banner ' + z.type + (entering ? ' flash' : '');
    b.textContent = `${NAMES[prefs.symbol]} ${entering ? 'entre dans' : 'est dans'} une ${z.type === 'demand' ? "zone d'achat" : 'zone de vente'} : ${fmt(z.bottom)} – ${fmt(z.top)} (note ${z.score}/100)`;
  }

  function checkAlert(price, silent) {
    const z = Zones.zoneAt(zones, price);
    const key = z ? `${z.type}:${z.bottom}:${z.top}` : null;
    if (key === insideKey) return;
    insideKey = key;
    showBanner(z, !!z && !silent);
    if (z && !silent && prefs.alerts) {
      beep();
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(`${NAMES[prefs.symbol]} : ${z.type === 'demand' ? "zone d'achat" : 'zone de vente'}`,
            { body: `${fmt(z.bottom)} – ${fmt(z.top)} · note ${z.score}/100` });
        }
      } catch (e) { /* notifications indisponibles */ }
    }
  }

  // ---------- prix ----------
  function setPrice(p) {
    const el = $('price');
    el.classList.toggle('up', lastPrice != null && p > lastPrice);
    el.classList.toggle('down', lastPrice != null && p < lastPrice);
    lastPrice = p;
    el.textContent = fmt(p);
    document.title = `${fmt(p)} ${NAMES[prefs.symbol]} — Zones`;
  }

  function setStatus(text, cls) {
    const s = $('status');
    s.textContent = text;
    s.className = 'status ' + (cls || (text === 'En direct' ? 'live' : ''));
  }

  // ---------- flux ----------
  function onCandle(k, isClosed, myGen) {
    if (myGen !== gen) return;
    if (live && k.time > live.time) {           // message de clôture manqué
      closed.push(live); live = null; recompute();
    }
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

  async function load() {
    const myGen = ++gen;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    closed = []; live = null; zones = []; insideKey = null; lastPrice = null;
    $('price').textContent = '—';
    showBanner(null);
    renderList();
    setStatus('Chargement de l\'historique…');
    let rows;
    try {
      rows = await Binance.fetchCandles(prefs.symbol, prefs.interval, 500);
    } catch (e) {
      if (myGen !== gen) return;
      setStatus('Binance injoignable — vérifiez votre connexion', 'err');
      setTimeout(() => { if (myGen === gen) load(); }, 10000);
      return;
    }
    if (myGen !== gen) return;
    // la dernière bougie renvoyée est encore ouverte
    live = rows.length ? rows[rows.length - 1] : null;
    closed = rows.slice(0, -1);
    series.setData(rows.map(toBar));
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, rows.length - 150), to: rows.length + 8 });
    recompute();
    if (live) { setPrice(live.close); renderList(); checkAlert(live.close, true); }
    unsubscribe = Binance.subscribe(prefs.symbol, prefs.interval,
      (k, isClosed) => onCandle(k, isClosed, myGen),
      text => { if (myGen === gen) setStatus(text); });
  }

  // ---------- contrôles ----------
  function bindSeg(id, key) {
    const seg = $(id);
    const sync = () => seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === prefs[key])));
    seg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.dataset.v === prefs[key]) return;
      prefs[key] = b.dataset.v; savePrefs(); sync(); load();
    });
    sync();
  }
  bindSeg('symbols', 'symbol');
  bindSeg('intervals', 'interval');

  const sens = $('sensitivity');
  sens.value = prefs.impulse;
  if (sens.value !== prefs.impulse) { prefs.impulse = '1.8'; sens.value = '1.8'; }
  sens.addEventListener('change', () => {
    prefs.impulse = sens.value; savePrefs(); insideKey = null;
    recompute(); if (lastPrice != null) checkAlert(lastPrice, true);
  });

  const alertBtn = $('alerts');
  const syncAlerts = () => {
    alertBtn.setAttribute('aria-pressed', String(prefs.alerts));
    alertBtn.textContent = prefs.alerts ? 'Alertes : activées' : 'Alertes : désactivées';
  };
  alertBtn.addEventListener('click', () => {
    prefs.alerts = !prefs.alerts; savePrefs(); syncAlerts();
    if (prefs.alerts) {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); beep(); } catch (e) { /* pas de son */ }
      try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ignore */ }
    }
  });
  syncAlerts();
  // le navigateur n'autorise le son qu'après un clic : on prépare l'audio au premier clic
  document.addEventListener('click', () => {
    if (prefs.alerts && !audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* ignore */ } }
  }, { once: true });

  load();
})();
