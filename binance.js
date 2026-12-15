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

  async function fetchCandles(symbol, interval, limit = 500) {
    let lastErr;
    for (let h = 0; h < REST_HOSTS.length; h++) {
      try {
        const res = await fetch(restUrl(h, symbol, interval, limit));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const rows = await res.json();
        return rows.map(parseKline);
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Binance injoignable');
  }

  /**
   * Abonnement au flux en direct. Reconnexion automatique (délai croissant),
   * en alternant les hôtes. Retourne une fonction pour se désabonner.
   */
  function subscribe(symbol, interval, onCandle, onStatus) {
    let ws = null, stopped = false, host = 0, tries = 0, timer = null;
    const status = s => onStatus && onStatus(s);

    function open() {
      if (stopped) return;
      status(tries ? 'Reconnexion…' : 'Connexion…');
      try { ws = new WebSocket(wsUrl(host, symbol, interval)); } catch (e) { return retry(); }
      ws.onopen = () => { tries = 0; status('En direct'); };
      ws.onmessage = ev => {
        const p = parseWsKline(ev.data);
        if (p) onCandle(p.candle, p.isClosed);
      };
      ws.onerror = () => { try { ws.close(); } catch (e) { /* déjà fermé */ } };
      ws.onclose = () => { if (!stopped) retry(); };
    }
    function retry() {
      tries++;
      if (tries % 2 === 0) host = (host + 1) % WS_HOSTS.length; // change d'hôte tous les 2 échecs
      status('Déconnecté — nouvelle tentative…');
      timer = setTimeout(open, Math.min(30000, 1000 * 2 ** Math.min(tries, 5)));
    }
    open();

    return function unsubscribe() {
      stopped = true;
      clearTimeout(timer);
      if (ws) { ws.onclose = null; try { ws.close(); } catch (e) { /* rien */ } }
    };
  }

  const api = { parseKline, parseWsKline, restUrl, wsUrl, fetchCandles, subscribe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Binance = api;
})(typeof window !== 'undefined' ? window : globalThis);
