const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../levels.js');

// Marché en range : oscillation régulière entre ~100 et ~110 (période 20 bougies)
function rangeMarket(n = 200, lo = 100, hi = 110) {
  const out = []; let prev = (lo + hi) / 2;
  for (let i = 0; i < n; i++) {
    const c = (lo + hi) / 2 + ((hi - lo) / 2) * Math.sin((2 * Math.PI * i) / 20);
    const o = prev;
    out.push({ time: 1700000000 + i * 3600, open: o, high: Math.max(o, c) + 0.3, low: Math.min(o, c) - 0.3, close: c });
    prev = c;
  }
  return out;
}
function trendMarket(n = 200, start = 200, step = -0.8) {
  const out = []; let p = start;
  for (let i = 0; i < n; i++) {
    const o = p, c = p + step + Math.sin(i) * 0.3;
    out.push({ time: 1700000000 + i * 3600, open: o, high: Math.max(o, c) + 0.4, low: Math.min(o, c) - 0.4, close: c });
    p = c;
  }
  return out;
}
const S = o => Object.assign({ lookback: 300, minTouches: 2, tolerance: 'normal', minProfitPct: 1, avoidDowntrend: true, stopPct: 0, feePct: 0.1 }, o);

test('pivots : confirmés seulement k bougies plus tard', () => {
  const cs = rangeMarket(60);
  const p = L.pivots(cs, 3);
  assert.ok(p.length >= 4);
  for (const x of p) assert.equal(x.confirm, x.index + 3);
  assert.ok(p.some(x => x.kind === 'low') && p.some(x => x.kind === 'high'));
});

test('range : un support vers 100 et une résistance vers 110, plusieurs touches', () => {
  const cs = rangeMarket();
  const lv = L.findLevels(cs, S());
  const sup = lv.find(l => Math.abs(l.price - 100) < 1.5);
  const res = lv.find(l => Math.abs(l.price - 110) < 1.5);
  assert.ok(sup && sup.touches >= 3, JSON.stringify(lv));
  assert.ok(res && res.touches >= 3);
  assert.ok(sup.bottom <= sup.price && sup.price <= sup.top);
});

test('tendance : range, baisse, hausse', () => {
  assert.equal(L.trend(rangeMarket()), 'range');
  assert.equal(L.trend(trendMarket()), 'down');
  assert.equal(L.trend(trendMarket(200, 50, 0.8)), 'up');
});

test('consolidation : une période plate est détectée comme zone de stagnation', () => {
  const cs = trendMarket(60, 200, -1);
  const base = cs[cs.length - 1].close;
  for (let i = 0; i < 20; i++) cs.push({ time: 1800000000 + i * 3600, open: base, high: base + 0.2, low: base - 0.2, close: base + (i % 2 ? 0.1 : -0.1) });
  for (let i = 0; i < 10; i++) { const o = base + i * 2; cs.push({ time: 1900000000 + i * 3600, open: o, high: o + 2.2, low: o - 0.2, close: o + 2 }); }
  const boxes = L.consolidations(cs);
  const b = boxes.find(x => x.startIndex >= 59 && x.endIndex <= 80); // 59 = dernière bougie de la descente, qui clôture au niveau de la stagnation
  assert.ok(b, JSON.stringify(boxes));
  assert.ok(b.endIndex - b.startIndex >= 15);
  assert.ok(b.top - b.bottom < 2);
});

test('advise : au milieu du range → attendre le support, objectif sous la résistance, gain net calculé', () => {
  const cs = rangeMarket(205); // finit vers le milieu du range
  const a = L.advise(cs, 105, S());
  assert.equal(a.state, 'wait');
  assert.ok(Math.abs(a.entry - 100.3) < 1.2, String(a.entry));
  assert.ok(Math.abs(a.target - 109.7) < 1.2, String(a.target));
  const net = (a.target / a.entry) * 0.999 ** 2 - 1; // modèle Binance spot
  assert.ok(Math.abs(a.netPct - net * 100) < 1e-9);
  assert.ok(a.distancePct > 0);
  assert.equal(a.stop, null);
});

