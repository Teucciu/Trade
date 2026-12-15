/*
 * Données de marché Binance (publiques, sans clé) :
 *  - historique par l'API REST,
 *  - bougie en cours en direct par WebSocket.
 * Si l'hôte principal ne répond pas, on bascule sur les points d'accès
 * « market data » de Binance (binance.vision).
 */
(function (root) {
  'use strict';

  const REST_HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
  const WS_HOSTS = ['wss://stream.binance.com:9443', 'wss://data-stream.binance.vision'];

  const restUrl = (h, symbol, interval, limit) =>
    `${REST_HOSTS[h]}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  const wsUrl = (h, symbol, interval) =>
    `${WS_HOSTS[h]}/ws/${symbol.toLowerCase()}@kline_${interval}`;

  function parseKline(r) {
    return { time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] };
  }

  function parseWsKline(data) {
    let m;
    try { m = JSON.parse(data); } catch (e) { return null; }
    const k = m && m.k;
    if (!k) return null;
    return {
      candle: { time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v },
      isClosed: !!k.x,
    };
  }

  const INTERVAL_MS = { '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3, '1d': 86400e3 };
  let preferredHost = 0; // hôte qui a répondu en dernier (api.binance.com est refusé dans certains pays)

  async function getJson(pathAndQuery) {
    let lastErr;
    for (let n = 0; n < REST_HOSTS.length; n++) {
      const h = (preferredHost + n) % REST_HOSTS.length;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
      try {
        const res = await fetch(REST_HOSTS[h] + pathAndQuery, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        preferredHost = h;
        return data;
      } catch (e) { lastErr = e; } finally { if (timer) clearTimeout(timer); }
    }
    throw lastErr || new Error('Binance injoignable');
  }

  /** Les `limit` dernières bougies (la dernière est encore ouverte). */
  async function fetchCandles(symbol, interval, limit = 500) {
    const rows = await getJson(`/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
    return rows.map(parseKline);
  }

  /**
   * Historique long, page par page (1000 bougies max par requête), bougies
   * CLÔTURÉES seulement. Si la période dépasse `maxCandles`, elle est raccourcie
   * (truncated: true). onProgress(0..1).
   */
  async function fetchHistory(symbol, interval, fromMs, onProgress, maxCandles = 40000, nowMs = Date.now()) {
    const step = INTERVAL_MS[interval];
    let start = fromMs, truncated = false;
    if ((nowMs - start) / step > maxCandles) { start = nowMs - maxCandles * step; truncated = true; }
    const total = Math.max(1, Math.ceil((nowMs - start) / step));
    const candles = [];
    let cursor = start, last = -Infinity;
    for (;;) {
      const rows = await getJson(`/api/v3/klines?symbol=${symbol}&interval=${interval}&startTime=${Math.floor(cursor)}&limit=1000`);
      for (const r of rows) {
        if (r[0] <= last || r[6] >= nowMs) continue; // doublon ou bougie encore ouverte
        last = r[0];
        candles.push(parseKline(r));
      }
      if (onProgress) onProgress(Math.min(1, candles.length / total));
      if (rows.length < 1000 || candles.length >= maxCandles) break;
      cursor = rows[rows.length - 1][0] + 1;
    }
    if (onProgress) onProgress(1);
    return { candles: candles.slice(-maxCandles), truncated };
  }

  const WATCHDOG_MS = 15000; // Binance pousse la bougie toutes les 1–2 s : 15 s de silence = connexion morte

  /**
   * Abonnement au flux en direct. Reconnexion automatique (délai croissant),
   * en alternant les hôtes. `onReconnect` est appelé quand le flux revient
   * après une coupure (pour recharger l'historique manqué).
   * Retourne une fonction pour se désabonner.
   */
  function subscribe(symbol, interval, onCandle, onStatus, onReconnect) {
    let ws = null, stopped = false, host = 0, tries = 0, timer = null, dog = null, everOpened = false;
    const status = (s, kind) => onStatus && onStatus(s, kind);

    function kill() {
      clearTimeout(dog);
      if (!ws) return;
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch (e) { /* déjà fermé */ }
      ws = null;
    }
    function feed() {
      clearTimeout(dog);
      dog = setTimeout(() => { kill(); retry(); }, WATCHDOG_MS);
    }
    function open() {
      if (stopped) return;
      status(tries ? 'Reconnexion…' : 'Connexion…', 'wait');
      try { ws = new WebSocket(wsUrl(host, symbol, interval)); } catch (e) { return retry(); }
      ws.onopen = () => {
        tries = 0;
        status('En direct', 'live');
        feed();
        if (everOpened && onReconnect) onReconnect();
        everOpened = true;
      };
      ws.onmessage = ev => {
        feed();
        const p = parseWsKline(ev.data);
        if (p) onCandle(p.candle, p.isClosed);
      };
      ws.onerror = () => { kill(); retry(); };
      ws.onclose = () => { kill(); retry(); };
    }
    function retry() {
      if (stopped) return;
      clearTimeout(timer);
      tries++;
      if (tries % 2 === 0) host = (host + 1) % WS_HOSTS.length; // change d'hôte tous les 2 échecs
      status('Déconnecté — nouvelle tentative…', 'err');
      timer = setTimeout(open, Math.min(30000, 1000 * 2 ** Math.min(tries, 5)));
    }
    open();

    return function unsubscribe() {
      stopped = true;
      clearTimeout(timer);
      kill();
    };
  }

  const api = { INTERVAL_MS, parseKline, parseWsKline, restUrl, wsUrl, fetchCandles, fetchHistory, subscribe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Binance = api;
})(typeof window !== 'undefined' ? window : globalThis);
