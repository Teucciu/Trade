const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../orders.js');
const R = require('../rebound.js');
const H = 3600, D = 86400, T = 1.7e9 - (1.7e9 % D);

// marché agité, comme dans alerts.test.js : une vraie note de rebond
const daily = Array.from({ length: 600 }, (_, i) => { const p = 100 + 6 * Math.sin(i / 3); return { time: T - (600 - i) * D, open: p, high: p + 3, low: p - 3, close: p, volume: 24 }; });
const h1 = Array.from({ length: 760 }, (_, i) => ({ time: T - (759 - i) * H, open: 100, high: 102, low: 98, close: 100, volume: 1 }));
const rb = R.now(h1, daily, 100), at = c => R.zone(rb.f, c).price, now = T + 1800;
const base = { rb, need: 85, target: at(85), fall: null, h1, usdc: [], price: 100, now };
const st = (price, o) => O.check(O.place(price, now - 60, 98), Object.assign({}, base, o)).state; // chances du marché du test : 78 % au prix actuel, 94 % à −10 %

test('garder à 4 points autour du but, sinon descendre ou monter', () => {
  assert.ok(R.chance(rb.f, 99.9) < 81 && R.chance(rb.f, 91) > 90, 'le marché du test couvre la fourchette');
  for (const c of [81.5, 85, 88.5]) assert.equal(st(at(c) * 1.0001), 'keep', c);
  assert.equal(st(99.5), 'down');
  assert.equal(st(91), 'up');
  assert.equal(st(91, { target: null }), 'keep', 'pas de nouvelle zone : rien à déplacer');
});

test('annuler : chute en cours, ou plus aucune zone', () => {
  assert.equal(st(at(85), { fall: { low: 90 } }), 'cancel');
  assert.equal(st(99.9, { target: null }), 'cancel');
  assert.equal(st(99.9, { target: 99.95 }), 'cancel', 'jamais « descendre » vers un prix plus haut');
});

test('palier suivant : au moins 2 % sous le précédent', () => {
  const p = at(85);
  assert.equal(st(p, { cap: p * 1.01 }), 'keep');
  assert.equal(st(p, { cap: p * 0.99, target: p * 0.99 }), 'down');
});

test('ordre sûrement passé : bougie, prix en direct, vrais prix USDC', () => {
  const o = { price: 97, time: T - 5 * H + 60 }, k = h1.map(x => Object.assign({}, x));
  assert.equal(O.touched(o, k, [], 100, now), null);
  k[757].low = 96.9;
  assert.equal(O.touched(o, k, [], 100, now), k[757].time);
  assert.equal(O.touched(o, k, [{ time: k[757].time, low: 97.05 }], 100, now), null);
  assert.equal(O.touched(o, h1, [], 97, now), now);
  k[700].low = 90; k[757].low = 98;
  assert.equal(O.touched(o, k, [], 100, now), null, 'avant l\'ordre : ne compte pas');
  assert.equal(O.check(o, Object.assign({}, base, { price: 96 })).state, 'hit');
});

test('bougie de la pose : ne compte pas si le prix y était déjà passé sous l\'ordre', () => {
  const k = h1.map(x => Object.assign({}, x)); k[759].low = 95;
  assert.equal(O.touched(O.place(97, now, 95), k, [], 100, now), null);
  assert.equal(O.touched(O.place(97, now, 98), k, [], 100, now), now);
});

test('actif : consommé par un achat plus récent, ici ou dans le Journal', () => {
  const o = O.place(97, 1000, 99);
  assert.deepEqual(O.active(o, [], []), { price: 97, time: 1000 });
  assert.ok(O.active(o, [{ time: 900 }], [{ buyTime: 900 }]));
  assert.equal(O.active(o, [{ time: 1000 }], []), null);
  assert.equal(O.active(o, [], [{ buyTime: 1200 }]), null);
  for (const bad of [null, undefined, {}, { price: 'x', time: 1 }, { price: 5 }, O.cancel(1000)]) assert.equal(O.active(bad, [], []), null);
});

test('deux appareils : le plus récent gagne, dans les deux sens', () => {
  const a = O.place(97, 1000, 99), b = O.cancel(2000);
  assert.deepEqual(O.newest(a, b), b); assert.deepEqual(O.newest(b, a), b);
  assert.deepEqual(O.newest(a, null), a); assert.equal(O.newest(null, null), null);
  assert.deepEqual(O.newest(a, { price: 98, time: 1000 }), O.newest({ price: 98, time: 1000 }, a));
});

test('alertes OKX : trois prix ronds de chaque côté, jamais collés au prix', () => {
  assert.deepEqual(O.rings(49930, O.GAP.BTCUSDT), [47000, 48000, 49000, 51000, 52000, 53000]); // 50 000 est à 0,14 % : trop près
  assert.deepEqual(O.rings(49500, O.GAP.BTCUSDT), [47000, 48000, 49000, 50000, 51000, 52000]);
  assert.deepEqual(O.rings(1590, O.GAP.ETHUSDT), [1450, 1500, 1550, 1600, 1650, 1700]);
  for (let p = 0.7; p < 3e5; p *= 1.013) for (const g of [2, 3]) {
    const l = O.rings(p, g), low = l.filter(x => x < p), high = l.filter(x => x > p);
    assert.equal(high.length, 3); assert.equal(low.length, 3, `${p}`);
    for (let i = 1; i < l.length; i++) assert.ok(l[i] > l[i - 1]);
    assert.ok(Math.min(p - low[2], high[0] - p) >= p * 0.003 - 1e-9, `${p} : trop près`);
    const step = ((l[1] - l[0]) / p) * 100; assert.ok(step > g * 0.6 && step < g * 1.6, `${p} : ${step} %`);
    assert.ok(O.ringing(l, p)); assert.ok(!O.ringing(l, l[0] * 0.99)); assert.ok(!O.ringing(l, l[5] * 1.01));
  }
  for (const bad of [null, undefined, NaN, 0, -1]) assert.deepEqual(O.rings(bad, 2), []);
  for (const bad of [null, undefined, {}, [], [5]]) assert.equal(O.ringing(bad, 5), false);
});

test('ALL IN : un ordre à refaire va sur la crypto la plus proche de sa zone', () => {
  assert.equal(O.elsewhere('up', 8, 5), true, 'l\'autre est nettement plus proche');
  assert.equal(O.elsewhere('down', 5, 8), false);
  assert.equal(O.elsewhere('up', 5.4, 5), false, 'presque à égalité : on ne change pas');
  assert.equal(O.elsewhere('cancel', null, 9), true, 'plus de zone ici');
  assert.equal(O.elsewhere('cancel', null, null), false, 'aucune zone nulle part');
  assert.equal(O.elsewhere('keep', 8, 1), false, 'un ordre encore bon reste où il est');
  assert.equal(O.elsewhere('hit', 8, 1), false);
  assert.equal(O.elsewhere('up', 0, 3), false, 'le prix est déjà dans la zone ici');
});
