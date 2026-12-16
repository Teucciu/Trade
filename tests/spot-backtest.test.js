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

// ---------- v7 : strategies issues du comparatif (15m, 4 mois, BTC et ETH) ----------
test('strategy par défaut = « Rebond 15m (stop 3 %) », capital 5 000', () => {
  const d = SB.PRESETS[0];
  assert.equal(d.name, 'Rebond 15m (stop 3 %)');
  assert.deepEqual([d.interval, d.lookback, d.minTouches, d.tolerance, d.minProfitPct, d.stopPct, d.avoidDowntrend, d.confirm, d.months],
    ['15m', 500, 3, 'wide', 2, 3, false, 'candle', 1]);
  assert.equal(SB.PRESETS.length, 2);
  const c = SB.PRESETS[1];
  assert.deepEqual([c.interval, c.lookback, c.minTouches, c.tolerance, c.minProfitPct, c.stopPct, c.avoidDowntrend, c.confirm],
    ['15m', 500, 3, 'wide', 2, 1, true, 'none']);
  const r = SB.runSpotBacktest(rangeMarket(), S(), { startIndex: 60 });
  assert.equal(r.equity[0].value, 5000);
});

const OLD_DEFAULT = { id: 'a', name: 'Range — acheter les creux', interval: '1h', lookback: 300, minTouches: 2, tolerance: 'normal', minProfitPct: 1, avoidDowntrend: true, stopPct: 0, allocationPct: 100, feePct: 0.1, months: 3, confirm: 'none' };
const OLD_PRUDENT = { id: 'b', name: 'Range 1h — prudent (stop 3 %)', interval: '1h', lookback: 300, minTouches: 3, tolerance: 'normal', minProfitPct: 3, avoidDowntrend: true, stopPct: 3, allocationPct: 100, feePct: 0.1, months: 12, confirm: 'candle' };
const MINE = { id: 'c', name: 'Scalp 15m', interval: '15m', lookback: 300, minTouches: 2, tolerance: 'normal', minProfitPct: 1, avoidDowntrend: true, stopPct: 3, allocationPct: 100, feePct: 0.1, months: 3, confirm: 'none' };

test('migration v7 : anciennes strategies fournies (non modifiées) remplacées, les vôtres gardées, une seule fois', () => {
  const m = SB.migrateSpotList([OLD_DEFAULT, OLD_PRUDENT, MINE], 0);
  assert.equal(m.version, 7);
  assert.deepEqual(m.list.map(x => x.name), [SB.PRESETS[0].name, SB.PRESETS[1].name, 'Scalp 15m']);
  assert.ok(m.list[0].id && m.list[1].id && m.list[0].id !== m.list[1].id);
  assert.equal(m.list[2], MINE);
  assert.equal(m.removed.length, 2);
  // déjà migrée : rien ne change (une strategy fournie supprimée ensuite ne revient pas)
  const again = SB.migrateSpotList([MINE], 7);
  assert.deepEqual(again.list, [MINE]);
  assert.equal(again.removed.length, 0);
  // ancienne strategy fournie modifiée (gain 2 %) : gardée
  const edited = Object.assign({}, OLD_DEFAULT, { minProfitPct: 2 });
  assert.ok(SB.migrateSpotList([edited], 0).list.includes(edited));
});

test('migration v7 : anciennes strategies fournies en anglais aussi', () => {
  const en = [Object.assign({}, OLD_DEFAULT, { name: 'Range — buy the dips' }), Object.assign({}, OLD_PRUDENT, { name: 'Range 1h — careful (3% stop)', confirm: undefined })];
  const m = SB.migrateSpotList(en, 0, true);
  assert.equal(m.removed.length, 2);
  assert.deepEqual(m.list.map(x => x.name), SB.PRESET_EN);
});

// ---------- v8 : filtre de tendance de fond (momentum, Liu, Tsyvinski & Goldstein 2021) ----------
test('tendance de fond : prix sous son niveau d\'il y a N jours → pas d\'achat', () => {
  // bougies 1h : 30 jours de range puis 20 jours de range 20 % plus bas (même forme, donc mêmes supports)
  const a = rangeMarket(720, 100, 110), b = rangeMarket(480, 80, 88, a[a.length - 1].time + 3600);
  const cs = a.concat(b);
  const s = S({ lookback: 150 });
  const all = SB.runSpotBacktest(cs, s, { startIndex: 760 }).trades;
  const filt = SB.runSpotBacktest(cs, Object.assign({}, s, { trendDays: 14 }), { startIndex: 760 }).trades;
  assert.ok(all.length > 0, 'sans filtre : achats dans le range du bas');
  // 14 jours = 336 bougies : tant que le prix est sous celui d'il y a 14 jours (jusqu'à ~720+336), aucun achat
  assert.ok(filt.every(t => t.entryIndex >= 720 + 336), JSON.stringify(filt.map(t => t.entryIndex)));
  assert.ok(filt.length < all.length);
  assert.equal(SB.trendOk(cs, 1000, 14), false);
  assert.equal(SB.trendOk(cs, 1150, 14), true);
  assert.equal(SB.trendOk(cs, 10, 14), true, 'historique trop court : pas de blocage');
});