test('advise : prix sur le support → buy ; écart trop faible → tooNarrow ; baisse → downtrend', () => {
  const cs = rangeMarket(205);
  const sup = L.advise(cs, 105, S()).support;
  assert.equal(L.advise(cs, sup.top - 0.05, S()).state, 'buy');
  assert.equal(L.advise(cs, 105, S({ minProfitPct: 30 })).state, 'tooNarrow');
  const down = trendMarket();
  const st = L.advise(down, down[down.length - 1].close, S()).state;
  assert.ok(st === 'downtrend' || st === 'none', st);
  assert.notEqual(L.advise(down, down[down.length - 1].close, S({ avoidDowntrend: false })).state, 'downtrend');
});

test('advise avec position : prix de revente minimum (frais), tenir puis vendre', () => {
  const cs = rangeMarket(205);
  const a = L.advise(cs, 104, S(), { entry: 102 });
  const be = 102 / 0.999 ** 2;
  assert.ok(Math.abs(a.breakEven - be) < 1e-9);
  assert.ok(a.target >= be * 1.01 - 1e-9);   // jamais sous le minimum de gain
  assert.equal(a.state, 'hold');
  assert.ok(Math.abs(a.pnlPct - ((104 / 102) * 0.999 ** 2 - 1) * 100) < 1e-9);
  assert.equal(L.advise(cs, a.target + 0.01, S(), { entry: 102 }).state, 'sell');
  // en perte : on tient, jamais de conseil de vente à perte
  assert.equal(L.advise(cs, 95, S(), { entry: 102 }).state, 'hold');
});

test('stop optionnel : renvoyé seulement s\'il est demandé', () => {
  const cs = rangeMarket(205);
  const a = L.advise(cs, 105, S({ stopPct: 3 }));
  assert.ok(Math.abs(a.stop - a.entry * 0.97) < 1e-9);
});

test('historique trop court → none, sans erreur', () => {
  assert.equal(L.advise(rangeMarket(10), 105, S()).state, 'none');
  assert.deepEqual(L.findLevels([], S()), []);
});

test('tendance : baisse lente mais durable (EMA 50 nettement sous EMA 200) → down', () => {
  // -0,15 par bougie avec bruit : pente courte faible, mais baisse continue sur 300 bougies
  const out = []; let p = 200;
  for (let i = 0; i < 300; i++) { const o = p, c = p - 0.15 + Math.sin(i * 1.7) * 0.9; out.push({ time: i, open: o, high: Math.max(o, c) + 0.5, low: Math.min(o, c) - 0.5, close: c }); p = c; }
  assert.equal(L.trend(out), 'down');
});

// Revue v3 : le sens d'arrivée dans un niveau décide s'il est support ou résistance
test('prix qui monte DANS une résistance : pas de buy, la zone reste une résistance', () => {
  const cs = rangeMarket(200); // dernières bougies : remontée depuis ~103
  const res = L.findLevels(cs, S()).find(l => Math.abs(l.price - 110) < 1.5);
  const price = (res.bottom + res.top) / 2;
  const a = L.advise(cs, price, S());
  assert.notEqual(a.state, 'buy', JSON.stringify({ state: a.state, entry: a.entry }));
  assert.ok(a.support && a.support.price < 105, 'support = le niveau du bas');
  const lv = a.levels.find(l => Math.abs(l.price - 110) < 1.5);
  assert.equal(lv.side, 'r');
});

test('prix qui descend DANS un support : buy, la zone reste un support', () => {
  const cs = rangeMarket(214); // dernières bougies : descente vers ~100
  const sup = L.findLevels(cs, S()).find(l => Math.abs(l.price - 100) < 1.5);
  const price = (sup.bottom + sup.top) / 2;
  const a = L.advise(cs, price, S());
  assert.equal(a.state, 'buy');
  assert.equal(a.levels.find(l => Math.abs(l.price - 100) < 1.5).side, 's');
});

