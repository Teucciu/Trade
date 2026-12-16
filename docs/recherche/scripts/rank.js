const fs = require('fs');
const all = [].concat(...process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f))));
const f0 = x => Math.round(x), f1 = x => x.toFixed(1);
const row = r => { const b = r.per.BTCUSDT, e = r.per.ETHUSDT, st = r.st;
  return `${st.interval} +${st.minProfitPct}% ${st.tolerance[0]}${st.minTouches} ${st.confirm[0]} dt${st.avoidDowntrend ? 1 : 0} tr${String(st.trendDays).padStart(2)} | BTC ${String(b.trades).padStart(3)} tr (${f1(b.perMonth)}/m) ${String(f0(b.profit)).padStart(6)} € bloqué max ${f0(b.maxStuckDays)} j fin ${f0(b.openDays)} j ${f0(b.openPct)}% | ETH ${String(e.trades).padStart(3)} tr (${f1(e.perMonth)}/m) ${String(f0(e.profit)).padStart(6)} € max ${f0(e.maxStuckDays)} j fin ${f0(e.openDays)} j ${f0(e.openPct)}% | total ${f0(b.profit + e.profit)} €`; };
const score = r => Math.min(r.per.BTCUSDT.profit, r.per.ETHUSDT.profit);
console.log('Buy & hold : BTC', f0(all[0].per.BTCUSDT.bh), '€ · ETH', f0(all[0].per.ETHUSDT.bh), '€');
console.log('\n== 15 meilleurs (le pire des deux actifs, gains + latent fin) ==');
all.slice().sort((a, b) => score(b) - score(a)).slice(0, 15).forEach(r => console.log(row(r)));
console.log('\n== sans tendance de fond (trendDays 0), 8 meilleurs ==');
all.filter(r => r.st.trendDays === 0).sort((a, b) => score(b) - score(a)).slice(0, 8).forEach(r => console.log(row(r)));
console.log('\n== le plus de trades avec profit > 0 sur les deux ==');
all.filter(r => r.per.BTCUSDT.profit > 0 && r.per.ETHUSDT.profit > 0).sort((a, b) => (b.per.BTCUSDT.trades + b.per.ETHUSDT.trades) - (a.per.BTCUSDT.trades + a.per.ETHUSDT.trades)).slice(0, 10).forEach(r => console.log(row(r)));
console.log('\n== moyenne par tendance de fond ==');
for (const td of [0, 14, 28, 50]) { const g = all.filter(r => r.st.trendDays === td); const m = k => g.reduce((a, r) => a + r.per[k].profit, 0) / g.length; const st = k => g.reduce((a, r) => a + r.per[k].maxStuckDays, 0) / g.length; const tr = g.reduce((a, r) => a + r.per.BTCUSDT.perMonth + r.per.ETHUSDT.perMonth, 0) / g.length;
  console.log(`tr${td}: BTC ${f0(m('BTCUSDT'))} € (bloqué max moy ${f0(st('BTCUSDT'))} j) · ETH ${f0(m('ETHUSDT'))} € (${f0(st('ETHUSDT'))} j) · trades/mois BTC+ETH ${f1(tr)} · positifs sur les 2 : ${g.filter(r => r.per.BTCUSDT.profit > 0 && r.per.ETHUSDT.profit > 0).length}/${g.length}`); }
