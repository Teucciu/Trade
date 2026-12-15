const test = require('node:test');
const assert = require('node:assert/strict');
const BT = require('../backtest.js');

let t0 = 1700000000;
const c = (o, h, l, cl) => ({ time: t0 += 3600, open: o, high: h, low: l, close: cl });
function filler(n = 20) {
  const out = [];
  for (let k = 0; k < n; k++) out.push(k % 2 ? c(101, 105, 95, 99) : c(99, 105, 95, 101));
  return out;
}
// Demand zone 98–101 (départ en 22, score 92), prix remonté à ~130
const setup = () => [...filler(), c(100, 102, 98, 101), c(101, 102, 98, 100), c(101, 131, 100, 130), c(130, 133, 128, 131), c(131, 133, 128, 130)];
const mirror = cs => cs.map(k => ({ time: k.time, open: 200 - k.open, close: 200 - k.close, high: 200 - k.low, low: 200 - k.high }));
const S = o => Object.assign({ direction: 'both', sensitivity: 'normal', minScore: 0, maxTests: 2, slBufferPct: 0, rr: 2, riskPct: 1, feePct: 0 }, o);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

test('long gagnant : entrée au toucher du haut de la zone, sortie au take profit', () => {
  // entrée 101, SL 98, risque 3, TP 107
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)], S());
  assert.equal(r.trades.length, 1);
  const tr = r.trades[0];
  assert.equal(tr.side, 'long');
  assert.equal(tr.entryPrice, 101);
  assert.equal(tr.sl, 98);
  assert.equal(tr.tp, 107);
  assert.equal(tr.outcome, 'tp');
  near(tr.r, 2);
});

test('long perdant : stop loss sous la zone (avec marge)', () => {
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 121, 96, 97)], S({ slBufferPct: 1 }));
  const tr = r.trades[0];
  near(tr.sl, 98 * 0.99);
  assert.equal(tr.outcome, 'sl');
  near(tr.r, -1);
});

test('SL et TP dans la même bougie → SL (prudent) ; bougie d\'entrée : seul le SL compte', () => {
  const a = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 140, 90, 100)], S());
  assert.equal(a.trades[0].outcome, 'sl');
  const b = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(103, 106, 102, 105)], S()); // bougie d'entrée : sommet 128 ≥ TP ignoré
  assert.equal(b.trades.length, 0);
  assert.equal(b.stats.openAtEnd, true);
});

test('pas de regard vers le futur : le score de la 2e entrée tient compte du 1er test', () => {
  const cs = [...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124), c(124, 124, 100.2, 110), c(110, 120, 108, 118)];
  assert.equal(BT.runBacktest(cs, S({ minScore: 90 })).trades.length, 1);  // 92 puis 77
  assert.equal(BT.runBacktest(cs, S({ minScore: 0 })).trades.length, 2);
  assert.equal(BT.runBacktest(cs, S({ maxTests: 0 })).trades.length, 1);   // premier toucher seulement
});

test('short (miroir) et filtre de direction', () => {
  const cs = mirror([...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)]);
  const r = BT.runBacktest(cs, S());
  assert.equal(r.trades[0].side, 'short');
  assert.equal(r.trades[0].outcome, 'tp');
  assert.equal(BT.runBacktest(cs, S({ direction: 'long' })).trades.length, 0);
});

test('ouverture en gap sous le stop loss → pas de trade', () => {
  const r = BT.runBacktest([...setup(), c(90, 92, 89, 91)], S());
  assert.equal(r.trades.length, 0);
});

test('frais déduits en R', () => {
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)], S({ feePct: 0.1 }));
  near(r.trades[0].r, 2 - (101 * 0.001 + 107 * 0.001) / 3);
  near(r.trades[0].feeR, (101 * 0.001 + 107 * 0.001) / 3);
  near(r.stats.feesR, r.trades[0].feeR);
});

test('statistiques : win rate, profit factor, drawdown, rendement', () => {
  const cs = [...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124), c(124, 124, 100.2, 103), c(110, 111, 96, 97)];
  const { stats, equity } = BT.runBacktest(cs, S());
  assert.equal(stats.trades, 2);
  assert.equal(stats.winRate, 50);
  near(stats.totalR, 1);
  near(stats.profitFactor, 2);
  near(stats.returnPct, (1.02 * 0.99 - 1) * 100);
  near(stats.maxDrawdownPct, 1);
  assert.equal(equity.length, 3); // départ + 2 trades
});

test('startIndex : aucune entrée avant le début de la période', () => {
  const cs = [...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)];
  assert.equal(BT.runBacktest(cs, S(), { startIndex: 26 }).trades.length, 0);
});

test('aucun trade → statistiques à zéro, sans erreur', () => {
  const { stats } = BT.runBacktest(setup(), S());
  assert.equal(stats.trades, 0);
  assert.equal(stats.winRate, 0);
  assert.equal(stats.profitFactor, 0);
});

test('bougie d\'entrée qui clôture au-delà du TP → TP au prix prévu (jamais mieux)', () => {
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 120)], S());
  assert.equal(r.trades[0].outcome, 'tp');
  assert.equal(r.trades[0].exitPrice, 107);
  near(r.trades[0].r, 2);
});

test('position plafonnée à 100 % du capital (spot, sans levier)', () => {
  // risque 3 / 101 ≈ 2,97 % du prix ; risquer 5 % du capital demanderait 168 % du capital → plafonné à 100 %
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)], S({ riskPct: 5 }));
  const tr = r.trades[0];
  near(tr.r, 2);                       // le résultat en R ne change pas
  assert.equal(tr.capped, true);
  near(tr.sizePct, 100);
  near(r.stats.returnPct, (6 / 101) * 100); // +6 sur 101 avec tout le capital, pas +10 %
  assert.equal(r.stats.cappedTrades, 1);
});

test('sans plafond atteint : taille = risque / distance au stop', () => {
  const r = BT.runBacktest([...setup(), c(128, 128, 100.5, 104), c(120, 125, 110, 124)], S({ riskPct: 1 }));
  assert.equal(r.trades[0].capped, false);
  near(r.trades[0].sizePct, 1 / (3 / 101));
  assert.equal(r.stats.cappedTrades, 0);
});
