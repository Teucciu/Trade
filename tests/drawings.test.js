const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../drawings.js');
const rows = [0, 1, 2, 3].map(i => ({ time: 1000 + i * 100, high: 110 + i, low: 90 + i }));

test('fibo : 0 à la fin du mouvement, 1 au début, 0,5 au milieu', () => {
  const l = D.fibo({ p: 100 }, { p: 200 });
  assert.deepEqual([l[0].p, l[3].p, l[6].p], [200, 150, 100]);
  assert.ok(Math.abs(l[4].p - 138.2) < 1e-9);
});
test('heure et rang : aller-retour, avant et après les bougies, autre durée', () => {
  for (const t of [700, 1000, 1050, 1230, 1300, 1900]) assert.ok(Math.abs(D.toTime(rows, 100, D.toIndex(rows, 100, t)) - t) < 1e-9, t);
  assert.equal(D.toIndex(rows, 100, 1500), 5);
  assert.equal(D.toIndex([], 100, 5), null);
  const hole = [{ time: 0 }, { time: 100 }, { time: 500 }]; // coupure
  assert.equal(D.toIndex(hole, 100, 300), 1.5);
  assert.equal(D.toTime(hole, 100, 1.5), 300);
});
test('aimant : haut ou bas de la bougie, seulement tout près', () => {
  const y = p => 300 - p;
  assert.deepEqual(D.snap(rows, 1.2, y(111) + 5, y, 10), { t: 1100, p: 111 });
  assert.deepEqual(D.snap(rows, 1, y(91) - 5, y, 10), { t: 1100, p: 91 });
  assert.equal(D.snap(rows, 1, y(100), y, 5), null);
  assert.equal(D.snap(rows, 9, 0, y, 5), null);
});
test('toucher un dessin', () => {
  const q = [{ x: 0, y: 0 }, { x: 100, y: 100 }], d = (kind, x, y, p = q, box) => D.distance({ kind }, p, x, y, 300, box);
  assert.equal(d('hline', 250, 7, [{ x: 0, y: 0 }]), 7);
  assert.ok(d('line', 50, 50) < 1e-9 && d('arrow', 200, 100) === 100);
  assert.equal(d('rect', 50, 50), 50); assert.equal(d('rect', 50, 2), 2);
  assert.equal(d('fibo', 80, 50), 0); // ligne des 50 %
  assert.equal(d('pencil', 100, 90), Math.SQRT1_2 * 10);
  assert.equal(d('text', 25, 5, [q[0]], { x: 0, y: 0, w: 20, h: 10 }), 5);
});
test('dessins lus : ce qui est abîmé est ignoré', () => {
  const p = { t: 1, p: 2 }, good = { id: 'a', kind: 'line', color: 'up', pts: [p, p] };
  assert.deepEqual(D.clean([good, null, { kind: 'x', pts: [p] }, { kind: 'toString', pts: [p, p] }, { kind: 'line', pts: [p] }, { kind: 'fibo', pts: [p, { t: 'a', p: 1 }] }, { kind: 'text', pts: [p] }]), [good]);
  assert.equal(D.clean([{ kind: 'hline', color: 'rose', pts: [p] }])[0].color, 'ink');
  assert.equal(D.clean([{ kind: 'text', text: 'x'.repeat(200), pts: [p] }])[0].text.length, D.MAX_TEXT);
  assert.equal(D.clean(Array(150).fill(good)).length, D.MAX);
  for (const x of [null, {}, 'a']) assert.deepEqual(D.clean(x), []);
});
