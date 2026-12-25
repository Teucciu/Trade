const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');

// feed.js dans un faux navigateur : bougies fabriquées, requêtes comptées
function boot(mem = new Map()) {
  const now = Math.floor(Date.now() / 1000), H = 3600, calls = { candles: 0, history: 0 }, handlers = {};
  const mk = (n, step) => Array.from({ length: n }, (_, i) => { const t = Math.floor(now / step) * step - (n - 1 - i) * step, p = 100 + 5 * Math.sin(i / 9); return { time: t, open: p, high: p * 1.01, low: p * 0.99, close: p, volume: 10 }; });
  const ctx = {
    console, Date, Math, Promise, setTimeout, setInterval: () => 0, document: { addEventListener() {}, hidden: false },
    App: { prefs: { symbol: 'BTCUSDT' }, SYMBOLS: ['BTCUSDT', 'ETHUSDT'], cfg: () => require('../ladder.js').normalize({}), on: (e, f) => { (handlers[e] = handlers[e] || []).push(f); }, emit: (e, v) => (handlers[e] || []).forEach(f => f(v)) },
    Market: { model: s => s.replace('USDT', '-USDT'), fetchCandles: async (s, iv, n) => { calls.candles++; return mk(n, iv === '1d' ? 86400 : H); }, fetchHistory: async () => { calls.history++; return { candles: mk(1600, H) }; } },
    Rebound: require('../rebound.js'), Phase: require('../phase.js'), Pair: require('../pair.js'),
  };
  ctx.Past = { recent: (...a) => ctx.Market.fetchCandles(...a), history: async (...a) => (await ctx.Market.fetchHistory(...a)).candles };
  ctx.Past.memo = require('../past.js').create({ get: async k => mem.get(k), set: async (k, v) => { mem.set(k, v); } }).memo;
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(__dirname + '/../feed.js', 'utf8'), ctx);
  // comme home-view.js : chaque mise à jour relance la simulation
  ctx.App.on('feed', s => { if (s === 'BTCUSDT') ctx.Feed.sim(s); });
  return { ctx, calls };
}

/** Attend la simulation elle-même : elle se calcule par morceaux, sans bloquer. */
async function done(ctx, sym) { for (let i = 0; i < 400 && !ctx.Feed.simState(sym).res; i++) await new Promise(r => setTimeout(r, 25)); }

test('feed : pas de boucle entre load et sim, une seule requête d\'historique', async () => {
  const { ctx, calls } = boot();
  ctx.App.emit('start');
  await done(ctx, 'BTCUSDT');
  assert.ok(ctx.Feed.simState('BTCUSDT').res, 'simulation prête');
  assert.equal(calls.history, 2); // USDT et USDC
  assert.equal(calls.candles, 6); // 1h, jour et heure USDC, pour BTC et ETH
  await Promise.all([ctx.Feed.load('BTCUSDT'), ctx.Feed.load('BTCUSDT'), ctx.Feed.sim('BTCUSDT')]);
  assert.equal(calls.history, 2); // USDT et USDC
  assert.equal(calls.candles, 6); // déjà à jour : rien à redemander
  assert.ok(ctx.Feed.get('ETHUSDT').rb);
});

test('feed : simulation demandée trop tôt (Journal ouvert au démarrage) → faite dès que possible', async () => {
  const { ctx } = boot();
  ctx.App.emit('start');
  ctx.Feed.sim('ETHUSDT');
  await done(ctx, 'ETHUSDT');
  assert.ok(ctx.Feed.simState('ETHUSDT').res);
});

test('feed : une bougie 1h périmée est rechargée', async () => {
  const { ctx, calls } = boot();
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 300));
  const d = ctx.Feed.get('BTCUSDT');
  d.h1 = d.h1.slice(0, -2);
  await ctx.Feed.load('BTCUSDT');
  assert.equal(calls.candles, 8);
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

test('feed : calcul sur USDT, prix affichés et rejoués en USDC', async () => {
  const { ctx } = boot(), M = ctx.Market, c0 = M.fetchCandles, h0 = M.fetchHistory, K = 0.998;
  const conv = (s, rows) => (s.includes('-') ? rows : require('../pair.js').scale(rows, K));
  M.fetchCandles = async (s, iv, n) => conv(s, (await c0(s, iv, 1600)).slice(-n));
  M.fetchHistory = async s => ({ candles: conv(s, (await h0()).candles) });
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 500));
  const d = ctx.Feed.get('BTCUSDT'), n = d.raw.length - 1;
  assert.ok(Math.abs(d.k - K) < 1e-9 && Math.abs(d.h1[n].close / d.raw[n].close - K) < 1e-9);
  assert.ok(Math.abs(d.rb.f.open / d.raw[n].close - K) < 1e-9);
  const t = d.raw[n - 30].time, p = await ctx.Feed.past('BTCUSDT', [t]), row = p.h.find(x => x.time === t);
  assert.ok(Math.abs(p.at(t).open / row.open - 1) < 1e-9);
});

test('feed : en ALL IN, un seul compte pour les deux cryptos, refait si le mode change', async () => {
  const { ctx } = boot(), L = require('../ladder.js'); let on = false, runs = 0;
  ctx.App.cfg = () => L.normalize({ allIn: on });
  const R = ctx.Rebound; ctx.Rebound = Object.assign({}, R, { account: (...a) => { runs++; return R.account(...a); } });
  ctx.App.emit('start');
  await new Promise(r => setTimeout(r, 500));
  assert.equal(runs, 0);
  on = true; ctx.App.emit('capital');
  const [a, b] = await Promise.all([ctx.Feed.sim('BTCUSDT'), ctx.Feed.sim('ETHUSDT')]);
  assert.equal(runs, 1); assert.equal(a.stats, b.stats);
  assert.ok(a.trades.every(x => x.sym === 'BTCUSDT') && b.trades.every(x => x.sym === 'ETHUSDT') && a.held.length + b.held.length <= 1);
  on = false; ctx.App.emit('capital');
  assert.ok((await ctx.Feed.sim('BTCUSDT')).trades.every(x => !x.sym)); // retour aux paliers
});

test('feed : zones passées gardées, mêmes résultats à la deuxième ouverture, tout refait si le calcul change', async () => {
  const mem = new Map(), open = async () => {
    const { ctx } = boot(mem), R = ctx.Rebound; let hours = 0, lv = null;
    ctx.Rebound = Object.assign({}, R, { rule: (h, d, b, c, want) => R.rule(h, d, b, c, i => { const w = want(i); if (w) hours++; return w; }), account: (mk, ...a) => { lv = Array.from(mk, x => Array.from(x.lv)); return R.account(mk, ...a); } });
    ctx.App.cfg = () => require('../ladder.js').normalize({ allIn: true });
    ctx.App.emit('start'); await done(ctx, 'BTCUSDT'); await new Promise(r => setTimeout(r, 5));
    return { hours, lv };
  };
  const a = await open(), n = 2 * (1599 - require('../rebound.js').WARM);
  assert.ok(a.hours >= n - 2, a.hours);
  assert.deepEqual([...mem.keys()].sort(), ['zones BTCUSDT all', 'zones ETHUSDT all']);
  const b = await open();
  assert.ok(b.hours <= 8, b.hours); // les 2 dernières heures de chaque crypto
  assert.deepEqual(b.lv, a.lv);
  assert.ok(a.lv[0].some(x => x > 0));
  for (const x of mem.values()) x.v = 'ancien calcul';
  assert.equal((await open()).hours, a.hours);
});
