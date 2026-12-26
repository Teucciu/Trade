const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../okx.js');
M.config.pauseMs = 0; // pas d'attente entre les pages pendant les tests
M.config.retryMs = 0;

const H = 3600e3;

test('symboles et timeframes au format OKX', () => {
  assert.equal(M.instId('BTCUSDT'), 'BTC-USDC');
  assert.equal(M.instId('ETHUSDT'), 'ETH-USDC');
  assert.deepEqual(M.BAR, { '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1Dutc' });
});

test('parseRow : tableau OKX → bougie (temps en secondes) + clôturée ?', () => {
  const r = M.parseRow(['1797354000000', '44994.4', '45164.7', '44805.1', '45111.6', '233.2', '1', '1', '1']);
  assert.deepEqual(r.candle, { time: 1797354000, open: 44994.4, high: 45164.7, low: 44805.1, close: 45111.6, volume: 233.2 });
  assert.equal(r.isClosed, true);
  assert.equal(M.parseRow(['1', '1', '1', '1', '1', '1', '1', '1', '0']).isClosed, false);
});

test('parseWs : message de bougie → bougies ; pong et événements ignorés', () => {
  const msg = JSON.stringify({ arg: { channel: 'candle1H', instId: 'BTC-USDT' }, data: [['3600000', '1', '2', '0.5', '1.5', '3', '0', '0', '0']] });
  const out = M.parseWs(msg);
  assert.equal(out.length, 1);
  assert.equal(out[0].candle.time, 3600);
  assert.equal(out[0].isClosed, false);
  assert.deepEqual(M.parseWs('pong'), []);
  assert.deepEqual(M.parseWs(JSON.stringify({ event: 'subscribe', arg: {} })), []);
  assert.deepEqual(M.parseWs('{oops'), []);
});

// --- faux serveur OKX : bougies du plus récent au plus ancien, la plus récente encore ouverte ---
function fakeOkx(t, { now = 10000 * H, step = H, errorOnce = null, failOnce = null, onCall = null } = {}) {
  const calls = [];
  const prev = globalThis.fetch;
  let errored = false;
  const lastOpen = Math.floor(now / step) * step; // bougie en cours
  globalThis.fetch = async url => {
    calls.push(url);
    if (onCall) onCall(url);
    if (failOnce && !errored) {
      errored = true;
      if (failOnce === 'network') throw new TypeError('Load failed');
      const status = failOnce === 'http429' ? 429 : 503;
      return { ok: false, status, json: async () => ({ code: status === 429 ? '50011' : '50001', msg: 'x', data: [] }) };
    }
    if (errorOnce && !errored) { errored = true; return { ok: true, status: 200, json: async () => ({ code: errorOnce, msg: 'x', data: [] }) }; }
    const u = new URL(url), q = u.searchParams;
    const limit = Math.min(300, +q.get('limit') || 100);
    const history = u.pathname.endsWith('/history-candles');
    let top = q.get('after') ? +q.get('after') - step : lastOpen;
    const rows = [];
    for (let tm = top; rows.length < limit && tm >= 0; tm -= step)
      rows.push([String(tm), '1', '2', '0.5', '1.5', '1', '1', '1', tm === lastOpen ? '0' : '1']);
    assert.ok(history || !q.get('after'));
    return { ok: true, status: 200, json: async () => ({ code: '0', msg: '', data: rows }) };
  };
  t.after(() => { globalThis.fetch = prev; });
  return calls;
}

test('fetchCandles : pages enchaînées, ordre croissant, sans doublon, la dernière est la bougie en cours', async t => {
  const now = 10000 * H;
  const calls = fakeOkx(t, { now });
  const rows = await M.fetchCandles('BTCUSDT', '1h', 700);
  assert.equal(rows.length, 700);
  const times = rows.map(k => k.time);
  assert.ok(times.every((x, i) => i === 0 || x - times[i - 1] === 3600));
  assert.equal(times.at(-1), now / 1000);
  assert.equal(calls.length, 3);
  assert.ok(calls[0].includes('/api/v5/market/candles?instId=BTC-USDC&bar=1H'));
  assert.ok(calls[1].includes('/history-candles') && calls[1].includes('after='));
});

