/*
 * Données de marché OKX (publiques, sans clé) :
 *  - historique par l'API REST (300 bougies par requête, du plus récent au plus ancien),
 *  - bougie en cours en direct par WebSocket.
 * Même interface que l'ancien module Binance : objet global `Market`.
 */
(function (root) {
  'use strict';

  const REST = 'https://www.okx.com/api/v5/market';
  const WS_HOSTS = ['wss://ws.okx.com:8443', 'wss://ws.okx.com']; // port officiel, puis 443 (réseaux qui bloquent 8443)
  const WS_PATH = '/ws/v5/business';
  const BAR = { '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' };
  const INTERVAL_MS = { '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3, '1d': 86400e3 };
  const PAGE = 300;
  const config = { pauseMs: 105 }; // OKX : 20 requêtes / 2 s sur l'historique → au moins 105 ms entre deux requêtes

  const instId = symbol => symbol.replace(/USDT$/, '-USDT');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let lastRequest = 0;
  // n'attend que le reste du délai minimum (une requête lente a déjà « payé » l'attente)
  const pace = () => { const wait = lastRequest + config.pauseMs - Date.now(); return wait > 0 ? sleep(wait) : null; };

  function parseRow(r) {
    return {
      candle: { time: Math.floor(+r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] },
      isClosed: r[8] === '1',
    };
  }

  function parseWs(data) {
    if (data === 'pong') return [];
    let m;
    try { m = JSON.parse(data); } catch (e) { return []; }
    if (!m || !m.arg || !/^candle/.test(m.arg.channel || '') || !Array.isArray(m.data)) return [];
    return m.data.map(parseRow);
  }

  async function getJson(path, attempt = 0) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    let body;
    lastRequest = Date.now();
    try {
      const res = await fetch(REST + path, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      body = await res.json();
    } finally { if (timer) clearTimeout(timer); }
    if (body.code === '0') return body.data;
    if (body.code === '50011' && attempt < 3) { if (config.pauseMs) await sleep(1000 * (attempt + 1)); return getJson(path, attempt + 1); }
    throw new Error('OKX ' + body.code + ' ' + (body.msg || ''));
  }

  const candlesPath = (symbol, interval, limit) => `/candles?instId=${instId(symbol)}&bar=${BAR[interval]}&limit=${limit}`;
  const historyPath = (symbol, interval, after) => `/history-candles?instId=${instId(symbol)}&bar=${BAR[interval]}&after=${after}&limit=${PAGE}`;

  /** Les `limit` dernières bougies, de la plus ancienne à la plus récente (la dernière est encore ouverte). */
  async function fetchCandles(symbol, interval, limit = 500) {
    const byTime = new Map();
    let rows = await getJson(candlesPath(symbol, interval, Math.min(PAGE, limit)));
    for (const r of rows) byTime.set(+r[0], r);
    while (byTime.size < limit && rows.length) {
      const oldest = Math.min(...byTime.keys());
      if (config.pauseMs) await pace();
      rows = await getJson(historyPath(symbol, interval, oldest));
      const before = byTime.size;
      for (const r of rows) if (!byTime.has(+r[0])) byTime.set(+r[0], r);
      if (byTime.size === before) break;
    }
    return [...byTime.keys()].sort((a, b) => a - b).slice(-limit).map(t => parseRow(byTime.get(t)).candle);
  }

  /**
   * Historique long depuis `fromMs`, bougies CLÔTURÉES seulement, de la plus ancienne à la plus récente.
   * Au-delà de `maxCandles`, la période est raccourcie (truncated: true). onProgress(0..1).
   */
  async function fetchHistory(symbol, interval, fromMs, onProgress, maxCandles = 40000, nowMs = Date.now()) {
    const step = INTERVAL_MS[interval];
    let start = fromMs, truncated = false;
    if ((nowMs - start) / step > maxCandles) { start = nowMs - maxCandles * step; truncated = true; }
    const total = Math.max(1, Math.ceil((nowMs - start) / step));
    const byTime = new Map();
    let after = Math.floor(nowMs / step) * step + step; // tout ce qui précède la bougie suivante
    for (;;) {
      const rows = await getJson(historyPath(symbol, interval, after));
      let oldest = after;
      for (const r of rows) {
        const tm = +r[0];
        oldest = Math.min(oldest, tm);
        if (tm < start || r[8] !== '1') continue; // avant la période, ou bougie encore ouverte
        byTime.set(tm, r);
      }
      if (onProgress) onProgress(Math.min(1, byTime.size / total));
      if (!rows.length || oldest <= start || oldest >= after || byTime.size >= maxCandles) break;
      after = oldest;
      if (config.pauseMs) await pace();
    }
    if (onProgress) onProgress(1);
    const candles = [...byTime.keys()].sort((a, b) => a - b).map(t => parseRow(byTime.get(t)).candle);
    return { candles: candles.slice(-maxCandles), truncated };
  }

  const PING_MS = 20000;     // OKX coupe une connexion muette après 30 s
  const WATCHDOG_MS = 30000; // rien reçu (même pas « pong ») depuis 30 s = connexion morte

  /**
   * Abonnement au flux en direct. Reconnexion automatique (délai croissant), hôte de repli après 2 échecs.
   * `onReconnect` est appelé quand le flux revient après une coupure (pour recharger l'historique manqué).
   * Retourne une fonction pour se désabonner.
   */
  function subscribe(symbol, interval, onCandle, onStatus, onReconnect) {
    let ws = null, stopped = false, host = 0, tries = 0, timer = null, dog = null, pinger = null, everOpened = false;
    const status = code => onStatus && onStatus(code); // connecting | reconnecting | live | disconnected
    const arg = { channel: 'candle' + BAR[interval], instId: instId(symbol) };

    function kill() {
      clearTimeout(dog); clearTimeout(pinger);
      if (!ws) return;
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch (e) { /* déjà fermé */ }
      ws = null;
    }
    function feed() {
      clearTimeout(dog);
      dog = setTimeout(() => { kill(); retry(); }, WATCHDOG_MS);
    }
    function ping() {
      pinger = setTimeout(() => { try { ws && ws.send('ping'); } catch (e) { /* fermé */ } ping(); }, PING_MS);
    }
    function open() {
      if (stopped) return;
      status(tries ? 'reconnecting' : 'connecting');
      try { ws = new WebSocket(WS_HOSTS[host] + WS_PATH); } catch (e) { return retry(); }
      ws.onopen = () => {
        tries = 0;
        try { ws.send(JSON.stringify({ op: 'subscribe', args: [arg] })); } catch (e) { /* géré par onclose */ }
        status('live');
        feed(); ping();
        if (everOpened && onReconnect) onReconnect();
        everOpened = true;
      };
      ws.onmessage = ev => {
        feed();
        for (const p of parseWs(ev.data)) onCandle(p.candle, p.isClosed);
      };
      ws.onerror = () => { kill(); retry(); };
      ws.onclose = () => { kill(); retry(); };
    }
    function retry() {
      if (stopped) return;
      clearTimeout(timer);
      tries++;
      if (tries % 2 === 0) host = (host + 1) % WS_HOSTS.length;
      status('disconnected');
      timer = setTimeout(open, Math.min(30000, 1000 * 2 ** Math.min(tries, 5)));
    }
    open();

    return function unsubscribe() {
      stopped = true;
      clearTimeout(timer);
      kill();
    };
  }

  const api = { BAR, INTERVAL_MS, config, instId, parseRow, parseWs, fetchCandles, fetchHistory, subscribe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Market = api;
})(typeof window !== 'undefined' ? window : globalThis);
