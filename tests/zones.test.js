const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../zones.js');

let t0 = 1700000000;
const c = (o, h, l, cl) => ({ time: t0 += 3600, open: o, high: h, low: l, close: cl });

// 20 bougies « normales » d'amplitude 10 autour de 100
function filler(n = 20) {
  const out = [];
  for (let k = 0; k < n; k++) out.push(k % 2 ? c(101, 105, 95, 99) : c(99, 105, 95, 101));
  return out;
}
// filler + base (2 petites bougies 98–102) + départ haussier vers 130 + 2 bougies au-dessus
function bullishSetup() {
  return [
    ...filler(),
    c(100, 102, 98, 101),
    c(101, 102, 98, 100),
    c(101, 131, 100, 130),
    c(130, 133, 128, 131),
    c(131, 133, 128, 130),
  ];
}
const mirror = cs => cs.map(k => ({ time: k.time, open: 200 - k.open, close: 200 - k.close, high: 200 - k.low, low: 200 - k.high }));

test('aucune zone si moins de 15 bougies', () => {
  assert.deepEqual(Z.detectZones(bullishSetup().slice(-10)), []);
  assert.deepEqual(Z.detectZones([]), []);
});

test('atr : NaN avant la période, puis moyenne du true range', () => {
  const a = Z.atr(filler(20), 14);
  assert.ok(Number.isNaN(a[12]));
  assert.equal(a[14], 10);
});

test('base + départ haussier → zone de demande', () => {
  const zones = Z.detectZones(bullishSetup());
  assert.equal(zones.length, 1);
  const z = zones[0];
  assert.equal(z.type, 'demand');
  assert.equal(z.top, 101);
  assert.equal(z.bottom, 98);
  assert.equal(z.startIndex, 20);
  assert.equal(z.departIndex, 22);
  assert.equal(z.tests, 0);
  assert.equal(z.score, 92);
});

test('départ baissier → zone d\'offre (miroir)', () => {
  const zones = Z.detectZones(mirror(bullishSetup()));
  assert.equal(zones.length, 1);
  assert.equal(zones[0].type, 'supply');
  assert.equal(zones[0].bottom, 99);
  assert.equal(zones[0].top, 102);
});

test('une clôture sous la zone la supprime', () => {
  const cs = [...bullishSetup(), c(129, 129, 96, 97)];
  assert.deepEqual(Z.detectZones(cs).filter(z => z.type === 'demand'), []);
});

test('une mèche dans la zone compte un test et baisse la note de 15', () => {
  const cs = [...bullishSetup(), c(128, 128, 100.5, 120), c(120, 122, 100.8, 121)];
  const z = Z.detectZones(cs).find(z => z.type === 'demand');
  assert.equal(z.tests, 1); // deux bougies d'affilée dedans = une seule entrée
  assert.equal(z.score, 77);
});

test('zones de même type qui se chevauchent → une seule', () => {
  const cs = bullishSetup();
  let p = 130;
  for (let k = 0; k < 10; k++) { cs.push(c(p, p + 1, p - 4, p - 3)); p -= 3; } // descente lente jusqu'à ~100
  cs.push(c(100.5, 102, 99.5, 101.5), c(101.5, 102, 99.5, 100.5), c(101, 136, 100, 135));
  const demand = Z.detectZones(cs).filter(z => z.type === 'demand');
  assert.equal(demand.length, 1);
});

test('nearestZones : distance 0 dedans, en % sinon, triées', () => {
  const zones = [
    { type: 'demand', top: 90, bottom: 80, score: 50 },
    { type: 'supply', top: 125, bottom: 110, score: 50 },
    { type: 'demand', top: 102, bottom: 98, score: 50 },
  ];
  const n = Z.nearestZones(zones, 100);
  assert.deepEqual(n.map(z => z.distancePct), [0, 10, 10]);
  assert.equal(n[0].top, 102);
  assert.equal(Z.zoneAt(zones, 100).top, 102);
  assert.equal(Z.zoneAt(zones, 95), null);
});

test('alerte : une seule à l\'entrée, pas de répétition sur le bord avant le délai', () => {
  const zones = [{ type: 'demand', top: 102, bottom: 98, score: 80 }];
  const al = Z.createAlerter(300);
  assert.equal(al.check(zones, 110, 0).entered, false);
  const r = al.check(zones, 101, 10);
  assert.equal(r.entered, true);
  assert.equal(r.zone.top, 102);
  assert.equal(al.check(zones, 100, 11).entered, false);          // reste dedans
  assert.equal(al.check(zones, 102.5, 12).zone, null);             // ressort sur le bord
  assert.equal(al.check(zones, 101.9, 13).entered, false);         // rentre aussitôt : pas de 2e bip
  al.check(zones, 110, 200);
  assert.equal(al.check(zones, 101, 400).entered, true);           // après le délai : nouvelle alerte
});

test('alerte : silencieuse au chargement (prix déjà dans la zone)', () => {
  const zones = [{ type: 'supply', top: 102, bottom: 98, score: 80 }];
  const al = Z.createAlerter(300);
  const r = al.check(zones, 100, 0, true);
  assert.equal(r.entered, false);
  assert.equal(r.zone.type, 'supply');
});

test('zoneHistory : cycle de vie complet (création, entrées, cassure)', () => {
  const cs = [...bullishSetup(), c(128, 128, 100.5, 120), c(120, 125, 110, 124), c(124, 124, 96, 97)];
  const h = Z.zoneHistory(cs).filter(z => z.type === 'demand');
  assert.equal(h.length, 1);
  const z = h[0];
  assert.equal(z.departIndex, 22);
  assert.equal(z.baseLen, 2);
  assert.deepEqual(z.touches, [25, 27]);     // 2e entrée = bougie qui casse la zone
  assert.equal(z.brokenIndex, 27);
  assert.equal(Z.scoreAt(z, 25), 92);        // au moment de la 1re entrée : 0 test connu
  assert.equal(Z.scoreAt(z, 26), 77);        // ensuite : 1 test
});

test('zoneHistory : zone jamais cassée → brokenIndex Infinity', () => {
  const z = Z.zoneHistory(bullishSetup())[0];
  assert.equal(z.brokenIndex, Infinity);
  assert.deepEqual(z.touches, []);
});
