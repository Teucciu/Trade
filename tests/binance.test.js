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
