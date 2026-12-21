const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../phase.js');

const T0 = 1700006400; // minuit UTC
const D = 86400;
const day = (i, c, w = 1) => ({ time: T0 + i * D, open: c, high: c * (1 + w / 100), low: c * (1 - w / 100), close: c, volume: 10 });
const path = (n, f, w) => Array.from({ length: n }, (_, i) => day(i, f(i), w));
// bougies 1h tirées d'une bougie jour (même prix, clôture en haut ou en bas de la bougie)
const hours = (from, n, price, up) => Array.from({ length: n }, (_, i) => { const p = price(i); return { time: from + i * 3600, open: p, high: p * 1.002, low: p * 0.998, close: p * (up ? 1.0015 : 0.9985), volume: 5 }; });

test('Stages : hausse = 2, sommet = 3, baisse = 4, base = 1', () => {
  const d = path(420, i => (i < 120 ? 100 + i : i < 200 ? 220 : i < 300 ? 220 - (i - 200) : 120));
  const s = P.stages(d).stage;
  assert.equal(s[20], 0);          // pas assez d'historique
  assert.equal(s[110], 2);
  assert.equal(s[195], 3);         // plat après une hausse
  assert.equal(s[290], 4);
  assert.equal(s[400], 1);         // plat après une baisse
});

test('RSI : 100 si le prix ne fait que monter, 0 s\'il ne fait que baisser, 50 s\'il ne bouge pas', () => {
  assert.equal(P.rsi(path(40, i => 100 + i), 14)[39], 100);
  assert.ok(P.rsi(path(40, i => 100 - i), 14)[39] < 1e-9);
  assert.equal(P.rsi(path(40, () => 100), 14)[39], 50);
});

test('4 confirmations sur 4 : hausse ample, RSI haut, Stage 2, bougies qui clôturent en haut', () => {
  const d = path(400, i => (i < 340 ? 100 + Math.sin(i / 5) : 100 + (i - 339) * 1.5));
  const h = hours(T0 + 392 * D, 8 * 24 + 1, () => 188, true);
  const r = P.now(h, d);
  assert.deepEqual(r.ok, { ampl: true, mom: true, stage: true, flow: true });
  assert.equal(r.points, 4); assert.equal(r.stage, 2); assert.ok(r.ampl > 3); assert.ok(r.days > 1);
});

test('marché serré et vendeur : amplitude et acheteurs non confirmés', () => {
  const d = path(400, i => (i < 330 ? 100 + 15 * Math.sin(i / 6) : 100), 0.5);
  const r = P.now(hours(T0 + 392 * D, 8 * 24 + 1, () => 100, false), d);
  assert.equal(r.ok.ampl, false); assert.equal(r.ok.flow, false); assert.ok(r.ampl < 0.5); assert.ok(r.flow < 0);
});

test('historique insuffisant : null, et -1 dans la série', () => {
  assert.equal(P.now(hours(T0, 10, () => 100, true), path(400, () => 100)), null);
  assert.equal(P.now(hours(T0 + 50 * D, 200, () => 100, true), path(50, () => 100)), null);
  assert.equal(P.points(hours(T0, 200, () => 100, true), path(30, () => 100))[199], -1);
});

test('aucune information future : tronquer ou changer la suite ne change pas le passé', () => {
  let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647 - 0.5;
  const h = []; let p = 100;
  for (let i = 0; i < 420 * 24; i++) { const o = p; p *= 1 + rnd() * 0.02; h.push({ time: T0 + i * 3600, open: o, high: Math.max(o, p) * 1.003, low: Math.min(o, p) * 0.997, close: p, volume: 1 + Math.abs(rnd()) * 9 }); }
  const toDays = a => { const m = new Map(); for (const k of a) { const t = Math.floor(k.time / D) * D, y = m.get(t); if (!y) m.set(t, { time: t, open: k.open, high: k.high, low: k.low, close: k.close }); else { y.high = Math.max(y.high, k.high); y.low = Math.min(y.low, k.low); y.close = k.close; } } return [...m.values()]; };
  const full = P.points(h, toDays(h)), cut = 400 * 24 + 7;
  const part = h.slice(0, cut + 1);
  part[cut] = Object.assign({}, part[cut], { high: 1e6, low: 1, close: 5, volume: 1e6 }); // bougie en cours : ignorée
  const pts = P.points(part, toDays(h.slice(0, 400 * 24)));
  for (let i = 0; i <= cut; i++) assert.equal(pts[i], full[i], 'bougie ' + i);
  assert.ok(new Set(full).size >= 3); // la série varie vraiment
  assert.equal(P.now(part, toDays(h.slice(0, 400 * 24))).points, full[cut]);
});

test('balayage : plus bas 24 h cassé puis repris (piège), clôture sous le niveau = pas un balayage', () => {
  const h = hours(T0, 60, () => 100, true);
  h[55] = Object.assign({}, h[55], { low: 97, close: 100.1 });
  const s = P.sweep(h);
  assert.equal(s.side, 'low'); assert.equal(s.span, 24); assert.equal(s.time, h[55].time); assert.ok(Math.abs(s.level - 99.8) < 1e-9);
  h[55] = Object.assign({}, h[55], { close: 97.5 });
  assert.equal(P.sweep(h.slice(0, 57)), null);
  const u = hours(T0, 60, () => 100, true); u[50] = Object.assign({}, u[50], { high: 103, close: 100 });
  assert.equal(P.sweep(u).side, 'high');
});
