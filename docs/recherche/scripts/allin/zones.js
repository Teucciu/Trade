// Zones de l'app (75 %, 80 % et celle d'ALL IN, Rebound.SURE) à chaque heure depuis juillet 2020, avec les modèles appris seulement sur le passé → z-BTC.bin, z-ETH.bin
// node zones.js BTC & node zones.js ETH   (DATA = dossier contenant data9/ ; OUT = dossier des résultats)
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../../../../'), R = require(root + 'rebound.js'), D = 86400;
R.MODELS.splice(0, R.MODELS.length, ...require('../rebond/modeles-v29.js').m);
const days = a => { const m = new Map(); for (const k of a) { const t = Math.floor(k.time / D) * D, y = m.get(t); if (!y) m.set(t, Object.assign({}, k, { time: t })); else { y.high = Math.max(y.high, k.high); y.low = Math.min(y.low, k.low); y.close = k.close; y.volume += k.volume; } } return [...m.values()]; };
const load = s => JSON.parse(fs.readFileSync((process.env.DATA || './') + 'data9/' + s + 'USDT1h.json')).filter(k => k.time >= 1514764800), B = load('BTC');
for (const s of process.argv.slice(2)) {
  const h = s === 'BTC' ? B : load(s), d = days(h), knife = R.falling(h, d), o = [];
  R.each(h, d, s === 'BTC' ? null : { h1: B, daily: days(B) }, (i, f) => {
    if (!f || f.time < 1593561600) return;
    const k = h[i]; o.push(k.time, k.open, k.high, k.low, k.close, ...[75, 80, R.need({ allIn: true }, s)].map(t => { const z = R.zone(f, t); return z ? z.price : NaN; }), knife(i) ? 1 : 0);
  }, h.findIndex(k => k.time >= 1593561600));
  fs.writeFileSync((process.env.OUT || './') + `z-${s}.bin`, Buffer.from(new Float64Array(o).buffer));
  console.log(s, o.length / 9, 'heures');
}
