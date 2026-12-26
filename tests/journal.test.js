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

const sec = (y, m, d, h, mi, s = 0) => new Date(y, m, d, h, mi, s).getTime() / 1000;

test('import : une ligne par trade, virgule décimale, € ou USDC avec taux', () => {
  const txt = [
    '# mes trades OKX',
    'ETH achat 03/12/2026 15:52:23 1446 vente 03/12/2026 19:52:08 1460,29 montant 2000 EUR',
    'BTC 12/12/2026 18:34 47917.4976 → 12/12/2026 22:45 48035.3448 5890 USDC 0,935425',
    '',
  ].join('\n');
  const r = J.parseImport(txt);
  assert.equal(r.errors.length, 0);
  assert.equal(r.trades.length, 2);
  const [a, b] = r.trades;
  assert.equal(a.sym, 'ETHUSDT');
  assert.equal(a.entry, 1446);
  assert.equal(a.exit, 1460.29);
  assert.equal(a.amount, 2000);
  assert.equal(a.buyTime, sec(2026, 11, 3, 15, 52, 23));
  assert.equal(a.sellTime, sec(2026, 11, 3, 19, 52, 8));
  assert.equal(a.eurRate, 1);
  assert.equal(a.quote, 'EUR');
  assert.equal(a.feePct, 0.1);
  assert.ok(Math.abs(J.fromMine([a])[0].pnlEur - 15.73) < 0.01); // relevé OKX : +15,73 €
  assert.equal(b.sym, 'BTCUSDT');
  assert.equal(b.quote, 'USDC');
  assert.equal(b.eurRate, 0.935425);
  assert.ok(Math.abs(J.fromMine([b])[0].pnlEur - 2.51) < 0.02);
  assert.equal(J.parseImport(txt).trades[0].id, a.id); // id stable : réimporter ne double pas
});

test('import : position encore ouverte et lignes illisibles', () => {
  const r = J.parseImport('BTC achat 13/12/2026 12:19:29 47728,80 ouvert montant 5892,6 USDC 0,935425\nETH 32/12/2026 10:00 1 2 3\nbonjour');
  assert.equal(r.trades.length, 0);
  assert.deepEqual(r.open, [{ sym: 'BTCUSDT', entry: 47728.8, amount: 5892.6, time: sec(2026, 11, 13, 12, 19, 29), quote: 'USDC' }]);
  assert.deepEqual(r.errors.map(e => e.line), [2, 3]);
});

test('import : fusion sans doublon (même id, ou même vente déjà saisie à la main)', () => {
  const t1 = J.parseImport('ETH 06/12/2026 14:15 1331,05 06/12/2026 17:50 1351,4079 5000 EUR').trades[0];
  const manual = { id: 'm1', sym: 'ETHUSDT', entry: 1331, exit: 1351.5, amount: 5000, buyTime: sec(2026, 11, 6, 12, 0), sellTime: sec(2026, 11, 6, 12, 0) };
  const t2 = J.parseImport('ETH 07/12/2026 17:55 1337,50 07/12/2026 20:14 1343,03 5000 EUR').trades[0];
  const m = J.mergeImport([manual], [t1, t2, t2]);
  assert.equal(m.added, 1);
  assert.equal(m.skipped, 2);
  assert.deepEqual(m.list.map(x => x.id), ['m1', t2.id]);
  assert.equal(J.mergeImport(m.list, [t2]).added, 0);
});

test('chance à l\'achat : +2 % net en 3 jours, même vendu avant', () => {
  const T = 1797000000 - (1797000000 % 3600), H = 3600, k = (i, high) => ({ time: T + i * H, high });
  const flat = n => Array.from({ length: n }, (_, i) => k(i, 101));
  const x = { entry: 100, exit: 100.5, buyTime: T + 600, sellTime: T + 2 * H };
  assert.equal(J.outcome(x, flat(60)), undefined);            // moins de 3 jours : on ne sait pas encore
  assert.equal(J.outcome(x, flat(74)), 0);                    // 3 jours passés : raté
  const up = flat(74); up[10] = k(10, 102.3);
  assert.equal(J.outcome(x, up), 11);                         // vendu avant, mais +2 % atteint ensuite
  const same = flat(74); same[0] = k(0, 110);
  assert.equal(J.outcome(x, same), 0);                        // l'heure de l'achat ne compte pas
  const late = flat(80); late[74] = k(74, 110);
  assert.equal(J.outcome(x, late), 0);                        // après 3 jours : trop tard
  assert.equal(J.outcome({ entry: 100, exit: 102.3, buyTime: T, sellTime: T + 1800 }, []), 1); // vendu à +2 % net : réussi, sans bougie
  assert.equal(J.outcome({ entry: 90, exit: 90, fx: 0.9, buyTime: T + 600, sellTime: T + H }, up), 11); // acheté en €
  assert.equal(J.outcome({ entry: 100, time: T - H }, flat(80)), undefined); // pas de prix à l'heure d'achat
});

