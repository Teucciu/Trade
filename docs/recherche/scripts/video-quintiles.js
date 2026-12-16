const E = require('./cycles-vp.json').filter(e => e.v && e.avail >= 720);
const fs = require('fs'), D = '/tmp/claude-0/s/593371116599/scratchpad/';
const data = {}; for (const s of ['BTCUSDT', 'ETHUSDT']) data[s] = JSON.parse(fs.readFileSync(D + 'data10/' + s + '15m.json'));
const find = (cs, t) => { let lo = 0, hi = cs.length - 1, r = cs.length; while (lo <= hi) { const m = (lo + hi) >> 1; if (cs[m].time >= t) { r = m; hi = m - 1; } else lo = m + 1; } return r; };
// temps pour que P1 touche +2 % net (sans lisser) et si P2 a été touché avant
for (const e of E) { const cs = data[e.sym], k = find(cs, e.t) + 4, tg = e.p1 * 1.02 / 0.998001; e.hit = null; e.p2first = false; for (let i = k; i < Math.min(cs.length, k + 96 * 30); i++) { if (cs[i].low <= e.p1 * 0.98) e.p2first = true; if (cs[i].high >= tg) { e.hit = (i - k + 4) / 4; break; } } }
const c7 = e => e.closeH != null && e.closeH <= 168, c30 = e => e.closeH != null && e.closeH <= 720;
const pc = (g, f) => g.length ? String(Math.round(100 * g.filter(f).length / g.length)).padStart(3) + '%' : '   -';
const med = g => { const a = g.map(e => e.hit == null ? 1e9 : e.hit).sort((x, y) => x - y); return a.length ? (a[a.length >> 1] > 1e8 ? '>30j' : (a[a.length >> 1]).toFixed(0) + 'h') : '-'; };
const tr = E.filter(e => e.year <= 2024), te = E.filter(e => e.year >= 2025);
console.log(`cycles ${E.length} (train ${tr.length}, test ${te.length}) · cellule = fini≤7j train/test (crash train/test) · médiane du temps pour que P1 touche +2 % net`);
for (const k of Object.keys(E[0].v)) {
  const v = E.map(e => e.v[k]).sort((a, b) => a - b);
  const q = [0.2, 0.4, 0.6, 0.8].map(p => v[Math.floor(p * v.length)]);
  const b = x => q.filter(t => x > t).length;
  if (new Set(q).size < 3) { // variable 0/1
    const cells = [0, 1].map(i => { const a = tr.filter(e => e.v[k] === i), z = te.filter(e => e.v[k] === i); return `=${i}: ${pc(a, c7)}/${pc(z, c7)} (${pc(a, e => !c30(e))}/${pc(z, e => !c30(e))}) P1 ${med(a.concat(z))} n=${a.length + z.length}`; });
    console.log(k.padEnd(13), cells.join(' | ')); continue;
  }
  const cells = [0, 1, 2, 3, 4].map(i => { const a = tr.filter(e => b(e.v[k]) === i), z = te.filter(e => b(e.v[k]) === i); return `${pc(a, c7)}/${pc(z, c7)} (${pc(a, e => !c30(e))}/${pc(z, e => !c30(e))}) ${med(a.concat(z)).padStart(4)}`; });
  console.log(k.padEnd(13), cells.join(' | '), ' seuils', q.map(x => x.toFixed(2)).join(' '));
}
fs.writeFileSync('cycles-vp2.json', JSON.stringify(E));
