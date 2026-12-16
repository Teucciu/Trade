const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../journal.js');

const at = (y, m, d, h = 12) => new Date(y, m, d, h).getTime() / 1000; // heure locale, en secondes

test('résultat d\'un trade spot : frais sur les coins puis sur les USDT', () => {
  const r = J.tradeResult({ entry: 100, exit: 110, amount: 1000, feePct: 0.1 });
  assert.ok(Math.abs(r.qty - 9.99) < 1e-9);
  assert.ok(Math.abs(r.pnlUsdt - (9.99 * 110 * 0.999 - 1000)) < 1e-9);
  assert.ok(Math.abs(r.pnlPct - r.pnlUsdt / 10) < 1e-9);
  const loss = J.tradeResult({ entry: 100, exit: 95, amount: 500, feePct: 0.1 });
  assert.ok(loss.pnlUsdt < 0);
});

test('jour local d\'un horodatage', () => {
  assert.equal(J.dayKey(at(2026, 11, 3, 0)), '2026-12-03');
  assert.equal(J.dayKey(at(2026, 11, 3, 23)), '2026-12-03');
  assert.equal(J.dayKey(at(2026, 0, 9)), '2026-01-09');
});

test('trades du backtest → P&L en € avec une mise fixe', () => {
  const bt = [{ entryTime: at(2026, 11, 1), exitTime: at(2026, 11, 2), entry: 100, exit: 103, netPct: 2.8, outcome: 'target' },
    { entryTime: at(2026, 11, 2), exitTime: at(2026, 11, 2, 18), entry: 100, exit: 97, netPct: -3.2, outcome: 'stop' }];
  const xs = J.fromBacktest(bt, 5000, 'BTCUSDT');
  assert.deepEqual(xs.map(x => Math.round(x.pnlEur)), [140, -160]);
  assert.equal(xs[0].source, 'app');
  assert.equal(xs[0].sym, 'BTCUSDT');
});

test('mes trades → P&L en € au taux du jour de la vente', () => {
  const xs = J.fromMine([{ id: 'x', sym: 'ETHUSDT', entry: 100, exit: 110, amount: 1000, feePct: 0.1, buyTime: at(2026, 11, 1), sellTime: at(2026, 11, 4), eurRate: 0.9 }]);
  assert.equal(xs[0].source, 'me');
  assert.ok(Math.abs(xs[0].pnlEur - J.tradeResult({ entry: 100, exit: 110, amount: 1000, feePct: 0.1 }).pnlUsdt * 0.9) < 1e-9);
  assert.equal(xs[0].exitTime, at(2026, 11, 4));
});

test('P&L par jour (jour de la vente) et totaux du mois', () => {
  const app = [{ source: 'app', exitTime: at(2026, 11, 2), pnlEur: 140 }, { source: 'app', exitTime: at(2026, 11, 2, 20), pnlEur: -160 }, { source: 'app', exitTime: at(2026, 10, 30), pnlEur: 50 }];
  const me = [{ source: 'me', exitTime: at(2026, 11, 2), pnlEur: 90 }, { source: 'me', exitTime: at(2026, 11, 5), pnlEur: 30 }];
  const d = J.daily(app.concat(me));
  assert.equal(d['2026-12-02'].app, -20);
  assert.equal(d['2026-12-02'].appN, 2);
  assert.equal(d['2026-12-02'].me, 90);
  assert.equal(d['2026-12-02'].trades.length, 3);
  assert.equal(d['2026-12-05'].app, 0);
  assert.equal(d['2026-12-05'].appN, 0);
  const tot = J.monthTotals(d, 2026, 11);
  assert.deepEqual(tot, { app: -20, me: 120, appN: 2, meN: 2, appWins: 1, meWins: 2, appDays: 1, meDays: 2 });
});

test('grille du mois : semaines du lundi au dimanche', () => {
  const g = J.monthGrid(2026, 11); // décembre 2026 : commence un mardi
  assert.equal(g[0].length, 7);
  assert.equal(g[0][0].inMonth, false);
  assert.equal(g[0][1].key, '2026-12-01');
  assert.equal(g[0][1].day, 1);
  const last = g[g.length - 1];
  assert.ok(last.some(c => c.key === '2026-12-31'));
  assert.equal(g.flat().filter(c => c.inMonth).length, 31);
});
