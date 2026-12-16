// Le hasard « géométrique » (b / (a + b)) prédit-il le taux réel de +a % avant −b % ?
const E = require('./events.json').filter(e => e.done);
const TH = [0.5, 1, 1.5, 2, 3, 5];
const inf = v => v == null ? Infinity : v;
for (const ctl of [false, true]) {
  console.log(ctl ? '\nNiveaux au hasard' : 'Supports');
  for (const [ia, ib] of [[1,1],[2,2],[3,3],[1,2],[1,3],[2,3],[3,4],[2,4],[3,5],[4,4],[5,5],[4,2],[3,1]]) {
    let n = 0, w = 0;
    for (const e of E) { if (!!e.ctl !== ctl) continue; const u = inf(e.up[ia]), d = inf(e.dn[ib]); if (u === Infinity && d === Infinity) continue; n++; if (u < d) w++; }
    const a = TH[ia], b = TH[ib];
    console.log(`  +${a} / −${b} : réel ${(100*w/n).toFixed(1)} % · hasard b/(a+b) ${(100*b/(a+b)).toFixed(1)} % · n=${n}`);
  }
}
