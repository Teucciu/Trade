const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../chartinfo.js');

test('pick : zone sous le doigt, ligne proche, rien de loin ; le plus proche d\'abord', () => {
  const cands = [
    { id: 'zone', y1: 100, y2: 160, x0: 50 },
    { id: 'poc', y1: 130, y2: 130 },
    { id: 'loin', y1: 300, y2: 300 },
  ];
  assert.deepEqual(C.pick(cands, 200, 135).map(h => h.id), ['poc', 'zone']); // POC à 5 px : la ligne passe devant la zone
  assert.deepEqual(C.pick(cands, 200, 140).map(h => h.id), ['zone', 'poc']); // POC à 10 px : la zone sous le doigt d'abord
  assert.deepEqual(C.pick(cands, 200, 130).map(h => h.id), ['poc', 'zone']); // à égalité (0), la plus fine d'abord
  assert.deepEqual(C.pick(cands, 10, 130).map(h => h.id), ['poc']); // à gauche du début de la zone
  assert.deepEqual(C.pick(cands, 200, 250).map(h => h.id), []);
  assert.deepEqual(C.pick([{ id: 'x', y1: null, y2: 3 }], 0, 3), []);
  assert.deepEqual(C.pick([{ id: 'box', y1: 0, y2: 50, x0: 100, x1: 200 }], 250, 20), []); // après la fin de la zone
  assert.deepEqual(C.pick([{ id: 'box', y1: 0, y2: 50, x0: 100, x1: 200 }], 150, 20).map(h => h.id), ['box']);
});

test('doubleTap : deux appuis rapides et proches seulement', () => {
  const tap = C.doubleTap(350, 30);
  assert.equal(tap(0, 10, 10), false);
  assert.equal(tap(200, 20, 15), true);
  assert.equal(tap(300, 20, 15), false); // un 3e appui recommence
  assert.equal(tap(1000, 20, 15), false);
  assert.equal(tap(1500, 20, 15), false); // trop lent
  assert.equal(tap(1600, 200, 15), false); // trop loin
});