test('position : le prix entre dans la résistance au-dessus du gain minimum → sell', () => {
  const cs = rangeMarket(200);
  const res = L.findLevels(cs, S()).find(l => Math.abs(l.price - 110) < 1.5);
  const a = L.advise(cs, res.bottom + 0.05, S(), { entry: 100 });
  assert.equal(a.state, 'sell', JSON.stringify({ target: a.target, res: [res.bottom, res.top] }));
  assert.ok(Math.abs(a.target - res.bottom) < 1e-9);
});

// ---------- v4 : historique de rebond, zones d'achat, montant ----------
const bar = (i, o, h, l, c) => ({ time: 1700000000 + i * 3600, open: o, high: h, low: l, close: c });

test('bounceStats : support d\'un range → chaque arrivée par le haut rebondit', () => {
  const cs = rangeMarket(200);
  const sup = L.findLevels(cs, S()).find(l => Math.abs(l.price - 100) < 1.5);
  const st = L.bounceStats(cs, sup, S(), cs.length - 1);
  assert.ok(st.tests >= 5, JSON.stringify(st));
  assert.equal(st.bounces, st.tests);
  assert.ok(st.avgBouncePct > 5, JSON.stringify(st));
});

test('bounceStats : zone cassée → arrivée comptée, pas de rebond', () => {
  const cs = [];
  for (let i = 0; i < 20; i++) cs.push(bar(i, 110, 111, 109, 110));          // au-dessus de la zone
  cs.push(bar(20, 110, 110, 100.5, 101));                                   // arrive dans la zone 100–102
  cs.push(bar(21, 101, 101.5, 95, 96));                                     // clôture sous la zone : cassée
  for (let i = 22; i < 140; i++) cs.push(bar(i, 96, 97, 95, 96));
  const st = L.bounceStats(cs, { top: 102, bottom: 100 }, S(), cs.length - 1);
  assert.deepEqual([st.tests, st.bounces], [1, 0]);
});

test('bounceStats : arrivée récente encore indécise ignorée ; arrivée par le bas ignorée', () => {
  const above = [];
  for (let i = 0; i < 20; i++) above.push(bar(i, 110, 111, 109, 110));
  above.push(bar(20, 110, 110, 101, 101.5));                                // vient d'arriver, rien de joué
  assert.equal(L.bounceStats(above, { top: 102, bottom: 100 }, S(), above.length - 1).tests, 0);
  const below = [];
  for (let i = 0; i < 20; i++) below.push(bar(i, 95, 96, 94, 95));
  below.push(bar(20, 95, 101, 95, 100.5));                                  // monte dans la zone par le bas
  for (let i = 21; i < 140; i++) below.push(bar(i, 100, 101, 99, 100));
  assert.equal(L.bounceStats(below, { top: 102, bottom: 100 }, S(), below.length - 1).tests, 0);
});

test('advise : zones d\'achat classées (≤ 3), avec Entry, Take profit, gain net et historique', () => {
  const cs = rangeMarket(214);
  const sup = L.findLevels(cs, S()).find(l => Math.abs(l.price - 100) < 1.5);
  const a = L.advise(cs, sup.top + 0.5, S());
  assert.ok(Array.isArray(a.buyZones) && a.buyZones.length >= 1 && a.buyZones.length <= 3);
  const z = a.buyZones[0];
  assert.ok(Math.abs(z.level.price - 100) < 1.5);
  assert.equal(z.entry, z.level.top);
  assert.ok(z.target > z.entry && z.netPct > 0 && z.tests > 0 && z.bounces > 0);
  for (let i = 1; i < a.buyZones.length; i++) assert.ok(a.buyZones[i - 1].solidity >= a.buyZones[i].solidity);
  assert.deepEqual(L.advise(cs.slice(0, 10), 100, S()).buyZones, []);
});

test('positionValue : montant investi → quantité, valeur nette, P&L en USDT (frais compris)', () => {
  const v = L.positionValue({ entry: 100, amount: 500 }, 110, 0.1);
  assert.ok(Math.abs(v.qty - 4.995) < 1e-9);
  const pct = ((110 / 100) * 0.999 ** 2 - 1) * 100;
  assert.ok(Math.abs(v.pnlPct - pct) < 1e-9);
  assert.ok(Math.abs(v.pnlUsdt - 500 * pct / 100) < 1e-9);
  assert.ok(Math.abs(v.value - (500 + v.pnlUsdt)) < 1e-9);
  assert.equal(L.positionValue({ entry: 100 }, 110, 0.1), null);
  assert.equal(L.positionValue({ entry: 100, amount: 0 }, 110, 0.1), null);
});

