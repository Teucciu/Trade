const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

// feed.js dans un faux navigateur : bougies fabriquées, requêtes comptées
function boot() {
  const now = Math.floor(Date.now() / 1000), H = 3600, calls = { candles: 0, history: 0 }, handlers = {};
  const mk = (n, step) => Array.from({ length: n }, (_, i) => { const t = Math.floor(now / step) * step - (n - 1 - i) * step, p = 100 + 5 * Math.sin(i / 9); return { time: t, open: p, high: p * 1.01, low: p * 0.99, close: p, volume: 10 }; });
  const ctx = {
    console, Date, Math, Promise, setTimeout, setInterval: () => 0, document: { addEventListener() {}, hidden: false },
    App: { prefs: { symbol: 'BTCUSDT' }, SYMBOLS: ['BTCUSDT', 'ETHUSDT'], cfg: () => require('../ladder.js').normalize({}), on: (e, f) => { (handlers[e] = handlers[e] || []).push(f); }, emit: (e, v) => (handlers[e] || []).forEach(f => f(v)) },
    Market: { fetchCandles: async (s, iv, n) => { calls.candles++; return mk(n, iv === '1d' ? 86400 : H); }, fetchHistory: async () => { calls.history++; return { candles: mk(1600, H) }; } },
    Rebound: require('../rebound.js'), Phase: require('../phase.js'),
  };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(__dirname + '/../feed.js', 'utf8'), ctx);
  // comme home-view.js : chaque mise à jour relance la simulation
  ctx.App.on('feed', s => { if (s === 'BTCUSDT') ctx.Feed.sim(s); });
  return { ctx, calls };
}

test('feed : pas de boucle entre load et sim, une seule requête d\'historique', async () => {
  const { ctx, calls } = boot();
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 400));
  assert.ok(ctx.Feed.simState('BTCUSDT').res, 'simulation prête');
  assert.equal(calls.history, 1);
  assert.equal(calls.candles, 4); // 1h et jour, pour BTC et ETH
  await Promise.all([ctx.Feed.load('BTCUSDT'), ctx.Feed.load('BTCUSDT'), ctx.Feed.sim('BTCUSDT')]);
  assert.equal(calls.history, 1);
  assert.equal(calls.candles, 4); // déjà à jour : rien à redemander
  assert.ok(ctx.Feed.get('ETHUSDT').rb);
});

test('feed : simulation demandée trop tôt (Journal ouvert au démarrage) → faite dès que possible', async () => {
  const { ctx } = boot();
  ctx.App.emit('start');
  ctx.Feed.sim('ETHUSDT');
  await new Promise(r => setTimeout(r, 500));
  assert.ok(ctx.Feed.simState('ETHUSDT').res);
});

test('feed : une bougie 1h périmée est rechargée', async () => {
  const { ctx, calls } = boot();
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 300));
  const d = ctx.Feed.get('BTCUSDT');
  d.h1 = d.h1.slice(0, -2);
  await ctx.Feed.load('BTCUSDT');
  assert.equal(calls.candles, 5);
  assert.equal(Math.floor(d.h1[d.h1.length - 1].time / 3600), Math.floor(Date.now() / 3600e3));
});

test('feed : une grosse bougie en cours change la note tout de suite, à l\'appui et avec le prix en direct', async () => {
  const { ctx } = boot(), F = ctx.Feed;
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 300));
  const d = F.get('BTCUSDT'), last = d.h1[d.h1.length - 1], open = last.open;
  ctx.Market.fetchCandles = async () => [Object.assign({}, last, { high: open * 1.05, close: open * 1.04, volume: 90 })];
  const before = d.rb.f;
  await F.refresh('BTCUSDT', true);
  assert.equal(d.rb.f.open, open * 1.04);
  assert.equal(d.start.f.open, open); // la note du début de l'heure est gardée pour comparer
  assert.ok(d.rb.f.vol24 > before.vol24);
  assert.equal(F.follow('BTCUSDT', open * 1.041), false); // à peine bougé
  assert.equal(F.follow('BTCUSDT', open * 1.06), true);
  assert.equal(d.rb.f.open, open * 1.06);
  ctx.Market.fetchCandles = async () => { throw new Error('coupure'); };
  await F.refresh('BTCUSDT', true); // coupure : la dernière note reste
  assert.equal(d.rb.f.open, open * 1.06);
});
