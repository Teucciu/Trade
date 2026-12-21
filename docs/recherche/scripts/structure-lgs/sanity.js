const L = require('../structures/lib.js'), { onHourly } = require('./structure');
for (const s of ['BTC', 'ETH']) {
  const c = L.load(s);
  for (const h of [1, 4, 24]) {
    const S = onHourly(c, h), cnt = {}; let inv = 0, up = 0, n = 0, dH = 0, dL = 0;
    for (let i = 1000; i < c.length; i++) { if (S.ev[i]) cnt[S.ev[i]] = (cnt[S.ev[i]] || 0) + 1; if (S.hi[i] < S.lo[i]) inv++; if (S.dir[i] === 1) up++; n++; dH += S.hi[i] / c[i].close - 1; dL += S.lo[i] / c[i].close - 1; }
    console.log(s, h + 'h', JSON.stringify(cnt), 'haussier', (100 * up / n).toFixed(0) + ' %', 'high', (100 * dH / n).toFixed(2) + ' %', 'low', (100 * dL / n).toFixed(2) + ' %', 'inversés', inv);
  }
}
// derniers états BTC 4h
const c = L.load('BTC'), S = onHourly(c, 4);
for (let i = c.length - 48; i < c.length; i += 6) console.log(new Date(c[i].time * 1000).toISOString().slice(0, 16), c[i].close, S.dir[i], S.hi[i], S.lo[i], S.ev[i]);
