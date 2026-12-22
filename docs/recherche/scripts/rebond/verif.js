const R=require('/home/user/Trade/rebound.js'),L=require('/home/user/Trade/ladder.js'),fs=require('fs');
const D=86400,toDays=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/D)*D,y=m.get(t);if(!y)m.set(t,{time:t,open:k.open,high:k.high,low:k.low,close:k.close});else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close}}return[...m.values()]};
const c=L.normalize({totalEur:5500,parts:3,stepPct:2,gainPct:2,feePct:.1});
for(const s of['BTC','ETH']){const h=JSON.parse(fs.readFileSync(`${process.env.DATA || 'data/'}data9/${s}USDT1h.json`)),d=toDays(h);console.time(s);const lv=R.levels(h,d);console.timeEnd(s);
 for(const T of['2020-07-01','2024-07-01']){const k=h.findIndex(x=>x.time>=Date.parse(T)/1000),r=R.backtest(h,lv,c,{startIndex:k});console.log(s,T,r.stats,'ouvert',r.held.length);
  const W=24*182;let g=[];for(let a=k;a+W<=h.length;a+=168)g.push(R.backtest(h,lv,c,{startIndex:a,endIndex:a+W}).stats.profitEur);console.log(' 6 mois : moy',g.reduce((a,b)=>a+b,0)/g.length|0,'<0',100*g.filter(x=>x<0).length/g.length|0,'%')}
 if(s==='BTC'){let q=h.length-500;R.each(h,d,(i,f)=>{if(i===q)console.log('contrôle',f,[0,.5,1,1.5,2,3,4,5,6,7,8,10,12,15].map(x=>+(R.chance(f,f.open*(1-x/100),R.MODELS[13].w)/100).toFixed(4)))});const n=R.now(h.slice(-900),d.slice(0,-1),h.at(-1).close);console.log(n.zone,n.now,n.f)}}
