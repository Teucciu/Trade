const L = require('../structures/lib.js'), { onHourly } = require('./structure');
const TGT = L.TGT;
const A = {}; for (const s of ['BTC', 'ETH']) { const c = L.load(s); A[s] = { c, o: L.outcomes(c), S: { 1: onHourly(c, 1), 4: onHourly(c, 4), 24: onHourly(c, 24) } }; }
const per = { IS: t => t < L.SPLIT, OOS: t => t >= L.SPLIT };
// achat limite au prix `px` pendant la bougie i : revente +2 % net en 7 j ? baisse max avant ?
function limitOut(c, i, px) {
  const T = px * TGT; let lo = px;
  for (let j = i + 1; j < Math.min(c.length, i + 721); j++) { if (c[j].high >= T) return { hit7: j - i <= 168 ? 1 : 0, mae: lo / px - 1, t: j - i }; lo = Math.min(lo, c[j].low); }
  return { hit7: 0, mae: lo / px - 1, t: -1 };
}
const base = {}; for (const s of ['BTC', 'ETH']) for (const p of ['IS', 'OOS']) { const idx = []; A[s].c.forEach((k, i) => { if (per[p](k.time)) idx.push(i); }); base[s + p] = L.stats(idx, A[s].o).rate; }
const fmt = (r, n, b) => n ? `${((r - b) * 100 >= 0 ? '+' : '') + ((r - b) * 100).toFixed(1).padStart(5)} pts (${(r * 100).toFixed(0)} %) z${L.z(r, n, b).toFixed(1).padStart(5)} n${String(n).padStart(5)}` : '—';
function row(name, getIdx, custom) {
  let line = name.padEnd(58), sg = [], zs = [];
  for (const s of ['BTC', 'ETH']) for (const p of ['IS', 'OOS']) {
    const { c, o } = A[s];
    let idx = getIdx(s).filter(i => per[p](c[i].time) && o.valid[i]);
    let r, n = idx.length;
    if (custom) { const v = idx.map(i => custom(s, i)).filter(Boolean); n = v.length; r = v.reduce((a, x) => a + x.hit7, 0) / (n || 1); }
    else r = idx.reduce((a, i) => a + o.hit7[i], 0) / (n || 1);
    const b = base[s + p]; line += ` | ${s} ${p} ${fmt(r, n, b)}`; sg.push(Math.sign(r - b)); if (p === 'OOS') zs.push(L.z(r, n, b));
  }
  const same = sg.every(x => x === sg[0] && x !== 0), rob = same && zs.every(z => Math.abs(z) > 2);
  console.log((rob ? '★ ' : same ? '= ' : '  ') + line);
}
console.log('Base revente +2 % en 7 j :', Object.entries(base).map(([k, v]) => k + ' ' + (v * 100).toFixed(1) + ' %').join(' · '), '\n');
console.log('A) Événements de structure (achat à la clôture de la bougie qui casse)');
for (const tf of [1, 4, 24]) for (const e of ['chochUp', 'bosUp', 'chochDown', 'bosDown'])
  row(`${tf === 24 ? '1D' : tf + 'h'} ${({ chochUp: 'retournement haussier', bosUp: 'cassure haussière (continuation)', chochDown: 'retournement baissier', bosDown: 'cassure baissière (continuation)' })[e]}`, s => L.declust(A[s].S[tf].ev.map((x, i) => (x === e ? i : -1)).filter(i => i >= 0), 6));
console.log('\nB) État de la structure (une mesure par jour, 0h UTC)');
for (const tf of [1, 4, 24]) for (const d of [1, -1]) row(`${tf === 24 ? '1D' : tf + 'h'} structure ${d === 1 ? 'haussière' : 'baissière'}`, s => A[s].c.map((k, i) => (new Date(k.time * 1000).getUTCHours() === 0 && A[s].S[tf].dir[i] === d ? i : -1)).filter(i => i >= 0));
console.log('\nC) Achat limite sur la ligne « Structure Low » (support) / « Structure High » cassée');
for (const tf of [1, 4, 24]) {
  const lab = tf === 24 ? '1D' : tf + 'h';
  // 1re touche de la Structure Low pendant une structure haussière (niveau connu à la bougie précédente)
  const touch = (s, d) => { const { c, S } = A[s], out = []; let last = NaN; for (let i = 1; i < c.length; i++) { const lv = S[tf].lo[i - 1]; if (S[tf].dir[i - 1] === d && c[i].low <= lv && c[i - 1].low > lv && lv !== last) { out.push(i); last = lv; } } return out; };
  row(`${lab} touche Structure Low en structure haussière`, s => touch(s, 1), (s, i) => limitOut(A[s].c, i, A[s].S[tf].lo[i - 1]));
  row(`${lab} touche Structure Low en structure baissière`, s => touch(s, -1), (s, i) => limitOut(A[s].c, i, A[s].S[tf].lo[i - 1]));
  // retest de l'ancienne Structure High après un retournement haussier
  const retest = s => { const { c, S } = A[s], out = []; let lv = NaN, armed = false; for (let i = 1; i < c.length; i++) { if (S[tf].ev[i] === 'chochUp') { lv = S[tf].hi[i - 1]; armed = true; continue; } if (S[tf].dir[i] !== 1) armed = false; if (armed && c[i].low <= lv) { out.push(i); armed = false; } } return out; };
  row(`${lab} retest de l'ancien Structure High après retournement haussier`, retest, (s, i) => { let lv = NaN; for (let j = i; j > 0; j--) if (A[s].S[tf].ev[j] === 'chochUp') { lv = A[s].S[tf].hi[j - 1]; break; } return limitOut(A[s].c, i, lv); });
}
// comparaison : touche de « plus haut 24 h −2 % » (P1 classique des paliers)
row('repère : touche du P1 classique (plus haut 24 h −2 %)', s => { const { c } = A[s], out = []; let last = -99; for (let i = 25; i < c.length; i++) { let m = 0; for (let j = i - 24; j < i; j++) m = Math.max(m, c[j].high); if (c[i].low <= m * 0.98 && i - last > 24) { out.push(i); last = i; } } return out; }, (s, i) => { const { c } = A[s]; let m = 0; for (let j = i - 24; j < i; j++) m = Math.max(m, c[j].high); return limitOut(c, i, Math.min(c[i].open, m * 0.98)); });
