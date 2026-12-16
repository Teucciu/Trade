// Événements « le 1er palier achète » (prix touche plus haut 24 h × (1 − step)) sur 4 ans 1h, BTC et ETH.
// Résultat : revendu à +gain % net en ≤ H jours ? + caractéristiques connues au moment de l'achat.
const fs = require('fs');
const D = '/tmp/claude-0/s/593371116599/scratchpad/data9/';
const FEE = 0.001;
const STEP = +(process.argv[2] || 2), GAIN = +(process.argv[3] || 2);
const out = [];
for (const sym of ['BTCUSDT', 'ETHUSDT']) {
  const c = JSON.parse(fs.readFileSync(D + sym + '1h.json'));
  let last = -1e9;
  for (let j = 201 * 24; j < c.length; j++) {
    if (j - last < 24) continue;                     // un événement par jour au plus
    let h24 = 0; for (let i = j - 24; i < j; i++) h24 = Math.max(h24, c[i].high);
    const lvl = h24 * (1 - STEP / 100);
    if (c[j].low > lvl) continue;
    const fill = Math.min(c[j].open, lvl);
    if (c[j - 1].close <= lvl) continue;              // déjà en dessous avant : pas un « franchissement »
    last = j;
    const target = fill * (1 + GAIN / 100) / (1 - FEE) ** 2;
    let k = j + 1, minLow = c[j].low; // bougie d'achat : pas de vente la même heure (prudent)
    for (; k < c.length && c[k].high < target; k++) minLow = Math.min(minLow, c[k].low);
    const sold = k < c.length;
    const p = c[j - 1].close;
    const ago = d => c[j - 1 - d * 24].close;
    let h30 = 0; for (let i = j - 30 * 24; i < j; i++) h30 = Math.max(h30, c[i].high);
    let l30 = Infinity; for (let i = j - 30 * 24; i < j; i++) l30 = Math.min(l30, c[i].low);
    let rng = 0; for (let i = j - 24; i < j; i++) rng += (c[i].high - c[i].low) / c[i].close; rng /= 24;
    let rng30 = 0; for (let i = j - 30 * 24; i < j; i++) rng30 += (c[i].high - c[i].low) / c[i].close; rng30 /= 30 * 24;
    let v24 = 0, v30 = 0; for (let i = j - 24; i < j; i++) v24 += c[i].volume; for (let i = j - 30 * 24; i < j; i++) v30 += c[i].volume; v30 /= 30;
    out.push({
      sym, gain: GAIN, step: STEP, time: c[j].time, year: new Date(c[j].time * 1000).getUTCFullYear(),
      hours: sold ? k - j : null, censoredHours: c.length - 1 - j, mae: (minLow / fill - 1) * 100,
      f: {
        tr7: (p / ago(7) - 1) * 100, tr14: (p / ago(14) - 1) * 100, tr50: (p / ago(50) - 1) * 100, tr200: (p / ago(200) - 1) * 100,
        dd30: (p / h30 - 1) * 100, up30: (p / l30 - 1) * 100,
        drop4: (p / c[j - 5].close - 1) * 100, drop24: (p / c[j - 25].close - 1) * 100,
        vol24: rng * 100, volr: rng / rng30, vlm: v24 / v30,
      },
    });
  }
}
fs.writeFileSync(`ev-${STEP}-${GAIN}.json`, JSON.stringify(out));
console.log('événements', out.length);
