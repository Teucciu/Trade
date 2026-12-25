const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sync.js');

const D = 86400, T = 1.79e9;
const tr = (id, o) => Object.assign({ id, sym: 'BTCUSDT', entry: 40000, exit: 41000, amount: 1000, buyTime: T - D, sellTime: T }, o);
const st = (id, o) => Object.assign({ id, entry: 40000, amountUsdt: 1000, qty: 0.025, time: T - D }, o);
const P = (journal, btc, o) => Object.assign({ journal: journal || [], held: { BTCUSDT: btc || [], ETHUSDT: [] }, capital: 5500 }, o);
const names = s => s.journal.map(x => x.id).join();
const held = s => s.held.BTCUSDT.map(x => x.id).join();

/** Un appareil, comme sync-view.js : lit la note, fusionne, l'écrit. */
function device(p) {
  let base = null, marks = {};
  const d = { p, last: null, sync(cloud, now, lose) { const m = S.merge(d.p, cloud.v ? S.parse(cloud.v) : null, base, marks, now); d.p = JSON.parse(JSON.stringify(m)); base = S.baseOf(m); marks = m.marks; if (!lose) cloud.v = S.text(m); return m; } };
  return d;
}

test('première liaison : les trades des deux appareils sont réunis', () => {
  const c = {}, a = device(P([tr('a')])), b = device(P([tr('b', { exit: 45000 })], [st('h', { entry: 38000 })], { capital: 9000, allIn: true }));
  a.sync(c, 1); b.sync(c, 2); a.sync(c, 3);
  assert.equal(names(a.p), 'a,b'); assert.equal(names(b.p), 'a,b'); assert.equal(held(a.p), 'h');
  assert.equal(b.p.capital, 5500); // le deuxième appareil prend les réglages du premier
  assert.equal(S.text(a.p), S.text(b.p));
});

test('vente sur un appareil : elle arrive sur l\'autre et la position se ferme', () => {
  const c = {}, a = device(P([], [st('h')])), b = device(P());
  a.sync(c, 1); b.sync(c, 2); assert.equal(held(b.p), 'h');
  a.p.held.BTCUSDT = []; a.p.journal.push(tr('v'));
  a.sync(c, 3); b.sync(c, 4);
  assert.equal(held(b.p), ''); assert.equal(names(b.p), 'v');
});

test('écriture écrasée par l\'autre appareil : aucun trade perdu', () => {
  const c = {}, a = device(P([tr('x')])), b = device(P());
  a.sync(c, 1); b.sync(c, 2);
  const before = c.v;
  a.p.journal.push(tr('neuf', { exit: 43000 })); a.sync(c, 3);
  c.v = before; // b écrit sa version sans avoir vu celle de a
  a.sync(c, 4); b.sync(c, 5);
  assert.equal(names(a.p), 'neuf,x'); assert.equal(names(b.p), 'neuf,x');
});

test('suppression : reste supprimée partout, même après un écrasement, et un import refait la ramène', () => {
  const c = {}, a = device(P([tr('x'), tr('y', { exit: 44000 })])), b = device(P());
  a.sync(c, 1); b.sync(c, 2);
  const before = c.v;
  a.p.journal = a.p.journal.filter(t => t.id !== 'x'); a.sync(c, 3);
  c.v = before; b.sync(c, 4); a.sync(c, 5); b.sync(c, 6);
  assert.equal(names(a.p), 'y'); assert.equal(names(b.p), 'y');
  b.p.journal.push(tr('x')); b.sync(c, 7); a.sync(c, 8); b.sync(c, 9);
  assert.equal(names(a.p), 'x,y'); assert.equal(names(b.p), 'x,y');
});

test('mémoire de l\'appareil vidée : ce n\'est pas une suppression', () => {
  const c = {}, a = device(P([tr('x'), tr('y', { exit: 44000 }), tr('z', { exit: 42000 })]));
  a.sync(c, 1); a.p = P(); a.sync(c, 2);
  assert.equal(names(a.p), 'x,y,z');
});

test('même trade noté sur les deux appareils : compté une fois ; deux trades semblables du même appareil restent deux', () => {
  const c = {}, a = device(P([tr('a'), tr('a2')])), b = device(P([tr('b', { entry: 40050, chance: 81 })]));
  a.sync(c, 1); b.sync(c, 2); a.sync(c, 3);
  assert.equal(a.p.journal.length, 2); assert.equal(names(a.p), names(b.p));
  assert.equal(a.p.journal.filter(x => x.chance === 81).length, 1);
});

test('position ouverte sur le PC, déjà vendue dans le Journal de l\'iPhone : fermée à la liaison', () => {
  const c = {}, a = device(P([tr('v')])), b = device(P([], [st('q', { entry: 40040, chance: 79 }), st('autre', { entry: 38000 })]));
  a.sync(c, 1); b.sync(c, 2);
  assert.equal(held(b.p), 'autre'); assert.equal(b.p.journal[0].chance, 79);
  const e = {}, f = device(P([tr('v')])), g = device(P([], [st('racheté', { time: T + 60 })])); // racheté après la vente : autre position
  f.sync(e, 1); g.sync(e, 2); assert.equal(held(g.p), 'racheté');
});

test('chance calculée différemment sur chaque appareil : pas d\'aller-retour sans fin', () => {
  const c = {}, a = device(P([tr('x')])), b = device(P());
  a.sync(c, 1); b.sync(c, 2);
  a.p.journal[0].chance = 81.2; b.p.journal[0].chance = 81.3;
  a.sync(c, 3); b.sync(c, 4); const v = c.v; a.sync(c, 5); b.sync(c, 6);
  assert.equal(c.v, v); assert.equal(b.p.journal[0].chance, 81.2);
});

test('capital et ALL IN : le dernier changement passe, sans être annulé si l\'envoi échoue', () => {
  const c = {}, a = device(P()), b = device(P());
  a.sync(c, 1); b.sync(c, 2);
  b.p.allIn = true; b.p.capital = 7000; b.sync(c, 3); a.sync(c, 4);
  assert.equal(a.p.allIn, true); assert.equal(a.p.capital, 7000);
});

test('note illisible ou abîmée : refusée, ou nettoyée', () => {
  assert.throws(() => S.parse('coucou')); assert.throws(() => S.parse('{"v":2,"journal":[],"held":{}}'));
  const s = S.parse(JSON.stringify({ v: 1, journal: [tr('ok'), { id: 'x' }, tr('k', { sym: 'DOGE' }), tr('h', { note: { a: 1 } })], held: { BTCUSDT: [st('p'), { id: 'z', entry: -1 }] } }));
  assert.equal(names(s), 'h,ok'); assert.equal(s.journal[0].note, undefined); assert.equal(held(s), 'p');
});

test('ordre posé : partagé, et le dernier geste gagne (pose, déplacement, annulation)', () => {
  const c = {}, a = device(P()), b = device(P());
  a.p.orders = { BTCUSDT: { price: 45288.5, time: 100 } };
  a.sync(c, 101); b.sync(c, 102);
  assert.deepEqual(b.p.orders, { BTCUSDT: { price: 45288.5, time: 100 } });
  b.p.orders = { BTCUSDT: { price: 0, time: 200 }, ETHUSDT: { price: 1434.45, time: 200, dip: true } };
  b.sync(c, 201); a.sync(c, 202);
  assert.deepEqual(a.p.orders, b.p.orders);
  assert.equal(S.text(a.p), S.text(b.p));
  assert.deepEqual(S.snapshot({ orders: { BTCUSDT: { price: 'x', time: 1 }, DOGE: { price: 1, time: 1 } } }).orders, {});
});
