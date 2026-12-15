const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../binance.js');

test('parseKline : tableau REST Binance → bougie (temps en secondes)', () => {
  const row = [1700000000000, '37000.10', '37100.00', '36900.50', '37050.00', '12.3', 1700003599999, '0', 10, '0', '0', '0'];
  assert.deepEqual(B.parseKline(row), { time: 1700000000, open: 37000.1, high: 37100, low: 36900.5, close: 37050, volume: 12.3 });
});

test('parseWsKline : message WebSocket → bougie + clôturée ?', () => {
  const msg = JSON.stringify({ e: 'kline', s: 'BTCUSDT', k: { t: 1700000000000, o: '1', h: '3', l: '0.5', c: '2', v: '4', x: false } });
  assert.deepEqual(B.parseWsKline(msg), { candle: { time: 1700000000, open: 1, high: 3, low: 0.5, close: 2, volume: 4 }, isClosed: false });
  assert.equal(B.parseWsKline('{"result":null,"id":1}'), null);
  assert.equal(B.parseWsKline('pas du json'), null);
});

test('URLs : symbole en minuscules pour le flux, hôtes de repli présents', () => {
  assert.equal(B.wsUrl(0, 'BTCUSDT', '1h'), 'wss://stream.binance.com:9443/ws/btcusdt@kline_1h');
  assert.equal(B.wsUrl(1, 'ETHUSDT', '5m'), 'wss://data-stream.binance.vision/ws/ethusdt@kline_5m');
  assert.equal(B.restUrl(1, 'BTCUSDT', '4h', 500), 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=4h&limit=500');
});

// --- flux : faux WebSocket + horloge simulée ---
class FakeWS {
  constructor(url) { this.url = url; FakeWS.all.push(this); }
  close() { this.closed = true; }
}
function setupFake(t) {
  FakeWS.all = [];
  const prev = globalThis.WebSocket;
  globalThis.WebSocket = FakeWS;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => { globalThis.WebSocket = prev; });
}
const kmsg = (time, x) => ({ data: JSON.stringify({ k: { t: time * 1000, o: '1', h: '1', l: '1', c: '1', v: '1', x } }) });

test('flux : silence de 15 s → reconnexion automatique', t => {
  setupFake(t);
  const statuses = [];
  const stop = B.subscribe('BTCUSDT', '1h', () => {}, s => statuses.push(s));
  FakeWS.all[0].onopen();
  FakeWS.all[0].onmessage(kmsg(1, false));
  t.mock.timers.tick(14000);
  assert.equal(FakeWS.all.length, 1);
  t.mock.timers.tick(2000);                 // 16 s sans message
  assert.ok(FakeWS.all[0].closed);
  assert.equal(statuses.at(-1), 'disconnected');
  t.mock.timers.tick(5000);
  assert.equal(FakeWS.all.length, 2);       // nouvelle connexion ouverte
  stop();
});

test('flux : signale une reconnexion (pour recharger l\'historique), pas la 1re connexion', t => {
  setupFake(t);
  let reconnects = 0;
  const stop = B.subscribe('BTCUSDT', '1h', () => {}, () => {}, () => reconnects++);
  FakeWS.all[0].onopen();
  assert.equal(reconnects, 0);
  FakeWS.all[0].onclose();
  t.mock.timers.tick(5000);
  FakeWS.all[1].onopen();
  assert.equal(reconnects, 1);
  stop();
  t.mock.timers.tick(60000);                // désabonné : plus rien ne se rouvre
  assert.equal(FakeWS.all.length, 2);
});

// --- historique paginé ---
function fakeBinance(t, { blockFirstHost = false, step = 3600e3, now = 10000 * 3600e3 } = {}) {
  const calls = [];
  const prev = globalThis.fetch;
  globalThis.fetch = async url => {
    calls.push(url);
    if (blockFirstHost && url.startsWith('https://api.binance.com')) return { ok: false, status: 451, json: async () => ({}) };
    const q = new URL(url).searchParams;
    const start = +q.get('startTime'), limit = +q.get('limit');
    const rows = [];
    for (let tm = Math.ceil(start / step) * step; rows.length < limit && tm <= now; tm += step)
      rows.push([tm, '1', '2', '0.5', '1.5', '1', tm + step - 1]);
    return { ok: true, status: 200, json: async () => rows };
  };
  t.after(() => { globalThis.fetch = prev; });
  return calls;
}

test('fetchHistory : pages enchaînées, sans doublon, bougie en cours retirée', async t => {
  const H = 3600e3, now = 10000 * H;
  const calls = fakeBinance(t, { now });
  const seen = [];
  const r = await B.fetchHistory('BTCUSDT', '1h', now - 2500 * H, p => seen.push(p), 40000, now + 10);
  assert.equal(calls.length, 3);
  assert.equal(r.candles.length, 2500);                 // 2501 bougies dont la dernière encore ouverte
  const times = r.candles.map(k => k.time);
  assert.equal(new Set(times).size, times.length);
  assert.ok(times.every((x, i) => i === 0 || x - times[i - 1] === 3600));
  assert.equal(r.truncated, false);
  assert.ok(seen.length >= 3 && seen.at(-1) === 1);
});

test('fetchHistory : plafond de bougies → période raccourcie', async t => {
  const H = 3600e3, now = 10000 * H;
  fakeBinance(t, { now });
  const r = await B.fetchHistory('BTCUSDT', '1h', now - 5000 * H, null, 1500, now + 10);
  assert.ok(r.candles.length <= 1500 && r.candles.length >= 1499);
  assert.equal(r.truncated, true);
});

test('fetchHistory : hôte principal refusé (pays) → serveur de repli, retenu pour les pages suivantes', async t => {
  const H = 3600e3, now = 10000 * H;
  const calls = fakeBinance(t, { now, blockFirstHost: true });
  const r = await B.fetchHistory('ETHUSDT', '1h', now - 2500 * H, null, 40000, now + 10);
  assert.equal(r.candles.length, 2500);
  assert.equal(calls.filter(u => u.startsWith('https://api.binance.com')).length, 1);
});