test('fetchHistory : bougies clôturées seulement, depuis la date demandée, progression jusqu\'à 1', async t => {
  const now = 10000 * H;
  fakeOkx(t, { now });
  const seen = [];
  const r = await M.fetchHistory('ETHUSDT', '1h', now - 2500 * H, p => seen.push(p), 40000, now + 10);
  assert.equal(r.candles.length, 2500);
  const times = r.candles.map(k => k.time);
  assert.equal(new Set(times).size, times.length);
  assert.ok(times.every((x, i) => i === 0 || x - times[i - 1] === 3600));
  assert.equal(times[0], (now - 2500 * H) / 1000);
  assert.equal(times.at(-1), now / 1000 - 3600); // bougie en cours exclue
  assert.equal(r.truncated, false);
  assert.ok(seen.length >= 3 && seen.at(-1) === 1);
});

test('fetchHistory : plafond de bougies → période raccourcie', async t => {
  const now = 10000 * H;
  fakeOkx(t, { now });
  const r = await M.fetchHistory('BTCUSDT', '1h', now - 5000 * H, null, 1500, now + 10);
  assert.ok(r.candles.length <= 1500 && r.candles.length >= 1499);
  assert.equal(r.truncated, true);
});

test('erreurs API : trop de requêtes → nouvelle tentative ; autre erreur → refus', async t => {
  fakeOkx(t, { errorOnce: '50011' });
  const rows = await M.fetchCandles('BTCUSDT', '1h', 10);
  assert.equal(rows.length, 10);
  t.after(() => {});
});
test('erreurs API : code inconnu → erreur', async t => {
  fakeOkx(t, { errorOnce: '51001' });
  await assert.rejects(M.fetchCandles('BTCUSDT', '1h', 10));
});

// --- flux : faux WebSocket + horloge simulée ---
class FakeWS {
  constructor(url) { this.url = url; this.sent = []; FakeWS.all.push(this); }
  send(x) { this.sent.push(x); }
  close() { this.closed = true; }
}
function setupFake(t) {
  FakeWS.all = [];
  const prev = globalThis.WebSocket;
  globalThis.WebSocket = FakeWS;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => { globalThis.WebSocket = prev; });
}
const cmsg = (time, confirm) => ({ data: JSON.stringify({ arg: { channel: 'candle1H', instId: 'BTC-USDT' }, data: [[String(time * 1000), '1', '1', '1', '1', '1', '1', '1', confirm]] }) });

test('flux : abonnement envoyé à l\'ouverture, bougies transmises, ping régulier', t => {
  setupFake(t);
  const got = [];
  const stop = M.subscribe('BTCUSDT', '1h', (k, closed) => got.push([k.time, closed]), () => {});
  const ws = FakeWS.all[0];
  assert.equal(ws.url, 'wss://ws.okx.com:8443/ws/v5/business');
  ws.onopen();
  assert.deepEqual(JSON.parse(ws.sent[0]), { op: 'subscribe', args: [{ channel: 'candle1H', instId: 'BTC-USDC' }] });
  ws.onmessage(cmsg(3600, '0'));
  ws.onmessage(cmsg(3600, '1'));
  assert.deepEqual(got, [[3600, false], [3600, true]]);
  t.mock.timers.tick(20000);
  assert.equal(ws.sent.at(-1), 'ping');
  ws.onmessage({ data: 'pong' });
  stop();
});

test('flux : silence de 30 s → reconnexion ; 2 échecs → hôte de repli ; reconnexion signalée', t => {
  setupFake(t);
  const statuses = [];
  let reconnects = 0;
  const stop = M.subscribe('BTCUSDT', '1h', () => {}, s => statuses.push(s), () => reconnects++);
  FakeWS.all[0].onopen();
  FakeWS.all[0].onmessage(cmsg(3600, '0'));
  // les pings ne répondent plus : rien reçu pendant 30 s
  t.mock.timers.tick(31000);
  assert.ok(FakeWS.all[0].closed);
  assert.equal(statuses.at(-1), 'disconnected');
  t.mock.timers.tick(5000);
  assert.equal(FakeWS.all.length, 2);
  FakeWS.all[1].onclose();                   // 2e échec d'affilée → change d'hôte
  t.mock.timers.tick(10000);
  assert.equal(FakeWS.all[2].url, 'wss://ws.okx.com/ws/v5/business');
  FakeWS.all[2].onopen();
  assert.equal(reconnects, 1);
  stop();
  t.mock.timers.tick(120000);
  assert.equal(FakeWS.all.length, 3);
});

