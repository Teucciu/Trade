const fs = require('fs');
async function get(sym) {
  let start = Date.UTC(2017, 7, 17), out = [];
  for (;;) {
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=1h&startTime=${start}&limit=1000`;
    let j; for (let k = 0; k < 4; k++) { try { const r = await fetch(u); j = await r.json(); break; } catch (e) { await new Promise(r => setTimeout(r, 1000 * (k + 1))); } }
    if (!Array.isArray(j) || !j.length) break;
    for (const c of j) out.push({ time: c[0] / 1000, open: +c[1], high: +c[2], low: +c[3], close: +c[4], volume: +c[5] });
    start = j[j.length - 1][0] + 3600e3;
    if (j.length < 1000) break;
  }
  fs.writeFileSync(`data/${sym}1h.json`, JSON.stringify(out));
  console.log(sym, out.length, new Date(out[0].time * 1000).toISOString(), new Date(out[out.length - 1].time * 1000).toISOString());
}
(async () => { await get('BTCUSDT'); await get('ETHUSDT'); })();
