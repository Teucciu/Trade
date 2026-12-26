const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../migrate.js');

test('v22 → v23 : journal, taux, capital, paliers et positions gardés ; anciens réglages retirés', () => {
  const j = [{ id: 'x', sym: 'BTCUSDT', entry: 1, exit: 2, amount: 3 }];
  const p = M.v23({
    symbol: 'ETHUSDT', interval: '15m', tab: 'chart', lang: 'fr', alerts: true, levels: true, journal: j, eur: { rate: 0.93, time: 1 },
    theme: { theme: 'graphite', accent: '#4f7cff', candles: 'blueOrange' },
    ladder: { cfg: { totalEur: 6600, parts: 3, stepPct: 3 }, confMin: 2, held: { BTCUSDT: [{ id: 'a', entry: 45000, qty: 0.04, amountUsdt: 1960, time: 5, top: true }] } },
    positions: { BTCUSDT: { entry: 46000, amount: 2000, time: 9 }, ETHUSDT: { entry: 1400, amount: null, time: 8 } },
  });
  assert.equal(p.v, 23);
  assert.deepEqual([p.symbol, p.interval, p.lang, p.tab, p.capital], ['ETHUSDT', '15m', 'fr', 'market', 6600]);
  assert.equal(p.journal, j);
  assert.equal(p.eur.rate, 0.93);
  assert.deepEqual(p.held.BTCUSDT[0], { id: 'a', entry: 45000, qty: 0.04, amountUsdt: 1960, time: 5, old: true });
  assert.equal(p.held.BTCUSDT[1].free, true);
  assert.equal(p.held.BTCUSDT[1].amountUsdt, 2000);
  assert.ok(Math.abs(p.held.ETHUSDT[0].amountUsdt - 2200 / 0.93) < 1e-6);
  assert.deepEqual([p.theme.theme, p.theme.candles], ['abysse', 'blueOrange']);
  for (const k of ['ladder', 'positions', 'levels', 'alerts']) assert.ok(!(k in p), k);
  // une 2e lecture ne change plus rien
  assert.deepEqual(M.v23(JSON.parse(JSON.stringify(p))), JSON.parse(JSON.stringify(p)));
});

test('préférences vides ou abîmées : valeurs par défaut', () => {
  for (const x of [undefined, null, {}, [], 'x', { ladder: 3, positions: [], theme: 'a', journal: {} }, { v: 23, held: null, capital: 'z' }]) {
    const p = M.v23(x);
    assert.equal(p.capital, 5500);
    assert.deepEqual(p.held, { BTCUSDT: [], ETHUSDT: [] });
    assert.deepEqual(p.journal, []);
  }
});

test('rappel « Compris » : gardé d\'une ouverture à l\'autre', () => {
  assert.equal(M.v23({ v: 23, patience: 5 }).patience, 5);
  assert.equal(M.v23({ v: 23, allIn: true }).allIn, true);
  assert.ok(!('allIn' in M.v23({ v: 23 })));
  assert.ok(!('patience' in M.v23({ v: 23, patience: 'x' })));
});

test('bouton Prédiction : allumé, il le reste ; sinon rien n\'est écrit', () => {
  const M = require('../migrate.js');
  assert.equal(M.v23({ v: 23, forecast: true }).forecast, true);
  assert.ok(!('forecast' in M.v23({ v: 23, forecast: 'x' })) && !('forecast' in M.v23({})));
});

test('les alertes de prix notées comme posées sont gardées, une liste abîmée non', () => {
  const M = require('../migrate.js'), ok = [1, 2, 3];
  assert.deepEqual(M.v23({ v: 23, rings: { BTCUSDT: ok, ETHUSDT: [1, 'x'], DOGE: ok } }).rings, { BTCUSDT: ok });
  for (const bad of [undefined, null, [], 'x', { BTCUSDT: 5 }]) assert.equal('rings' in M.v23({ v: 23, rings: bad }), false);
});

test('journal ou position abîmés : les lignes illisibles sont retirées, les autres gardées', () => {
  const a = { id: 'a', sym: 'BTCUSDT', entry: 1, exit: 2, amount: 3 };
  const p = M.v23({ v: 23, journal: [null, 3, { id: 'x' }, a, { id: 'c', sym: 'SOL', entry: 1, exit: 2, amount: 3 }, { id: 'd', sym: 'ETHUSDT', entry: 'z', exit: 2, amount: 3 }], held: { BTCUSDT: [null, { id: 'h', entry: 5 }, 'x'], ETHUSDT: 'x' } });
  assert.deepEqual(p.journal, [a]);
  assert.deepEqual(p.held, { BTCUSDT: [{ id: 'h', entry: 5 }], ETHUSDT: [] });
});
