const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../volprofile.js');

// bougie 15 min plate (haut = bas) à un prix donné, volume donné
const k = (time, price, volume) => ({ time, open: price, high: price, low: price, close: price, volume });

test('profil : POC = prix le plus échangé, zone de valeur = 70 % du volume autour du POC', () => {
  const cs = [];
  // 100 : 50 de volume, 101 : 30, 102 : 10, 103 : 10
  [[100, 50], [101, 30], [102, 10], [103, 10]].forEach(([p, v], i) => cs.push(k(i * 900, p, v)));
  const P = V.build(cs, 0, 4 * 900);
  assert.ok(Math.abs(P.poc / 100 - 1) < 0.0011, String(P.poc));
  assert.equal(P.tot, 100);
  assert.ok(P.val <= 100.1 && P.vah >= 100.9 && P.vah < 101.9, `${P.val} ${P.vah}`); // 50 + 30 = 80 % ≥ 70 %
  assert.equal(V.build(cs, 10 * 900, 20 * 900), null); // rien dans l'intervalle
});

test("volume d'une bougie réparti sur toute sa hauteur", () => {
  const P = V.build([{ time: 0, open: 100, high: 110, low: 100, close: 110, volume: 100 }], 0, 900);
  const d1 = V.density(P, 100, 105), d2 = V.density(P, 105, 110);
  assert.ok(Math.abs(d1 - d2) < 0.05 && Math.abs(d1 - 1) < 0.05, `${d1} ${d2}`);
  assert.equal(V.density(P, 120, 130), 0); // hors du profil : zone vide
});

test('contexte : profil de la veille (jour UTC) et des 7 jours, route vers la revente, POC entre achat et revente', () => {
  const day = 86400, now = 10 * day + 3600; // 1 h après minuit UTC le jour 10
  const cs = [];
  for (let t = 2 * day; t < now; t += 900) {
    const inPrev = t >= 9 * day && t < 10 * day;
    // la veille : tout autour de 100 (POC 100), avec un peu à 104 ; la semaine : autour de 102
    cs.push(k(t, inPrev ? (t % 3600 === 0 ? 104 : 100) : 102, 10));
  }
  const c = V.context(cs, now);
  assert.ok(Math.abs(c.day.poc / 100 - 1) < 0.0011, String(c.day.poc));
  assert.ok(Math.abs(c.week.poc / 102 - 1) < 0.0011, String(c.week.poc));
  const r = V.route(c, 99.5, 101.7); // le POC de la veille (100) est entre l'achat et la revente
  assert.equal(r.pocDay, true);
  assert.equal(r.pocWeek, false);
  const r2 = V.route(c, 100.6, 102.8); // au-dessus de la bosse de la veille : creux (seulement le petit volume à 104 hors route)
  assert.equal(r2.pocDay, false);
  assert.equal(r2.pocWeek, true);
  assert.ok(r2.dayRoute < 0.3, String(r2.dayRoute));
  assert.equal(V.context([], now), null);
});
