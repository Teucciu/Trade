const fs = require('fs');
async function get(sym, iv, out) {
  const step = iv === '1h' ? 3600e3 : 86400e3; let start = Date.UTC(2017, 7, 17), rows = [];
  for (;;) {
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&startTime=${start}&limit=1000`;
    let j; for (let k = 0; k < 5; k++) { try { const r = await fetch(u); j = await r.json(); if (Array.isArray(j)) break; } catch (e) {} await new Promise(r => setTimeout(r, 1500 * (k + 1))); }
    if (!Array.isArray(j) || !j.length) break;
    for (const c of j) rows.push({ time: c[0] / 1000, open: +c[1], high: +c[2], low: +c[3], close: +c[4], volume: +c[5], tb: +c[9], nt: c[8] });
    start = j[j.length - 1][0] + step;
    if (j.length < 1000) break;
  }
  rows.pop(); // bougie en cours
  fs.writeFileSync(out, JSON.stringify(rows)); console.log(sym, iv, rows.length, new Date(rows[0].time * 1000).toISOString());
}
(async () => {
  await Promise.all(['BTCUSDT', 'ETHUSDT'].map(s => get(s, '1h', `data/data9/${s}1h.json`)));
  for (const s of ['BNB','XRP','ADA','SOL','DOGE','LTC','LINK','TRX','AVAX','DOT','BCH','XLM','ETC','ATOM','UNI','NEO']) await get(s + 'USDT', '1d', `data/${s}1d.json`);
})();
