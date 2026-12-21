// Le filtre structure réduit-il le risque aussi sur 2017-2022 ? Mesure au moment où le P1 classique est touché.
const L = require('../structures/lib.js'), { onHourly } = require('./structure');
for (const s of ['BTC', 'ETH']) {
  const c = L.load(s), S4 = onHourly(c, 4), S24 = onHourly(c, 24);
  const T = L.TGT;
  const res = {};
  let last = -99;
  for (let i = 25; i < c.length - 721; i++) {
    let m = 0; for (let j = i - 24; j < i; j++) m = Math.max(m, c[j].high);
    const px = Math.min(c[i].open, m * 0.98);
    if (c[i].low > m * 0.98 || i - last < 24) continue; last = i;
    // issue d'un cycle de paliers (P1 px, P2 −2 %, P3 −4 %) : revente P1 +2 % ? baisse max avant ; P3 acheté ? bloqué > 30 j ?
    let lo = px, t = -1; for (let j = i + 1; j < i + 721; j++) { if (c[j].high >= px * T) { t = j - i; break; } lo = Math.min(lo, c[j].low); }
    const per = c[i].time < L.SPLIT ? 'IS' : 'OOS';
    for (const [k, d] of [['tous', 1], ['4h haussière', S4.dir[i - 1] === 1], ['4h baissière', S4.dir[i - 1] === -1], ['1D haussière', S24.dir[i - 1] === 1], ['1D baissière', S24.dir[i - 1] === -1]]) {
      if (!d) continue; const r = res[per + ' ' + k] || (res[per + ' ' + k] = { n: 0, h7: 0, p3: 0, b30: 0, mae: 0 });
      r.n++; r.h7 += t > 0 && t <= 168; r.p3 += lo <= px * 0.9604; r.b30 += t < 0; r.mae += lo / px - 1;
    }
  }
  for (const [k, r] of Object.entries(res)) console.log(s, k.padEnd(18), 'n', String(r.n).padStart(5), '| revendu 7 j', (100 * r.h7 / r.n).toFixed(0) + ' %', '| P3 acheté', (100 * r.p3 / r.n).toFixed(0) + ' %', '| bloqué > 30 j', (100 * r.b30 / r.n).toFixed(1) + ' %', '| baisse moy. avant revente', (100 * r.mae / r.n).toFixed(1) + ' %');
}
