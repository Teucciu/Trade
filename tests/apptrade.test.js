const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../apptrade.js');

const cs = Array.from({ length: 10 }, (_, i) => ({ time: 1000 + i * 900, open: 100, high: 101, low: 99, close: 100 }));
const S = { stopPct: 3, confirm: 'candle' };

test('run : démarre au début du mois, garde les trades vendus dans le mois, position ouverte avec stop et P&L en €', () => {
  let opts = null;
  const engine = { runSpotBacktest: (c, s, o) => { opts = o; return {
    trades: [{ exitTime: 1000 + 2 * 900, netPct: 1 }, { exitTime: 1000 + 6 * 900, netPct: 2 }],
    stats: { openAtEnd: { entry: 100, entryTime: 1000 + 8 * 900, target: 103, unrealizedPct: -1.5 } } }; } };
  const r = A.run(cs, S, 1000 + 4 * 900, 5000, engine);
  assert.deepEqual(opts, { startIndex: 4, capital: 5000 });
  assert.equal(r.trades.length, 1);
  assert.equal(r.trades[0].netPct, 2);
  assert.equal(r.open.entry, 100);
  assert.equal(r.open.target, 103);
  assert.equal(r.open.stop, 97);
  assert.equal(r.open.pnlEur, -75);
  // sans stop, sans position
  const r2 = A.run(cs, { stopPct: 0 }, 0, 5000, { runSpotBacktest: () => ({ trades: [], stats: { openAtEnd: { entry: 100, entryTime: 0, target: 102, unrealizedPct: 1 } } }) });
  assert.equal(r2.open.stop, null);
  assert.equal(A.run(cs, S, 0, 5000, { runSpotBacktest: () => ({ trades: [], stats: { openAtEnd: null } }) }).open, null);
  // mois pas encore commencé dans les bougies : départ à la fin
  A.run(cs, S, 999999, 5000, engine);
  assert.equal(opts.startIndex, cs.length);
});

test('proposal : acheter maintenant, zone à toucher puis rebond, ordre limite, ou rien', () => {
  const lv = st => ({ advise: () => ({ state: st, entry: 98, target: 102, stop: 95, netPct: 3.8, distancePct: 2, support: { bottom: 97, top: 98 }, win: { prob: 71 } }) });
  assert.equal(A.proposal(cs, 100, S, lv('buy')).kind, 'buyNow');
  assert.equal(A.proposal(cs, 100, S, lv('confirm')).kind, 'confirm');
  const z = A.proposal(cs, 100, S, lv('wait'));
  assert.equal(z.kind, 'zone');
  assert.deepEqual([z.bottom, z.top, z.target, z.stop, z.prob, z.distancePct], [97, 98, 102, 95, 71, 2]);
  assert.equal(A.proposal(cs, 100, { confirm: 'none' }, lv('wait')).kind, 'limit');
  const n = A.proposal(cs, 100, S, { advise: () => ({ state: 'downtrend', support: null }) });
  assert.equal(n.kind, 'none');
  assert.equal(n.state, 'downtrend');
  assert.equal(n.bottom, null);
});

test('proposal sur de vraies règles (levels.js) : pas assez de bougies → rien', () => {
  assert.equal(A.proposal(cs, 100, S).kind, 'none');
});

test('merge : la bougie en cours est remplacée, les nouvelles ajoutées, ordre gardé', () => {
  const m = A.merge(cs.slice(0, 3), [{ time: 1000 + 2 * 900, close: 105 }, { time: 1000 + 3 * 900, close: 106 }]);
  assert.deepEqual(m.map(k => k.time), [1000, 1900, 2800, 3700]);
  assert.equal(m[2].close, 105);
});