// ---------- relecture v4 : zones d'achat cohérentes avec le bandeau ----------
const lv = (bottom, top, touches, side) => ({ bottom, top, price: (bottom + top) / 2, touches, side });
const flat = Array.from({ length: 50 }, (_, i) => bar(i, 100, 100.2, 99.8, 100));

test('buyZonesFrom : objectif = résistance suivante (comme le bandeau), support le plus proche toujours listé', () => {
  const levels = [lv(80, 81, 9, 's'), lv(85, 86, 8, 's'), lv(90, 91, 7, 's'), lv(97, 98, 2, 's'), lv(104, 105, 3, 'r')];
  const z = L.buyZonesFrom(flat, levels, 100, 1, S(), flat.length - 1);
  assert.equal(z.length, 3);
  assert.ok(z.some(x => x.level.top === 98), 'support le plus proche absent : ' + z.map(x => x.level.top));
  for (const x of z) assert.equal(x.target, 104, 'objectif ' + x.target + ' pour la zone ' + x.level.top);
});

test('buyZonesFrom : une zone au gain trop faible passe après celles qui rapportent assez', () => {
  const levels = [lv(85, 86, 8, 's'), lv(90, 91, 7, 's'), lv(97, 98, 9, 's'), lv(98.5, 99, 3, 'r')];
  const z = L.buyZonesFrom(flat, levels, 100, 1, S(), flat.length - 1);
  assert.equal(z[z.length - 1].level.top, 98, z.map(x => x.level.top + ':' + x.netPct.toFixed(2)).join(' '));
});

test('bounceStats : bougie qui traverse la zone et clôture dessous = cassure, pas un rebond', () => {
  const cs = [];
  for (let i = 0; i < 20; i++) cs.push(bar(i, 110, 111, 109, 110));
  cs.push(bar(20, 110, 110, 94, 95));                                       // traverse 100–102 et clôture dessous
  for (let i = 21; i < 140; i++) cs.push(bar(i, 115, 120, 114, 118));       // remonte fort ensuite
  const st = L.bounceStats(cs, { top: 102, bottom: 100 }, S(), cs.length - 1);
  assert.deepEqual([st.tests, st.bounces], [1, 0]);
});

// ---------- v5 : niveaux long terme ----------
// bougies journalières : un range 100–130 pendant ~3 ans (support 100 et résistance 130 touchés souvent),
// plus un creux isolé à 80 touché 2 fois seulement
function dailyRange(n = 1000) {
  const cs = [];
  for (let i = 0; i < n; i++) {
    const ph = (i % 40) / 40, mid = ph < 0.5 ? 100 + 60 * ph : 160 - 60 * ph; // 100 → 130 → 100
    let lo = mid - 1, hi = mid + 1;
    if (i === 300 || i === 700) lo = 80;
    cs.push(bar(i, mid, hi, lo, mid));
  }
  return cs;
}

test('longTermLevels : seulement les niveaux touchés au moins 4 fois, avec leur côté', () => {
  const cs = dailyRange();
  const lt = L.longTermLevels(cs, 115);
  assert.ok(lt.length >= 2, JSON.stringify(lt.map(l => [l.price, l.touches])));
  assert.ok(lt.every(l => l.touches >= 4));
  const sup = lt.find(l => Math.abs(l.price - 99) < 3), res = lt.find(l => Math.abs(l.price - 131) < 3);
  assert.ok(sup && sup.side === 's' && res && res.side === 'r');
  assert.ok(!lt.some(l => l.price < 90), 'creux à 80 touché 2 fois : ne doit pas apparaître');
  for (let i = 1; i < lt.length; i++) assert.ok(lt[i - 1].price <= lt[i].price);
  assert.deepEqual(L.longTermLevels(cs.slice(0, 10), 115), []);
});

