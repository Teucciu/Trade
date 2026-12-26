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
  const WS_PATH = '/ws/v5/business', WS_PUBLIC = '/ws/v5/public';
  const BAR = { '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' };
  const INTERVAL_MS = { '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3, '1d': 86400e3 };
  const PAGE = 300;
  /** Temps avant la fin de la bougie en cours : « 12:05 », ou « 3:12:05 » au-delà d'une heure (bougies calées sur l'heure UTC). */
  function countdown(interval, now) {
    const iv = INTERVAL_MS[interval], s = Math.ceil((iv - (now % iv)) / 1000), two = n => String(n).padStart(2, '0');
    return (iv > 3600e3 ? Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) : two(Math.floor(s / 60))) + ':' + two(s % 60);
  }
  // OKX : 20 requêtes / 2 s sur l'historique → au moins 105 ms entre deux requêtes ; retryMs : attente avant de réessayer
  const config = { pauseMs: 105, retryMs: 1000, retries: 3 };

  /** Marché OKX d'une crypto de l'app ('BTCUSDT', nom interne) : celui où l'utilisateur trade, en USDC. Un nom complet ('BTC-EUR') passe tel quel. */
  const instId = symbol => (symbol.includes('-') ? symbol : symbol.replace(/USDT$/, '-USDC'));
  /** Marché lu par le calcul des chances (pair.js) : USDT. */
  const model = symbol => symbol.replace(/USDT$/, '-USDT');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // File unique pour toutes les requêtes (chart + backtest en même temps) : chacune attend son tour,
  // seulement le reste du délai minimum depuis la précédente.
  let lastRequest = 0, slot = Promise.resolve();
  const pace = () => (slot = slot.then(async () => {
    const wait = lastRequest + config.pauseMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
  }));

  function parseRow(r) {
    return {
      candle: { time: Math.floor(+r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] },
      isClosed: r[8] === '1',
    };
  }

  function parseData(data, channel) {
    if (data === 'pong') return [];
    let m;
    try { m = JSON.parse(data); } catch (e) { return []; }
    return m && m.arg && channel.test(m.arg.channel || '') && Array.isArray(m.data) ? m.data : [];
  }
  const parseWs = data => parseData(data, /^candle/).map(parseRow);
  /** Échange : heure (ms), quantité, et buy = l'acheteur a pris le prix du vendeur. */
  const parseTrade = r => ({ time: +r.ts, size: +r.sz, buy: r.side === 'buy' });

  /** GET avec réessai (jusqu'à config.retries fois) si OKX limite (429 / 50011), est en panne (5xx) ou si le réseau coupe. */
  async function getJson(path) {
    for (let attempt = 0; ; attempt++) {
      await pace();
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
      let res, body, err;
      try {
        res = await fetch(REST + path, ctrl ? { signal: ctrl.signal } : undefined);
        if (res.ok) body = await res.json();
      } catch (e) { err = e; } finally { if (timer) clearTimeout(timer); }
      if (body && body.code === '0') return body.data;
      const passing = err || res.status === 429 || res.status >= 500 || (body && body.code === '50011');
      if (!passing || attempt >= config.retries) {
        if (err) throw err;
        throw new Error(body ? 'OKX ' + body.code + ' ' + (body.msg || '') : 'HTTP ' + res.status);
      }
      if (config.retryMs) await sleep(config.retryMs * (attempt + 1));
    }
  }

  /** Dernier prix d'un marché OKX, ex. 'USDC-EUR' (taux de conversion). */
  async function fetchTicker(id) {
    const data = await getJson(`/ticker?instId=${id}`);
    const last = data && data[0] ? +data[0].last : NaN;
    if (!(last > 0)) throw new Error('OKX ticker ' + id);
    return last;
  }

  // pas de prix et de quantité OKX (spot) ; quantité affichée arrondie vers le bas
  const LOTS = { BTCUSDT: { pdec: 1, qdec: 5, min: 0.00001 }, ETHUSDT: { pdec: 2, qdec: 4, min: 0.001 } };
  /**
   * Ordre limite prêt à saisir sur OKX. Achat : `amount` = budget en USDC, prix arrondi vers le bas.
   * Vente : `amount` = quantité détenue, prix arrondi vers le haut (jamais sous l'objectif).
   */
  function limitOrder(symbol, side, price, amount) {
    const r = LOTS[symbol] || LOTS.BTCUSDT, pf = 10 ** r.pdec, qf = 10 ** r.qdec;
    const p = side === 'buy' ? Math.floor(price * pf + 1e-6) / pf : Math.ceil(price * pf - 1e-6) / pf;
    const q = Math.floor((side === 'buy' ? amount / p : amount) * qf + 1e-9) / qf;
    return { price: +p.toFixed(r.pdec), qty: +q.toFixed(r.qdec), ok: q >= r.min };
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
    }
    if (onProgress) onProgress(1);
    const candles = [...byTime.keys()].sort((a, b) => a - b).map(t => parseRow(byTime.get(t)).candle);
    return { candles: candles.slice(-maxCandles), truncated };
  }

  const PING_MS = 20000;     // OKX coupe une connexion muette après 30 s
  const WATCHDOG_MS = 30000; // rien reçu (même pas « pong ») depuis 30 s = connexion morte
  const OPEN_MS = 6000;      // pas ouverte en 6 s = port bloqué, on essaie l'autre adresse
  const SLOW_MS = 10000;     // sans flux depuis 10 s : prix relu par simple requête, toutes les 10 s
  const QUIET_MS = 5000;     // au retour du réseau ou de l'app : flux muet depuis 5 s = à rouvrir tout de suite

  /**
   * Abonnement au flux en direct. Reconnexion automatique (délai croissant) ; adresse qui ne répond pas : on passe à l'autre.
   * `onReconnect` est appelé quand le flux revient après une coupure (pour recharger l'historique manqué).
   * Flux bloqué ou coupé plus de 10 s : les 2 dernières bougies sont relues par simple requête (état « slow »).
   * Retourne une fonction pour se désabonner.
   */
  function subscribe(symbol, interval, onCandle, onStatus, onReconnect) {
    let live = false, slow = false, on = true, timer = null;
    const status = code => onStatus && onStatus(code);
    const poll = async () => {
      let list = null;
      try { list = await fetchCandles(symbol, interval, 2); } catch (e) { /* réseau coupé aussi */ }
      if (!on || live) return;
      timer = setTimeout(poll, SLOW_MS);
      if (list) { slow = true; status('slow'); for (const k of list) onCandle(k, false); } else if (slow) { slow = false; status('disconnected'); }
    };
    timer = setTimeout(poll, SLOW_MS);
    const stop = stream(WS_PATH, { channel: 'candle' + BAR[interval], instId: instId(symbol) }, data => { for (const p of parseWs(data)) onCandle(p.candle, p.isClosed); }, code => {
      if (code === 'live') { live = true; slow = false; clearTimeout(timer); } else if (live) { live = false; timer = setTimeout(poll, SLOW_MS); }
      if (!slow) status(code);
    }, onReconnect);
    return () => { on = false; clearTimeout(timer); stop(); };
  }

  /** Échanges en direct : les 500 derniers d'abord, puis le flux. onTrades([{ time, size, buy }]). Retourne une fonction pour arrêter. */
  function subscribeTrades(symbol, onTrades) {
    let on = true;
    getJson(`/trades?instId=${instId(symbol)}&limit=500`).then(k => { if (on) onTrades(k.map(parseTrade)); }).catch(() => { /* le flux suffit */ });
    const stop = stream(WS_PUBLIC, { channel: 'trades', instId: instId(symbol) }, data => { const k = parseData(data, /^trades$/); if (k.length) onTrades(k.map(parseTrade)); });
    return () => { on = false; stop(); };
  }

  let best = 0; // adresse qui a marché en dernier : la bonne du premier coup au prochain flux
  function stream(path, arg, onData, onStatus, onReconnect) {
    let ws = null, stopped = false, host = best, opened = false, tries = 0, timer = null, dog = null, pinger = null, everOpened = false, heard = 0;
    const status = code => onStatus && onStatus(code); // connecting | reconnecting | live | disconnected

    function kill() {
      clearTimeout(dog); clearTimeout(pinger);
      if (!ws) return;
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try { ws.close(); } catch (e) { /* déjà fermé */ }
      ws = null;
    }
    function feed() {
      heard = Date.now();
      clearTimeout(dog);
      dog = setTimeout(() => { kill(); retry(); }, WATCHDOG_MS);
    }
    function ping() {
      pinger = setTimeout(() => { try { ws && ws.send('ping'); } catch (e) { /* fermé */ } ping(); }, PING_MS);
    }
    function open() {
      if (stopped) return;
      heard = Date.now();
      status(tries ? 'reconnecting' : 'connecting');
      opened = false;
      try { ws = new WebSocket(WS_HOSTS[host] + path); } catch (e) { return retry(); }
      dog = setTimeout(() => { kill(); retry(); }, OPEN_MS);
      ws.onopen = () => {
        tries = 0; opened = true; best = host;
        try { ws.send(JSON.stringify({ op: 'subscribe', args: [arg] })); } catch (e) { /* géré par onclose */ }
        status('live');
        feed(); ping();
        if (everOpened && onReconnect) onReconnect();
        everOpened = true;
      };
      ws.onmessage = ev => {
        feed();
        onData(ev.data);
      };
      ws.onerror = () => { kill(); retry(); };
      ws.onclose = () => { kill(); retry(); };
    }
    function retry() {
      if (stopped) return;
      clearTimeout(timer);
      tries++;
      if (!opened) host = (host + 1) % WS_HOSTS.length;
      status('disconnected');
      timer = setTimeout(open, tries === 1 ? 500 : Math.min(30000, 1000 * 2 ** Math.min(tries - 1, 5)));
    }
    /** Réseau revenu, ou app de nouveau à l'écran : ne pas attendre le prochain essai. */
    function wake() {
      if (stopped || document.hidden || (ws && Date.now() - heard < QUIET_MS)) return;
      clearTimeout(timer); kill(); tries = 0; open();
    }
    const page = typeof document !== 'undefined';
    if (page) { document.addEventListener('visibilitychange', wake); root.addEventListener('online', wake); }
    open();

    return function unsubscribe() {
      stopped = true;
      if (page) { document.removeEventListener('visibilitychange', wake); root.removeEventListener('online', wake); }
      clearTimeout(timer);
      kill();
    };
  }

  const api = { BAR, INTERVAL_MS, countdown, config, instId, model, parseRow, parseWs, parseTrade, fetchCandles, fetchHistory, fetchTicker, limitOrder, subscribe, subscribeTrades };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Market = api;
})(typeof window !== 'undefined' ? window : globalThis);
