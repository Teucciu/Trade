const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../direct.js');
const L = require('../ladder.js');
// bougies fabriquées ; état et chances calculés par le script de recherche en Python (m3.py)
const FX = require('./fixtures/direct.json');
const h1 = FX.h1.map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume }));
const P = h1[h1.length - 1].open, f = D.state(h1, P, 1), cfg = L.normalize({});

test('même état et mêmes chances que la recherche', () => {
  FX.state.forEach((v, i) => assert.ok(Math.abs(f.x[i] - v) < 1e-6, `variable ${i} : ${f.x[i]} / ${v}`));
  for (const [u, T, d, up, dn, race, fall] of FX.cases) {
    const at = (a, b, n) => assert.ok(Math.abs(a - b) < 1e-3, `${n} ${u}/${T}/${d} : ${a} / ${b}`);
    at(D.reach(f, P * (1 + u / 100), T), up, 'up'); at(D.reach(f, P * (1 - u / 100), T), dn, 'dn');
    const r = D.first(f, P * (1 + u / 100), P * (1 - d / 100)); at(r.up, race, 'monte'); at(r.down, fall, 'descend');
  }
});

test('plus loin ou moins de temps : moins de chance', () => {
  for (const s of [1, -1]) for (const T of [6, 24, 72, 168]) for (let u = 0.3; u < 9; u += 0.3) assert.ok(D.reach(f, P * (1 + s * (u + 0.3) / 100), T) <= D.reach(f, P * (1 + s * u / 100), T) + 1e-9, `${s} ${T} ${u}`);
  for (const u of [0.5, 1, 2, 4]) for (const [a, b] of [[6, 24], [24, 72], [72, 168]]) assert.ok(D.reach(f, P * (1 + u / 100), a) < D.reach(f, P * (1 + u / 100), b));
  for (const u of [1, 2, 4]) for (const d of [1, 2, 4]) { const s = D.first(f, P * (1 + u / 100), P * (1 - d / 100)); assert.ok(s.up > 0 && s.down > 0 && s.up + s.down <= 100, `${u}/${d} ${s.up} ${s.down}`); }
  const r = D.first(f, P * 1.02, P * 0.98); assert.ok(Math.abs(r.up - r.down) < 1e-9); // même distance : pile ou face
});

test('far : le prix annoncé a bien la chance annoncée', () => {
  for (const s of [1, -1]) { const a = D.far(f, 50, 24, s), b = D.far(f, 25, 24, s); assert.ok(D.reach(f, a, 24) >= 50 && D.reach(f, a * (1 + s * 0.002), 24) < 50 && s * (b - a) > 0); }
  assert.equal(D.far(f, 100, 24, 1), null);
});

test('track : la chance monte avec le prix, échéance, vente atteinte', () => {
  const now = 2e9, tr = { entry: P, time: now - 3600, qty: 1, amountUsdt: P }, at = p => D.track(D.state(h1, p, 1), cfg, tr, now);
  assert.ok(at(P * 1.015).sell > at(P).sell && at(P).sell > at(P * 0.97).sell);
  assert.equal(at(P * 0.99).back, null); assert.ok(at(P * 1.015).back < at(P * 1.005).back);
  assert.deepEqual(at(P * 1.03), { done: true });
  assert.deepEqual(D.track(f, cfg, Object.assign({}, tr, { time: now - 8 * 86400 }), now), { late: true });
  const free = D.track(f, cfg, Object.assign({}, tr, { free: true }), now); assert.ok(free.until === null && free.sell > at(P).sell);
  assert.ok(D.track(f, cfg, Object.assign({}, tr, { time: now - 6 * 86400 }), now).sell < at(P).sell); // moins de temps devant soi
});

test('flow : part des achats, volume, et rien si trop peu d\'échanges', () => {
  const now = 1e12, k = Array.from({ length: 40 }, (_, i) => ({ time: now - i * 15e3, size: 1, buy: i % 4 !== 0 }));
  const r = D.flow(k, { hourVol: 240 }, now, 15);
  assert.equal(r.buy, 75); assert.equal(r.minutes, 10); assert.ok(Math.abs(r.volume - 40 / (240 * 9.75 / 60)) < 1e-9);
  assert.equal(D.flow(k.slice(0, 5), null, now, 15), null);
  assert.equal(D.flow(k, null, now + 3600e3, 15), null);
});

test('state : pas assez de bougies', () => { assert.equal(D.state(h1.slice(-700), P, 1), null); assert.equal(D.state(null, P, 1), null); });
