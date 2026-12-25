const test = require('node:test');
const assert = require('node:assert/strict');
const Past = require('../past.js');
const H = 3600e3, T0 = 1.7e12 - (1.7e12 % H);

// OKX fabriqué : bougies depuis T0 − 5000 h ; compte les bougies demandées
function fake() {
  const w = { now: T0 + 1000, asked: 0, calls: 0, bad: null, first: T0 - 5000 * H };
  const k = t => ({ time: t / 1000, open: t / H, high: t / H + 1, low: t / H - 1, close: w.bad === t ? -1 : t / H + 0.5, volume: 7 });
  const span = (a, b) => { const o = []; for (let t = Math.max(w.first, Math.ceil(a / H) * H); t <= b; t += H) o.push(k(t)); w.asked += o.length; w.calls++; return o; };
  w.api = {
    fetchHistory: async (s, iv, from, tick, max, to) => ({ candles: span(from, Math.floor(to / H) * H).filter(x => x.time * 1000 + H <= w.now) }),
    fetchCandles: async (s, iv, n) => { const last = Math.floor(w.now / H) * H; return span(last - (n - 1) * H, last); },
  };
  const mem = new Map();
  w.db = { get: async key => mem.get(key), set: async (key, v) => { mem.set(key, v); } };
  w.past = () => Past.create(w.db, w.api, () => w.now); // un nouvel objet = l'app rouverte
  return w;
}
const settle = () => new Promise(r => setTimeout(r, 5));
const contiguous = l => l.every((x, i) => !i || x.time - l[i - 1].time === 3600);

test('historique : la deuxième ouverture ne demande que les heures manquantes', async () => {
  const w = fake(), a = await w.past().history('X', '1h', T0 - 2000 * H, null, 60000);
  await settle();
  assert.equal(a.length, 2000); assert.equal(w.asked, 2001);
  w.now += 5 * H; w.asked = 0;
  const b = await w.past().history('X', '1h', T0 - 2000 * H, null, 60000);
  assert.equal(b.length, 2005); assert.ok(contiguous(b)); assert.ok(w.asked < 10, w.asked);
  assert.deepEqual(b.slice(0, 2000), a);
  await settle(); w.asked = 0;
  assert.equal((await w.past().history('X', '1h', T0 - 10 * H, null, 60000)).length, 15);
  assert.equal(w.asked, 0, 'rien de nouveau : aucune demande');
});

test('historique : période plus ancienne ajoutée devant, sans trou ni doublon', async () => {
  const w = fake(); await w.past().history('X', '1h', T0 - 100 * H, null, 60000); await settle(); w.asked = 0;
  const b = await w.past().history('X', '1h', T0 - 300 * H, null, 60000);
  assert.equal(b.length, 300); assert.ok(contiguous(b)); assert.ok(w.asked < 210);
});

test('historique : un mois passé est lu seul, sans remplir la mémoire', async () => {
  const w = fake(); await w.past().history('X', '1h', T0 - 100 * H, null, 60000); await settle(); w.asked = 0;
  const m = await w.past().history('X', '1h', T0 - 3000 * H, null, 60000, T0 - 2300 * H);
  assert.equal(m.length, 700); assert.ok(m[699].time * 1000 < T0 - 2300 * H); assert.ok(w.asked < 710);
  const k = await w.past().history('X', '1h', T0 - 90 * H, null, 60000, T0 - 50 * H);
  assert.equal(k.length, 40);
});

test('mémoire en désaccord avec OKX, ou illisible : tout est relu', async () => {
  const w = fake(); await w.past().history('X', '1h', T0 - 50 * H, null, 60000); await settle();
  w.now += 3 * H; w.bad = T0 - H;
  const b = await w.past().history('X', '1h', T0 - 50 * H, null, 60000);
  assert.equal(b.length, 53); assert.equal(b[49].close, -1);
  w.db.get = async () => { throw new Error('idb'); };
  assert.equal((await w.past().history('X', '1h', T0 - 50 * H, null, 60000)).length, 53);
  w.db.get = async () => ({ v: 1, from: 5, rows: new Float64Array(7) });
  assert.equal((await w.past().history('X', '1h', T0 - 50 * H, null, 60000)).length, 53);
});

test('bougies récentes : identiques avec ou sans mémoire, la dernière est en cours', async () => {
  const w = fake(), a = await w.past().recent('X', '1h', 746); await settle();
  assert.equal(a.length, 746);
  w.now += 7 * H + 1200e3; w.asked = 0;
  const b = await w.past().recent('X', '1h', 746), all = await w.api.fetchCandles('X', '1h', 746);
  assert.deepEqual(b, all); assert.ok(w.asked - 746 < 20);
  await settle(); w.now += 900 * H; // longue absence : lecture complète, puis de nouveau rapide
  assert.deepEqual(await w.past().recent('X', '1h', 746), await w.api.fetchCandles('X', '1h', 746)); await settle(); w.asked = 0;
  assert.equal((await w.past().recent('X', '1h', 746)).length, 746);
  assert.ok(w.asked < 10, 'la mémoire a été refaite ' + w.asked);
});

test('panne réseau : l\'erreur remonte, et la demande suivante marche', async () => {
  const w = fake(), p = w.past(), f = w.api.fetchHistory;
  w.api.fetchHistory = async () => { throw new Error('réseau'); };
  await assert.rejects(p.history('X', '1h', T0 - 50 * H, null, 60000));
  w.api.fetchHistory = f;
  assert.equal((await p.history('X', '1h', T0 - 50 * H, null, 60000)).length, 50);
});
