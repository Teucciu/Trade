// Récit détaillé d'un cycle (3 paliers) à partir d'un moment noté 80-100 %
const fs = require('fs'), D = '/tmp/claude-0/s/593371116599/scratchpad/';
const R = require('./verdict.json');
const FEE = 0.001, TR = 5500 / 3, tgt = e => e * 1.02 / (1 - FEE) ** 2;
const H = { BTCUSDT: JSON.parse(fs.readFileSync(D + 'data9/BTCUSDT1h.json')), ETHUSDT: JSON.parse(fs.readFileSync(D + 'data9/ETHUSDT1h.json')) };
const dt = t => new Date(t * 1000).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const px = x => x.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
function story(e) {
  const h = H[e.sym], k = h.findIndex(c => c.time === e.t);
  console.log(`\n### ${e.sym.slice(0, 3)} ${dt(e.t)} — score annoncé ${e.score.toFixed(0)} % · P1 acheté à ${px(e.p1)} (vol24 ${e.f.vol24.toFixed(2)} %, 200 j ${e.f.tr200.toFixed(0)} %, vol 30 j ${e.f.vold.toFixed(1)} %, BTC 50 j ${e.f.btc50.toFixed(0)} %)`);
  let held = [{ e: e.p1, j: k, n: 1 }], n = 1, real = 0, low = Infinity;
  for (let j = k; j < h.length && j - k <= 24 * 120; j++) {
    const c = h[j];
    held = held.filter(t => { if (t.j < j && c.high >= tgt(t.e)) { const p = TR * (1 - FEE) / t.e * tgt(t.e) * (1 - FEE) - TR; real += p; console.log(`  ${dt(c.time)} vente palier acheté à ${px(t.e)} → ${px(tgt(t.e))} (+${p.toFixed(0)} €)`); return false; } return true; });
    if (!held.length) { console.log(`  → cycle fini en ${((j - k) / 24).toFixed(1)} j : +${real.toFixed(0)} € · point le plus bas ${((low / e.p1 - 1) * 100).toFixed(1)} %`); return; }
    while (held.length < 3) { const l = Math.min(...held.map(t => t.e)) * 0.98; if (c.low > l) break; const p = Math.min(c.open, l); held.push({ e: p, j }); console.log(`  ${dt(c.time)} achat palier à ${px(p)} (${((p / e.p1 - 1) * 100).toFixed(1)} % sous P1) · ${held.length} paliers en main`); }
    low = Math.min(low, c.low);
    if (j - k === 720) console.log(`  … 30 j plus tard : ${held.length} paliers bloqués, prix ${px(c.close)} (${((c.close / e.p1 - 1) * 100).toFixed(1)} % vs P1), latent ${Math.round(held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0))} €, réalisé +${real.toFixed(0)} €`);
  }
  const c = h[Math.min(h.length - 1, k + 24 * 120)];
  console.log(`  → toujours ouvert après ${Math.min(120, (h.length - 1 - k) / 24).toFixed(0)} j : ${held.length} paliers, latent ${Math.round(held.reduce((a, t) => a + TR * (1 - FEE) / t.e * c.close * (1 - FEE) - TR, 0))} €, point bas ${((low / e.p1 - 1) * 100).toFixed(1)} %`);
}
const hi = R.filter(e => e.score >= 80 && e.avail >= 720);
const pick = (f, i = 0) => hi.filter(f)[i];
const which = process.argv[2] || 'all';
if (which === 'all') {
  console.log('Nombre de cas 80-100 % avec 30 j de recul :', hi.length);
  story(pick(e => e.maxHeld === 1 && e.year === 2026, 3));
  story(pick(e => e.maxHeld === 2 && e.year === 2026, 2));
  story(pick(e => e.maxHeld === 3 && e.closeH != null && e.closeH <= 168 && e.year === 2026, 1));
  story(pick(e => e.maxHeld === 3 && e.closeH != null && e.closeH > 720 && e.year >= 2025, 0));
  story(pick(e => e.maxHeld === 3 && (e.closeH == null) && e.year >= 2025, 0));
} else { for (const e of hi.filter(e => e.closeH == null || e.closeH > 720)) console.log(e.sym, dt(e.t), e.score.toFixed(0), e.closeH == null ? 'jamais' : (e.closeH / 24).toFixed(0) + ' j', e.mae.toFixed(1)); }
