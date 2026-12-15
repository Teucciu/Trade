const test = require('node:test');
const assert = require('node:assert/strict');
const SB = require('../spot-backtest.js');

function rangeMarket(n = 400, lo = 100, hi = 110, t0 = 1700000000) {
  const out = []; let prev = (lo + hi) / 2;
  for (let i = 0; i < n; i++) {
    const c = (lo + hi) / 2 + ((hi - lo) / 2) * Math.sin((2 * Math.PI * i) / 20);
    out.push({ time: t0 + i * 3600, open: prev, high: Math.max(prev, c) + 0.3, low: Math.min(prev, c) - 0.3, close: c });
    prev = c;
  }
  return out;
}
// range puis chute durable sans retour
function rangeThenCrash() {
  const cs = rangeMarket(200);
  let p = cs[cs.length - 1].close;
  for (let i = 0; i < 150; i++) { const o = p, c = p - 0.5; cs.push({ time: cs[cs.length - 1].time + 3600, open: o, high: o + 0.2, low: c - 0.2, close: c }); p = c; }
  return cs;
}
const S = o => Object.assign({ lookback: 300, minTouches: 2, tolerance: 'normal', minProfitPct: 1, avoidDowntrend: true, stopPct: 0, feePct: 0.1, allocationPct: 100 }, o);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test('range : achète près du support, revend près de la résistance, plusieurs fois, sans perte', () => {
  const r = SB.runSpotBacktest(rangeMarket(), S(), { startIndex: 60 });
  assert.ok(r.trades.length >= 5, String(r.trades.length));
  for (const t of r.trades) {
    assert.ok(t.entry < 102 && t.exit > 108, `${t.entry} → ${t.exit}`);
    assert.ok(t.netPct > 0);
    assert.equal(t.outcome, 'target');
    assert.ok(t.entryIndex >= 60);
  }
  assert.equal(r.stats.winRate, 100);
  assert.ok(r.stats.returnPct > 20);
});

test('aucune information future : un backtest arrêté à mi-chemin donne les mêmes trades', () => {
  const cs = rangeMarket(400);
  const full = SB.runSpotBacktest(cs, S(), { startIndex: 60 }).trades;
  const half = SB.runSpotBacktest(cs.slice(0, 250), S(), { startIndex: 60 }).trades;
  const done = full.filter(t => t.exitIndex < 249);
  assert.ok(done.length >= 3);
  assert.deepEqual(half.filter(t => t.exitIndex < 249), done);
});

test('frais (modèle Binance spot) : gain net = vente / achat × (1 − frais)² − 1', () => {
  const t = SB.runSpotBacktest(rangeMarket(), S({ feePct: 0.2 }), { startIndex: 60 }).trades[0];
  near(t.netPct, ((t.exit / t.entry) * 0.998 ** 2 - 1) * 100, 1e-6);
});

test('sans stop : la position reste ouverte après une chute, perte latente et drawdown visibles', () => {
  const r = SB.runSpotBacktest(rangeThenCrash(), S({ avoidDowntrend: false }), { startIndex: 60 });
  assert.ok(r.stats.openAtEnd, 'position encore ouverte');
  assert.ok(r.stats.openAtEnd.unrealizedPct < -20, String(r.stats.openAtEnd.unrealizedPct));
  assert.ok(r.stats.maxDrawdownPct > 20);
  assert.ok(r.stats.worstMaePct < -20);
  assert.ok(r.stats.maxBars >= 100);
  assert.ok(r.trades.every(t => t.netPct > 0)); // jamais vendu à perte
});

test('stop optionnel : coupe la perte', () => {
  const r = SB.runSpotBacktest(rangeThenCrash(), S({ avoidDowntrend: false, stopPct: 3 }), { startIndex: 60 });
  const lost = r.trades.filter(t => t.outcome === 'stop');
  assert.ok(lost.length >= 1);
  for (const t of lost) assert.ok(t.netPct < 0 && t.netPct > -3.6, String(t.netPct));
});

test('allocation 50 % : la moitié du capital par trade', () => {
  const full = SB.runSpotBacktest(rangeMarket(), S(), { startIndex: 60 }).stats.returnPct;
  const half = SB.runSpotBacktest(rangeMarket(), S({ allocationPct: 50 }), { startIndex: 60 }).stats.returnPct;
  assert.ok(half > 0 && half < full * 0.6, `${half} vs ${full}`);
});

test('buy & hold calculé sur la même période', () => {
  const cs = rangeMarket();
  const r = SB.runSpotBacktest(cs, S(), { startIndex: 60 });
  near(r.stats.buyHoldPct, ((cs[399].close / cs[60].open) * 0.999 ** 2 - 1) * 100, 1e-6);
});

test('historique trop court → aucun trade, sans erreur', () => {
  const r = SB.runSpotBacktest(rangeMarket(20), S());
  assert.equal(r.trades.length, 0);
  assert.equal(r.stats.trades, 0);
});

test('backtest en mode confirmation : achat à l\'ouverture qui suit une bougie de rebond', () => {
  const cs = rangeMarket(400);
  const r = SB.runSpotBacktest(cs, S({ confirm: 'candle' }), { startIndex: 60 });
  assert.ok(r.trades.length >= 3, String(r.trades.length));
  for (const t of r.trades) {
    const prev = cs[t.entryIndex - 1];
    assert.equal(t.entry, cs[t.entryIndex].open);
    assert.ok(prev.close > prev.low && prev.low < t.entry);
  }
  const plain = SB.runSpotBacktest(cs, S(), { startIndex: 60 }).trades;
  assert.ok(plain.some(t => t.entry !== cs[t.entryIndex].open), 'sans confirmation : achat limite au haut de la zone');
});