test('ltMatch : une zone qui chevauche un niveau long terme est confirmée', () => {
  const lt = [lv(95, 101, 9, 's'), lv(128, 133, 6, 'r')];
  assert.equal(L.ltMatch(lv(100, 102, 3, 's'), lt), lt[0]);
  assert.equal(L.ltMatch(lv(110, 112, 3, 's'), lt), null);
  assert.equal(L.ltMatch(lv(110, 112, 3, 's'), []), null);
});

// ---------- v6 : confirmation de rebond, chance de gain ----------
const vbar = (i, o, h, l, c, v) => Object.assign(bar(i, o, h, l, c), { volume: v });
const Z102 = { top: 102, bottom: 100 };

test('isRebound : bougie qui descend dans la zone et clôture au-dessus (volume en option)', () => {
  const cs = [];
  for (let i = 0; i < 20; i++) cs.push(vbar(i, 110, 111, 109, 110, 10));
  cs.push(vbar(20, 104, 104.5, 101, 103, 15));   // rebond, volume 1,5 × la moyenne
  cs.push(vbar(21, 104, 105, 103, 104.5, 15));   // ne touche pas la zone
  cs.push(vbar(22, 103, 103, 101, 101.5, 15));   // clôture dans la zone
  cs.push(vbar(23, 102, 103.5, 101, 103, 5));    // rebond mais volume faible
  assert.equal(L.isRebound(cs, 20, Z102, 'candle'), true);
  assert.equal(L.isRebound(cs, 21, Z102, 'candle'), false);
  assert.equal(L.isRebound(cs, 22, Z102, 'candle'), false);
  assert.equal(L.isRebound(cs, 20, Z102, 'volume'), true);
  assert.equal(L.isRebound(cs, 23, Z102, 'candle'), true);
  assert.equal(L.isRebound(cs, 23, Z102, 'volume'), false);
  const noVol = cs.map(c => Object.assign({}, c, { volume: undefined }));
  assert.equal(L.isRebound(noVol, 20, Z102, 'volume'), false);
});

// suite d'épisodes : au-dessus (110), arrivée dans la zone 100–102, puis gain (monte à 108) ou cassure (clôture 95)
function episodes(kinds, tail = 400) {
  const cs = []; let i = 0;
  const push = (o, h, l, c) => cs.push(vbar(i++, o, h, l, c, 10));
  for (const k of kinds) {
    for (let n = 0; n < 5; n++) push(110, 111, 109, 110);
    push(110, 110, 101, 101.5);                                  // arrivée dans la zone
    if (k === 'win') { push(101.5, 103.5, 101, 103); push(103, 108.5, 102.5, 108); }       // rebond puis objectif 107
    else if (k === 'break') { push(101.5, 101.5, 94, 95); for (let n = 0; n < 3; n++) push(95, 96, 94, 95); push(95, 110, 95, 110); }
    else if (k === 'breakAfterRebound') { push(101.5, 103.5, 101, 103); push(103, 103, 94, 95); push(95, 110, 95, 110); }
  }
  for (let n = 0; n < tail; n++) push(110, 111, 109, 110);
  return cs;
}

test('winStats : part des arrivées qui atteignent l\'objectif avant de casser la zone', () => {
  const cs = episodes(['win', 'win', 'break', 'win']);
  const w = L.winStats(cs, Z102, 107, S({ lookback: 2000 }), cs.length - 1);
  assert.deepEqual([w.cases, w.wins], [4, 3]);
  assert.ok(Math.abs(w.prob - ((3 + 1) / (4 + 2)) * 100) < 1e-9);
});

test('winStats : arrivée récente encore indécise ignorée', () => {
  const cs = episodes(['win'], 0);
  for (let n = 0; n < 5; n++) cs.push(vbar(cs.length, 110, 111, 109, 110, 10));
  cs.push(vbar(cs.length, 110, 110, 101, 101.5, 10));          // vient d'arriver
  const w = L.winStats(cs, Z102, 107, S({ lookback: 2000 }), cs.length - 1);
  assert.equal(w.cases, 1);
});

