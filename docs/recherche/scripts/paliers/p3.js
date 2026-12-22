const fs=require('fs'),root='/home/user/Trade/';const R=require('./old/rebound.js'),L=require('./old/ladder.js'),D=86400;
R.MODELS.splice(0,R.MODELS.length,...require(root+'docs/recherche/scripts/rebond/modeles-v24.js').m);
const toDays=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/D)*D,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const c=L.normalize({totalEur:5500}),load=s=>JSON.parse(fs.readFileSync('../r13/data/data9/'+s+'1h.json')),H={BTCUSDT:load('BTCUSDT'),ETHUSDT:load('ETHUSDT')},btc={h1:H.BTCUSDT,daily:toDays(H.BTCUSDT)};
const lv=(s,m)=>R.levels(H[s],toDays(H[s]),s==='BTCUSDT'?null:btc,m),first={};for(const s in H)first[s]=lv(s,80);
for(const w of process.argv.slice(2)){const ms=Object.keys(H).map(s=>({sym:s,h1:H[s],lv:first[s],lw:w==='v27'?null:lv(s,+w)}));
 const run=(a,b)=>R.account(ms.map(m=>({...m,h1:b?m.h1.filter(x=>x.time<b):m.h1})),c,a).stats,ts=x=>Date.parse(x)/1000,e=H.BTCUSDT[H.BTCUSDT.length-1].time;
 const f=x=>Math.round(x.profitEur)+' ('+Math.round(x.fullPct)+'%)';const W=[];for(let a=ts('2020-07-01');a+182*D<=e;a+=21*D)W.push([a,Math.round(run(a,a+182*D).profitEur)]);
 const S=z=>{const q=z.map(x=>x[1]).sort((x,y)=>x-y);return `moy ${Math.round(q.reduce((x,y)=>x+y,0)/q.length)} perd ${Math.round(100*q.filter(x=>x<0).length/q.length)}% p5 ${q[Math.floor(q.length*.05)]}`};
 console.log(w,'| tout',f(run(ts('2020-07-01'))),'| 2024+',f(run(ts('2024-01-01'))),'| 2,5 ans',f(run(ts('2024-06-23'))),'| 1 an',f(run(ts('2025-12-22'))),'| 6 mois',f(run(ts('2026-06-23'))),'| 6 mois gliss.',S(W),'| 2024+',S(W.filter(x=>x[0]>=ts('2024-01-01'))));}
