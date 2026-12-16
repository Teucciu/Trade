// Quintiles de chaque caractéristique : taux « revendu en ≤ H jours », entraînement (2023-24) / test (2025-26)
const E = require('./' + (process.argv[2] || 'ev-2-2.json'));
const H = 24 * +(process.argv[3] || 7);
const lab = e => (e.hours != null && e.hours <= H ? 1 : e.censoredHours >= H ? 0 : null);
const rows = E.filter(e => lab(e) != null);
const tr = rows.filter(e => e.year <= 2024), te = rows.filter(e => e.year >= 2025);
const rate = g => g.length ? (100 * g.reduce((a, e) => a + lab(e), 0) / g.length).toFixed(0).padStart(3) : '  -';
console.log(`base : entraînement ${rate(tr)} % (n=${tr.length}) · test ${rate(te)} % (n=${te.length})`);
for (const k of Object.keys(rows[0].f)) {
  const v = tr.map(e => e.f[k]).sort((a, b) => a - b);
  const q = [0.2, 0.4, 0.6, 0.8].map(p => v[Math.floor(p * v.length)]);
  const b = x => q.filter(t => x > t).length;
  const cells = [0, 1, 2, 3, 4].map(i => `${rate(tr.filter(e => b(e.f[k]) === i))}/${rate(te.filter(e => b(e.f[k]) === i))}`);
  console.log(k.padEnd(7), cells.join('  '), '  seuils', q.map(x => x.toFixed(2)).join(' '));
}