test('winStats en mode confirmation : une cassure sans rebond n\'est pas un trade', () => {
  const cs = episodes(['win', 'break', 'breakAfterRebound']);
  const w = L.winStats(cs, Z102, 107, S({ lookback: 2000, confirm: 'candle' }), cs.length - 1);
  assert.deepEqual([w.cases, w.wins], [2, 1]);
  const plain = L.winStats(cs, Z102, 107, S({ lookback: 2000 }), cs.length - 1);
  assert.deepEqual([plain.cases, plain.wins], [3, 1]);
});

test('advise en mode confirmation : dans la zone sans rebond → confirm ; rebond → buy au prix actuel', () => {
  const cs = rangeMarket(214);
  const sup = L.findLevels(cs, S()).find(l => Math.abs(l.price - 100) < 1.5);
  const s = S({ confirm: 'candle' });
  const into = cs.concat([bar(214, 104, 104, sup.top - 0.1, sup.top - 0.05)]);   // descend dans la zone, clôture dedans
  const a = L.advise(into, sup.top - 0.05, s);
  assert.equal(a.state, 'confirm', JSON.stringify([a.state, a.entry]));
  const reb = into.concat([bar(215, sup.top - 0.05, sup.top + 0.8, sup.bottom + 0.05, sup.top + 0.6)]);   // rebond
  const price = sup.top + 0.7;
  const b = L.advise(reb, price, s);
  assert.equal(b.state, 'buy', JSON.stringify([b.state, b.entry]));
  assert.equal(b.entry, price);
  assert.ok(b.target > price && b.netPct >= 1);
});

test('chance : avec stop, stop ÷ (gain + stop) — mesuré sur 11 000 cas réels, écart ≤ 2 points', () => {
  assert.equal(Math.round(L.chance(100, 102, 3, 1).prob), 60);
  assert.equal(Math.round(L.chance(100, 101, 1, 1).prob), 50);
  assert.equal(L.chance(100, 102, 3, 1).mode, 'stop');
  assert.equal(L.chance(100, 99, 3, 1), null);
});

test('chance : sans stop, probabilité d\'atteindre l\'objectif en 300 bougies selon la volatilité', () => {
  const near = L.chance(100, 101, 0, 0.3), far = L.chance(100, 103, 0, 0.3), calm = L.chance(100, 103, 0, 0.15);
  assert.equal(near.mode, 'time');
  assert.ok(near.prob > far.prob && far.prob > calm.prob, JSON.stringify([near, far, calm]));
  // +2 % avec ATR 0,3 % : ≈ 59 % mesuré sur BTC/ETH 15m
  const p = L.chance(100, 102, 0, 0.3).prob;
  assert.ok(p > 52 && p < 66, String(p));
});

test('zones d\'achat : chance de gain jointe ; advise expose celle de la zone conseillée', () => {
  const cs = rangeMarket(400);
  const sup = L.findLevels(cs, S()).find(l => Math.abs(l.price - 100) < 1.5);
  const a = L.advise(cs, sup.top + 0.5, S({ stopPct: 3 }));
  for (const z of a.buyZones) assert.ok(z.win && z.win.prob > 0 && z.win.prob < 100);
  const up = (a.target / a.entry - 1) * 100;
  assert.ok(a.win && Math.abs(a.win.prob - 300 / (up + 3)) < 1e-9, JSON.stringify(a.win));
});

test('longTrend : prix comparé à la clôture d\'il y a N jours (bougies journalières clôturées)', () => {
  const daily = Array.from({ length: 60 }, (_, i) => ({ time: i * 86400, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i, volume: 1 }));
  const up = L.longTrend(daily, 130, 50);       // il y a 50 jours : clôture 110
  assert.equal(up.state, 'up'); assert.equal(up.days, 50);
  assert.ok(Math.abs(up.pct - (130 / 110 - 1) * 100) < 1e-9);
  assert.equal(L.longTrend(daily, 100, 50).state, 'down');
  assert.equal(L.longTrend(daily.slice(0, 30), 100, 50), null);
  assert.equal(L.longTrend(daily, 0, 50), null);
});
