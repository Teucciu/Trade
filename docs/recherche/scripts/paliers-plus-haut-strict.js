// Laisser un palier monter au-delà de +2 % : objectif plus haut ou stop suiveur, pour P1, P2 ou P3 (rang d'achat dans le cycle).
// Essais : fenêtres de 6 mois démarrant tous les 3 jours (juin 2023 → juin 2026), BTC + ETH, 3 paliers, 5 500 € par actif.
const fs = require('fs'), D = process.env.DATA || './'; // dossier contenant data9/ (bougies OKX 1h)
// Version stricte : « hors cycle » est décidé sur la clôture de la bougie précédente (aucune information du futur).
const FEE = 0.001, TR = 5500 / 3, STEP = 0.02;
const net = (e, g) => e * (1 + g) / (1 - FEE) ** 2;
// v : { tg: [g1,g2,g3] objectifs nets, trail: [null|t1,...] stop suiveur après +2 %, free: palier en profit ne bloque pas un nouveau cycle }
function sim(h, k0, k1, v) {
  let held = [], sells = 0, realized = 0, worst = 0, full = 0;
  for (let k = k0; k < k1; k++) {
    const c = h[k], pc = h[k - 1].close;
    held = held.filter(t => {
      if (t.j >= k) return true;
      const tr = v.trail && v.trail[t.slot];
      if (tr) {
        if (t.peak == null) { if (c.high >= net(t.e, 0.02)) t.peak = c.high; return true; }
        const stop = Math.max(net(t.e, 0.02), t.peak * (1 - tr));
        if (c.low <= stop) { const px = c.open < stop ? c.open : stop; sells++; realized += TR * (1 - FEE) / t.e * px * (1 - FEE) - TR; return false; }
        t.peak = Math.max(t.peak, c.high); return true;
      }
      const tp = net(t.e, v.tg[t.slot]);
      if (c.high >= tp) { sells++; realized += TR * (1 - FEE) / t.e * tp * (1 - FEE) - TR; return false; }
      return true;
    });
    const ladder = v.free ? held.filter(t => !(pc >= net(t.e, 0.02) && (v.tg[t.slot] > 0.02 || (v.trail && v.trail[t.slot])))) : held;
    if (!ladder.length && held.length < 3) {
      let m = 0; for (let i = k - 24; i < k; i++) m = Math.max(m, h[i].high);
      const l = m * (1 - STEP);
      if (c.low <= l) held.push({ e: Math.min(c.open, l), j: k, slot: 0 });
    }
    while (held.length < 3) {
      const lad = v.free ? held.filter(t => !(t.e && pc >= net(t.e, 0.02) && (v.tg[t.slot] > 0.02 || (v.trail && v.trail[t.slot])))) : held;
      if (!lad.length) break;
      const l = Math.min(...lad.map(t => t.e)) * (1 - STEP);
      if (c.low > l) break;
      held.push({ e: Math.min(c.open, l), j: k, slot: Math.min(2, lad.length) });
    }
    if (held.length === 3) full++;
    const lat = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0);
    worst = Math.min(worst, lat);
  }
  const last = h[k1 - 1].close, latent = held.reduce((a, t) => a + TR * (1 - FEE) / t.e * last * (1 - FEE) - TR, 0);
  return { total: realized + latent, realized, latent, sells, worst, full: full / (k1 - k0) };
}
const V = { 'base : tous à +2 %': { tg: [0.02, 0.02, 0.02] } };
for (const s of [0, 1, 2]) for (const g of [0.03, 0.04, 0.05, 0.07, 0.10]) { const tg = [0.02, 0.02, 0.02]; tg[s] = g; V[`P${s + 1} à +${Math.round(g * 100)} %`] = { tg }; }
for (const s of [0, 1, 2]) for (const t of [0.01, 0.02, 0.03]) { const trail = [null, null, null]; trail[s] = t; V[`P${s + 1} suiveur −${t * 100} %`] = { tg: [0.02, 0.02, 0.02], trail }; }
for (const g of [0.03, 0.04]) V[`tous à +${Math.round(g * 100)} %`] = { tg: [g, g, g] };
for (const [n, s, g] of [3,4,5,6,7,10].map(p => [`P1 à +${p} %, hors cycle`, 0, p/100]).concat([3,5,10].map(p => [`P3 à +${p} %, hors cycle`, 2, p/100]))) { const tg = [0.02, 0.02, 0.02]; tg[s] = g; V[n] = { tg, free: true }; }
const WIN = 24 * 182, STEPW = 24 * 3;
const res = {};
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json'));
  const kA = h.findIndex(c => c.time >= Date.UTC(2023, 5, 1) / 1000);
  for (let k0 = kA; k0 + WIN <= h.length; k0 += STEPW) {
    for (const [n, v] of Object.entries(V)) (res[n] = res[n] || []).push(sim(h, k0, k0 + WIN, v));
  }
  // une seule simulation sur toute la période (juin 2023 → déc. 2026)
  for (const [n, v] of Object.entries(V)) ((res['_full_' + n] = res['_full_' + n] || [])).push(sim(h, kA, h.length, v));
}
const f0 = x => Math.round(x).toLocaleString('fr-FR');
const base = res['base : tous à +2 %'], n = base.length;
console.log(`${n} essais (fenêtres de 6 mois, départ tous les 3 jours, BTC + ETH) · résultat = réalisé + latent en fin de fenêtre, 5 500 € par actif`);
const med = a => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
console.log('version'.padEnd(26), 'moyenne'.padStart(8), 'médiane'.padStart(8), '| vs base : gagne', 'écart moyen', 'écart médian', '| ventes', '| pire latent moyen', '| 3 paliers en main', '| toute la période BTC+ETH');
for (const name of Object.keys(V)) {
  const r = res[name], d = r.map((x, i) => x.total - base[i].total);
  const wins = d.filter(x => x > 0.5).length, ties = d.filter(x => Math.abs(x) <= 0.5).length;
  const full = res['_full_' + name].reduce((a, x) => a + x.total, 0);
  console.log(name.padEnd(26), f0(mean(r.map(x => x.total))).padStart(8), f0(med(r.map(x => x.total))).padStart(8), '|', `${(100 * wins / n).toFixed(0)} % (égal ${(100 * ties / n).toFixed(0)} %)`.padEnd(16), (mean(d) >= 0 ? '+' : '') + f0(mean(d)).padStart(5), (med(d) >= 0 ? '+' : '') + f0(med(d)).padStart(5), '|', mean(r.map(x => x.sells)).toFixed(0).padStart(4), '|', f0(mean(r.map(x => x.worst))).padStart(7), '|', (100 * mean(r.map(x => x.full))).toFixed(0).padStart(3) + ' %', '|', f0(full).padStart(7));
}
// découpe par période : fenêtres commençant avant / après le 1er janv. 2025 (index : BTC puis ETH dans l'ordre)
console.log('\npar période (part des essais où la version bat la base · écart moyen)');
const starts = [];
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const h = JSON.parse(fs.readFileSync(D + 'data9/' + sym + '1h.json'));
  const kA = h.findIndex(c => c.time >= Date.UTC(2023, 5, 1) / 1000);
  for (let k0 = kA; k0 + WIN <= h.length; k0 += STEPW) starts.push({ sym, t: h[k0].time });
}
const cut = Date.UTC(2025, 0, 1) / 1000;
for (const name of Object.keys(V).filter(x => /hors cycle|P1 à \+(5|7) %$|P3 à \+10 %$/.test(x))) {
  const d = res[name].map((x, i) => x.total - base[i].total);
  const parts = [['2023-24', i => starts[i].t < cut], ['2025-26', i => starts[i].t >= cut], ['BTC', i => starts[i].sym === 'BTCUSDT'], ['ETH', i => starts[i].sym === 'ETHUSDT']].map(([lab, f]) => {
    const s = d.filter((_, i) => f(i));
    return `${lab} ${(100 * s.filter(x => x > 0.5).length / s.length).toFixed(0)} % ${mean(s) >= 0 ? '+' : ''}${f0(mean(s))}`;
  });
  console.log(name.padEnd(26), parts.join(' · '));
}
