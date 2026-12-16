// Binance spot 15m (avec volume acheteur « taker ») — déc. 2022 → aujourd'hui
const fs = require('fs');
(async () => {
  for (const s of ['BTCUSDT', 'ETHUSDT']) {
    const out = []; let t = Date.UTC(2022, 11, 1);
    while (t < Date.now()) {
      let r; for (let a = 0; a < 5; a++) { try { r = await (await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${s}&interval=15m&limit=1000&startTime=${t}`)).json(); break; } catch (e) { await new Promise(z => setTimeout(z, 2000)); } }
      if (!r || !r.length) break;
      for (const k of r) out.push({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5], buy: +k[9] });
      t = r[r.length - 1][0] + 900000;
    }
    fs.writeFileSync(`data10/${s}15m.json`, JSON.stringify(out));
    console.log(s, out.length, new Date(out[0].time * 1000).toISOString(), new Date(out.at(-1).time * 1000).toISOString());
  }
})();
