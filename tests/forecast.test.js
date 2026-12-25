const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../forecast.js');
// bougies fabriquées ; mesures et prévisions calculées par le script de recherche en Python (docs/recherche/scripts/prediction/out.py)
const FX = require('./fixtures/forecast.json');
const bars = l => l.map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume }));
const m5 = { BTC: bars(FX.m5.BTC), ETH: bars(FX.m5.ETH) }, h1 = { BTC: bars(FX.h1.BTC), ETH: bars(FX.h1.ETH) };
const data = eth => (eth ? { m5: m5.ETH, o5: m5.BTC, h1: h1.ETH } : { m5: m5.BTC, o5: m5.ETH, h1: h1.BTC });

test('mêmes mesures et même prévision que la recherche', () => {
  for (const c of FX.cases) {
    const s = F.features(data(c.eth), c.eth, c.now), r = F.make(data(c.eth), c.eth, c.now);
    assert.equal(s.time, c.now);
    for (const k of Object.keys(c.x)) assert.ok(Math.abs(s.x[k] - c.x[k]) < 1e-6, `${k} : ${s.x[k]} / ${c.x[k]}`);
    c.steps.forEach(([mid, in50, in80, up], i) => {
      const q = r.steps[i];
      assert.equal(q.h, i + 1);
      for (const [a, b, n] of [[q.mid, mid, 'mid'], [q.in50, in50, 'in50'], [q.in80, in80, 'in80']]) assert.ok(Math.abs(a - b) < 2e-6, `${n} ${i + 1} h : ${a} / ${b}`);
      assert.ok(Math.abs(q.up - up) < 0.02, `up ${q.up} / ${up}`);
    });
  }
});

test('la bougie en cours ne compte pas : même prévision jusqu\'à la bougie suivante', () => {
  const c = FX.cases[0], a = F.make(data(0), 0, c.now), b = F.make(data(0), 0, c.now + 299);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, F.make(data(0), 0, c.now - 1));
});

test('la fourchette part du prix, s\'élargit avec le temps, et contient le trait du milieu', () => {
  for (const c of FX.cases) {
    const r = F.make(data(c.eth), c.eth, c.now), P = 1000;
    const z = F.at(r, P, 0); for (const k of ['mid', 'lo50', 'hi50', 'lo80', 'hi80']) assert.ok(Math.abs(z[k] - P) < 1e-9);
    let old = 0;
    for (let q = 0.05; q <= 6.001; q += 0.05) {
      const v = F.at(r, P, q);
      assert.ok(v.lo80 < v.lo50 && v.lo50 < v.mid && v.mid < v.hi50 && v.hi50 < v.hi80, `${q} h`);
      assert.ok(v.hi80 - v.lo80 > old, `${q} h : plus large`); old = v.hi80 - v.lo80;
    }
    const e = F.at(r, P, 6), s = r.steps[5];
    assert.ok(Math.abs(e.hi80 - P * Math.exp(s.in80)) < 1e-9 && Math.abs(e.mid - P * Math.exp(s.mid)) < 1e-9);
    assert.deepEqual(F.at(r, P, 9), e); // jamais au-delà de 6 h
    for (const k of r.steps) assert.ok(k.up > 25 && k.up < 75, 'jamais de fausse certitude sur le sens');
  }
});

test('un marché deux fois plus agité donne une fourchette nettement plus large', () => {
  const c = FX.cases[0], wild = l => l.map((k, i) => { const f = x => k.open + (x - k.open) * 2; return Object.assign({}, k, { high: f(k.high), low: f(k.low) }); });
  const a = F.make(data(0), 0, c.now), b = F.make({ m5: wild(m5.BTC), o5: m5.ETH, h1: wild(h1.BTC) }, 0, c.now);
  assert.ok(b.steps[5].in80 > a.steps[5].in80 * 1.4, `${b.steps[5].in80} / ${a.steps[5].in80}`);
});

test('pas assez de bougies, ou les deux cryptos décalées : pas de prévision', () => {
  const c = FX.cases[0], d = data(0);
  assert.equal(F.make(Object.assign({}, d, { m5: d.m5.slice(-200) }), 0, c.now), null);
  assert.equal(F.make(Object.assign({}, d, { h1: d.h1.slice(-600) }), 0, c.now), null);
  assert.equal(F.make(Object.assign({}, d, { o5: d.o5.filter(k => k.time + 300 !== c.now) }), 0, c.now), null);
  assert.equal(F.make({ m5: null, o5: null, h1: null }, 0, c.now), null);
});

test('relecture : chaque prévision ne connaît que son passé, et n\'est jugée que si le prix 6 heures après est connu', () => {
  // marche au hasard assez longue, puis une seule bougie qui saute à la fin : seule la dernière prévision doit devenir fausse
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5, T = 1767225600, walk = (step, n) => { let p = 1000; return Array.from({ length: n }, (_, i) => { const open = p; p *= 1 + rnd() * 0.002 * Math.sqrt(step / 300); return { time: T - (n - i) * step, open, close: p, high: Math.max(open, p) * 1.0004, low: Math.min(open, p) * 0.9996, volume: 5 + rnd() }; }); };
  const d = { m5: walk(300, 1100), o5: walk(300, 1100), h1: walk(3600, 860) }, a = F.check(d, false, T, 10);
  assert.equal(a.n, 10); assert.ok(a.ok >= 5, `${a.ok} sur 10`);
  for (const j of [1, 4]) { // comme si on était alors : même réponse que make
    const t = T - j * 21600, r = F.make({ m5: d.m5, o5: d.o5, h1: d.h1 }, false, t), k = d.m5.find(x => x.time + 300 === t), z = d.m5.find(x => x.time + 300 === t + 21600), e = F.at(r, k.close, 6);
    const one = F.check(d, false, t + 21600, 1); assert.deepEqual(one, { n: 1, ok: z.close >= e.lo80 && z.close <= e.hi80 ? 1 : 0 });
  }
  const jump = d.m5.slice(0, -1).concat(Object.assign({}, d.m5[1099], { close: d.m5[1099].close * 1.5 })), b = F.check(Object.assign({}, d, { m5: jump }), false, T, 10), last = F.check(d, false, T, 1);
  assert.equal(b.n, 10); assert.equal(b.ok, a.ok - last.ok);
  assert.deepEqual(F.check(Object.assign({}, d, { m5: d.m5.slice(0, -3) }), false, T, 1), { n: 0, ok: 0 });
  assert.deepEqual(F.check({ m5: [], o5: [], h1: [] }, false, T, 4), { n: 0, ok: 0 });
});
