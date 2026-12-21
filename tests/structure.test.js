const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../structure.js');
const R = require('../docs/recherche/scripts/structure-lgs/structure.js');

// bougies synthétiques : marche aléatoire reproductible
function walk(n, seed, drift = 0) {
  let x = seed, p = 100; const out = [];
  const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  for (let i = 0; i < n; i++) {
    const o = p, c = o * (1 + (rnd() - 0.5) * 0.02 + drift), h = Math.max(o, c) * (1 + rnd() * 0.006), l = Math.min(o, c) * (1 - rnd() * 0.006);
    out.push({ time: 1700000000 + i * 3600, open: o, high: h, low: l, close: c }); p = c;
  }
  return out;
}

test('tendance haussière nette : structure haussière, cassures vers le haut', () => {
  const c = walk(300, 7, 0.004), s = S.compute(c);
  assert.equal(s.dir[299], 1);
  assert.ok(s.ev.filter(e => e === 'bosUp').length > 5);
  for (let i = 0; i < 300; i++) assert.ok(s.hi[i] >= s.lo[i]);
});

test('tendance baissière nette : structure baissière', () => {
  const c = walk(300, 11, -0.004), s = S.compute(c);
  assert.equal(s.dir[299], -1);
  assert.ok(s.ev.includes('chochDown') || s.dir[0] === -1);
});

test('retournement : chochUp puis bosUp, jamais deux retournements de suite dans le même sens', () => {
  const c = walk(2000, 3), s = S.compute(c);
  let d = 0;
  for (const e of s.ev) {
    if (e === 'chochUp') { assert.notEqual(d, 1); d = 1; }
    if (e === 'chochDown') { assert.notEqual(d, -1); d = -1; }
    if (e === 'bosUp') assert.equal(d, 1);
    if (e === 'bosDown') assert.equal(d, -1);
  }
});

test('aucune information future : couper la série ne change pas le passé', () => {
  const c = walk(800, 21), full = S.compute(c), part = S.compute(c.slice(0, 500));
  for (let i = 0; i < 500; i++) { assert.equal(part.dir[i], full.dir[i]); assert.equal(part.hi[i], full.hi[i]); assert.equal(part.lo[i], full.lo[i]); }
});

test('même résultat que le portage de recherche (vérifié sur 9 ans)', () => {
  const c = walk(3000, 5), a = S.compute(c), b = R.structure(c);
  for (let i = 0; i < 3000; i++) { assert.equal(a.dir[i], b.dir[i]); assert.equal(a.hi[i], b.hi[i]); assert.equal(a.lo[i], b.lo[i]); assert.equal(a.ev[i], b.ev[i]); }
});

test('4h sur bougies 1h : seulement les bougies 4h terminées', () => {
  const c = walk(400, 9).map((k, i) => Object.assign(k, { time: 1700006400 + i * 3600 })); // 1700006400 = début de bloc 4h
  const d = S.dirOnHourly(c, 4), R4 = S.resample(c, 4), s4 = S.compute(R4);
  assert.equal(R4[0].last, 3);
  assert.equal(d[2], 0);           // 1re bougie 4h pas terminée
  assert.equal(d[3], s4.dir[0]);   // terminée à la clôture de la 4e bougie 1h
  assert.equal(d[6], s4.dir[0]);
  assert.equal(d[7], s4.dir[1]);
});

test('last : état final et depuis quand', () => {
  const c = walk(300, 7, 0.004), l = S.last(c);
  assert.equal(l.dir, 1); assert.ok(l.since <= c[299].time); assert.ok(l.hi >= l.lo);
  assert.equal(S.last([]), null);
});
