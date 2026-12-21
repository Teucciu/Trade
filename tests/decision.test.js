const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../decision-view.js');
const L = require('../ladder.js');

const C = Object.assign({}, L.DEFAULTS);
const tr = (e, top) => ({ id: 'id' + e, entry: e, qty: 1, amountUsdt: e, time: 0, top });
const st = (ref, held, price, prob, gate) => ({ price, slots: L.plan(C, ref, held, price).slots, score: prob == null ? null : { prob }, gate });

test('pas de données : chargement', () => {
  assert.equal(D.action(null).kind, 'loading');
  assert.equal(D.action({ price: null, slots: [] }).kind, 'loading');
  assert.equal(D.action(st(100, [], 99, null, 80)).kind, 'loading'); // score pas encore calculé
});

test('nouveau cycle : score sous le seuil → attendre ; au-dessus → placer l\'ordre puis acheter', () => {
  const w = D.action(st(100, [], 99, 72, 80));
  assert.equal(w.kind, 'wait'); assert.equal(w.n, 1); assert.equal(w.score, 72); assert.equal(w.gate, 80);
  const o = D.action(st(100, [], 99, 83, 80));
  assert.equal(o.kind, 'order'); assert.equal(o.n, 1); assert.ok(Math.abs(o.price - 98) < 1e-9);
  assert.ok(Math.abs(o.dist - (99 / 98 - 1) * 100) < 1e-9);
  assert.equal(D.action(st(100, [], 97.9, 83, 80)).kind, 'buy');
  // sans filtre (seuil 0) : l'ordre est proposé quel que soit le score
  assert.equal(D.action(st(100, [], 99, 40, 0)).kind, 'order');
});

test('cycle en cours : palier suivant sans filtre de score, vente prioritaire quand un objectif est atteint', () => {
  const held = [tr(98, true)];
  const o = D.action(st(110, held, 97, 10, 80));
  assert.equal(o.kind, 'order'); assert.equal(o.n, 2); assert.ok(Math.abs(o.price - 98 * 0.98) < 1e-9);
  assert.ok(o.sellNext && o.sellNext.n === 1);
  const sell = L.sellPrice(C, 98);
  const s = D.action(st(110, held, sell + 0.01, 10, 80));
  assert.equal(s.kind, 'sell'); assert.equal(s.n, 1); assert.ok(Math.abs(s.price - sell) < 1e-9);
});

test('tous les paliers achetés : attendre les reventes, la plus proche indiquée', () => {
  const held = [tr(98, true), tr(96.04), tr(94.12)];
  const h = D.action(st(110, held, 93, 90, 80));
  assert.equal(h.kind, 'hold'); assert.equal(h.held, 3); assert.equal(h.sellNext.n, 3);
  assert.ok(h.sellNext.dist > 0);
});

test('échelle : positions entre 0 et 1, prix compris', () => {
  const f = D.scale([98, 96, 94], 100);
  assert.ok(f(94) > 0 && f(94) < 0.05 && f(100) < 1 && f(100) > 0.95 && f(96) > f(94));
  assert.equal(D.scale([], null), null);
});

test('option prudente (structure 4h) : attendre si baissière, même avec un bon score', () => {
  const x = st(100, [], 99, 85, 80);
  assert.equal(D.action(Object.assign({}, x, { structGate: true, struct: { dir: -1 } })).kind, 'wait');
  assert.equal(D.action(Object.assign({}, x, { structGate: true, struct: { dir: -1 } })).why, 'struct');
  assert.equal(D.action(Object.assign({}, x, { structGate: true, struct: { dir: 1 } })).kind, 'order');
  assert.equal(D.action(Object.assign({}, x, { structGate: true, struct: null })).kind, 'loading');
  assert.equal(D.action(Object.assign({}, x, { structGate: false, struct: { dir: -1 } })).kind, 'order'); // simple information
  // le score passe avant : score trop bas → attendre pour le score
  assert.equal(D.action(Object.assign({}, st(100, [], 99, 70, 80), { structGate: true, struct: { dir: -1 } })).why, 'score');
});

test('confirmations du marché : il en faut assez pour lancer un cycle, jamais pour la suite', () => {
  const x = st(100, [], 99, 85, 80), w = (points, confMin) => D.action(Object.assign({}, x, { confMin, phase: { points } }));
  assert.equal(w(1, 2).kind, 'wait'); assert.equal(w(1, 2).why, 'conf'); assert.equal(w(1, 2).points, 1); assert.equal(w(1, 2).need, 2);
  assert.equal(w(2, 2).kind, 'order');
  assert.equal(w(0, 0).kind, 'order'); // simple information
  assert.equal(D.action(Object.assign({}, x, { confMin: 2, phase: null })).kind, 'loading');
  // score trop bas : c'est lui qui est annoncé
  assert.equal(D.action(Object.assign({}, st(100, [], 99, 70, 80), { confMin: 2, phase: { points: 1 } })).why, 'score');
  // cycle déjà lancé : les paliers suivants ne sont pas filtrés
  assert.equal(D.action(Object.assign({}, st(110, [tr(98, true)], 97, 85, 80), { confMin: 2, phase: { points: 0 } })).kind, 'order');
});