test('annoncé contre arrivé : achats de plus de 3 jours seulement, détenus compris', () => {
  const now = 1797000000, old = now - 5 * 86400, b = (chance, hit, time, more) => Object.assign({ chance, hit, time }, more);
  const r = J.compare([b(84, 5, old), b(76, 9, old, { calc: true }), b(64, 0, old), b(90, 2, now - 3600), b(70, undefined, now - 3600),
    { buyTime: old, sellTime: old, entry: 1, exit: 1 }], now);
  assert.deepEqual([r.n, r.wins, r.waiting, r.calc], [3, 2, 2, 1]); // la réussite d'il y a 1 h attend, comme les autres
  assert.ok(Math.abs(r.said - (84 + 76 + 64) / 3) < 1e-9 && Math.abs(r.got - 200 / 3) < 1e-9);
  assert.deepEqual(r.bands.map(x => [x.min, x.n, x.got]), [[80, 1, 100], [70, 1, 100], [0, 1, 0]]);
  assert.deepEqual([J.compare([], now).n, J.compare([], now).bands.length], [0, 0]);
  assert.equal(J.timed({ buyTime: old, sellTime: old }), false); // ajout à la main : heure d'achat inconnue
});

test('import : un trade vendu retire l\'achat correspondant de l\'accueil, et lui seul', () => {
  const t = J.parseImport('BTC 03/11/2026 12:19 40000 09/11/2026 23:18 41000 1000 USDC 0.93').trades, at = t[0].buyTime;
  const held = { BTCUSDT: [{ id: 'a', entry: 40010, time: at + 60 }, { id: 'b', entry: 40000, time: at + 7200 }, { id: 'c', entry: 38000, time: at }, { id: 'd', entry: 40000, time: at - 3 * 86400 }], ETHUSDT: [{ id: 'e', entry: 40000, time: at }] };
  assert.deepEqual(J.closedBy(held, t).map(x => x.step.id), ['a']);
  assert.deepEqual(J.closedBy(held, t.concat(t)).map(x => x.step.id), ['a', 'b']); // deux ventes : deux achats
  assert.deepEqual(J.closedBy({ BTCUSDT: [held.BTCUSDT[2]] }, t), []);
  assert.deepEqual(J.closedBy(undefined, t), []);
});

test('revoir un trade : bougies lisibles, et assez larges pour remonter jusqu\'à lui', () => {
  const now = 1.8e9, D = 86400;
  assert.equal(J.candleFor(now - 18 * D, now - 18 * D + 1440, now), '15m'); // 24 minutes, il y a 18 jours
  assert.equal(J.candleFor(now - 60 * D, now - 60 * D + 1440, now), '1h'); // trop loin pour 15 min
  assert.equal(J.candleFor(now - 11 * D, now - 2 * D, now), '4h');
  assert.equal(J.candleFor(now - 200 * D, now - 2 * D, now), '1d');
  assert.ok(J.candlesTo('1h', now - 10 * D, now) >= 240 + 12);
  assert.equal(J.reachable('15m', now - 60 * D, now), false);
});

test('autour de minuit : un achat noté après l\'exécution, ou deux heures proches, restent le même trade', () => {
  const mid = Date.parse('2026-12-24T00:00:00') / 1000, step = { id: 's', entry: 46040, time: mid + 8 * 3600 }; // acheté à 23 h 50, noté le matin
  const sale = (b, s) => ({ id: 'v' + b, sym: 'BTCUSDT', entry: 46000, exit: 47000, amount: 5000, buyTime: b, sellTime: s });
  assert.equal(J.closedBy({ BTCUSDT: [step] }, [sale(mid - 600, mid + 90000)]).length, 1);
  assert.equal(J.closedBy({ BTCUSDT: [step] }, [sale(mid - 6 * 3600, mid + 90000)]).length, 0); // 14 h d'écart et un autre jour : un autre achat
  const old = [sale(mid - 9e4, mid - 300)];
  assert.equal(J.mergeImport(old, [Object.assign(sale(mid - 9e4, mid + 300), { id: 'z' })]).skipped, 1);
  assert.equal(J.mergeImport(old, [Object.assign(sale(mid - 9e4, mid + 7200), { id: 'z' })]).added, 1);
});