for (const failOnce of ['http429', 'http503', 'network']) {
  test(`requête réessayée après une panne passagère (${failOnce}) : le chargement aboutit`, async t => {
    const calls = fakeOkx(t, { failOnce });
    const rows = await M.fetchCandles('BTCUSDT', '1h', 400);
    assert.equal(rows.length, 400);
    assert.equal(calls.length, 3);
  });
}

test('deux chargements en même temps respectent ensemble le rythme OKX (file unique)', async t => {
  const stamps = [];
  fakeOkx(t, { onCall: () => stamps.push(Date.now()) });
  M.config.pauseMs = 40;
  t.after(() => { M.config.pauseMs = 0; });
  await Promise.all([M.fetchCandles('BTCUSDT', '1h', 900), M.fetchCandles('ETHUSDT', '1h', 900)]);
  assert.equal(stamps.length, 6); // 3 pages de 300 par actif
  stamps.sort((a, b) => a - b);
  for (let i = 1; i < stamps.length; i++) assert.ok(stamps[i] - stamps[i - 1] >= 35, 'écart ' + (stamps[i] - stamps[i - 1]) + ' ms');
});

test('fetchTicker : dernier prix (taux USDC → EUR) ; erreur OKX → exception', async t => {
  const prev = globalThis.fetch;
  t.after(() => { globalThis.fetch = prev; });
  let url;
  globalThis.fetch = async u => { url = u; return { ok: true, status: 200, json: async () => ({ code: '0', data: [{ instId: 'USDC-EUR', last: '0.928' }] }) }; };
  assert.equal(await M.fetchTicker('USDC-EUR'), 0.928);
  assert.match(url, /\/ticker\?instId=USDC-EUR$/);
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ code: '51001', msg: 'x', data: [] }) });
  await assert.rejects(M.fetchTicker('XXX-EUR'));
});

test('limitOrder : prix et quantité au pas OKX, minimum respecté', () => {
  assert.deepEqual(M.limitOrder('BTCUSDT', 'buy', 44690.87, 500), { price: 44690.8, qty: 0.01118, ok: true });
  assert.deepEqual(M.limitOrder('ETHUSDT', 'buy', 1400.129, 5), { price: 1400.12, qty: 0.0035, ok: true });
  assert.equal(M.limitOrder('BTCUSDT', 'buy', 44690, 0.3).ok, false);           // < 0,00001 BTC
  assert.deepEqual(M.limitOrder('BTCUSDT', 'sell', 45437.21, 0.011284), { price: 45437.3, qty: 0.01128, ok: true });
  assert.deepEqual(M.limitOrder('BTCUSDT', 'sell', 45437.2, 0.01), { price: 45437.2, qty: 0.01, ok: true });   // déjà au pas : inchangé
});

test('countdown : temps avant la fin de la bougie', () => {
  const O = require('../okx.js'), at = (h, m, s) => Date.UTC(2026, 11, 22, h, m, s);
  assert.equal(O.countdown('15m', at(10, 14, 55)), '00:05');
  assert.equal(O.countdown('1h', at(10, 0, 0)), '60:00');
  assert.equal(O.countdown('1h', at(10, 47, 55)), '12:05');
  assert.equal(O.countdown('4h', at(20, 47, 55)), '3:12:05'); // bougie de 20 h à minuit UTC
  assert.equal(O.countdown('1d', at(23, 59, 59)), '0:00:01');
});

test('flux bloqué : le prix est relu toutes les 10 s, puis le direct reprend la main', async t => {
  setupFake(t);
  const calls = fakeOkx(t), got = [], st = [];
  const stop = M.subscribe('BTCUSDT', '1h', k => got.push(k.time), s => st.push(s));
  const turn = async ms => { t.mock.timers.tick(ms); for (let i = 0; i < 40; i++) await Promise.resolve(); };
  FakeWS.all[0].onerror();
  await turn(9000);
  assert.equal(calls.length, 0); // une coupure courte ne demande rien
  await turn(1500);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes('/candles?instId=BTC-USDC&bar=1H&limit=2'));
  assert.equal(got.length, 2);
  assert.equal(st.at(-1), 'slow');
  await turn(10000);
  assert.equal(calls.length, 2);
  assert.equal(st.at(-1), 'slow'); // les essais ratés du flux ne rallument pas l'alerte
  while (!FakeWS.all.at(-1).onopen) await turn(500);
  FakeWS.all.at(-1).onopen();
  assert.equal(st.at(-1), 'live');
  const n = calls.length;
  await turn(25000);
  assert.equal(calls.length, n);
  stop();
});

test('retour du réseau ou de l\'app : reconnexion immédiate si le flux est muet', t => {
  FakeWS.all = [];
  const prev = globalThis.WebSocket, on = {};
  globalThis.WebSocket = FakeWS;
  globalThis.document = { hidden: false, addEventListener: (e, f) => { on[e] = f; }, removeEventListener: e => { delete on[e]; } };
  globalThis.addEventListener = (e, f) => { on[e] = f; }; globalThis.removeEventListener = e => { delete on[e]; };
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.after(() => { globalThis.WebSocket = prev; delete globalThis.document; delete globalThis.addEventListener; delete globalThis.removeEventListener; });
  const stop = M.subscribe('BTCUSDT', '1h', () => {}, () => {});
  FakeWS.all[0].onopen();
  t.mock.timers.tick(3000); on.online();
  assert.equal(FakeWS.all.length, 1); // il parlait il y a 3 s : on n'y touche pas
  t.mock.timers.tick(6000); document.hidden = true; on.visibilitychange();
  assert.equal(FakeWS.all.length, 1); // app cachée : on attend
  document.hidden = false; on.visibilitychange();
  assert.equal(FakeWS.all.length, 2);
  assert.equal(FakeWS.all[0].closed, true);
  FakeWS.all[1].onerror(); on.online(); // en attente d'un nouvel essai : tout de suite
  assert.equal(FakeWS.all.length, 3);
  on.online(); // essai en cours : on n'en lance pas un autre
  assert.equal(FakeWS.all.length, 3);
  stop();
  assert.deepEqual(Object.keys(on), []);
});

test('port bloqué : l\'autre adresse est essayée tout de suite, puis retenue', t => {
  setupFake(t);
  const urls = () => FakeWS.all.map(w => new URL(w.url).host);
  let stop = M.subscribe('BTCUSDT', '1h', () => {}, () => {});
  const first = urls()[0], other = first === 'ws.okx.com' ? 'ws.okx.com:8443' : 'ws.okx.com';
  t.mock.timers.tick(6100); t.mock.timers.tick(600); // aucune réponse : on n'attend pas la minute du navigateur
  assert.deepEqual(urls(), [first, other]);
  FakeWS.all[1].onerror();
  t.mock.timers.tick(2500);
  assert.deepEqual(urls(), [first, other, first]);
  FakeWS.all[2].onerror();
  t.mock.timers.tick(4500);
  FakeWS.all[3].onopen();
  FakeWS.all[3].onclose(); // il marchait : la même adresse d'abord
  t.mock.timers.tick(600);
  assert.deepEqual(urls().slice(3), [other, other]);
  stop();
  stop = M.subscribe('BTCUSDT', '4h', () => {}, () => {}); // nouveau graphique : la bonne adresse du premier coup
  assert.equal(urls().at(-1), other);
  FakeWS.all.at(-1).onerror(); t.mock.timers.tick(600); FakeWS.all.at(-1).onopen(); // remise à zéro pour les autres tests
  stop();
  assert.equal(urls().at(-1), first);
});
