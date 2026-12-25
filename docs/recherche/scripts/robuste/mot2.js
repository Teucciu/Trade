// moteur de l'app avec les zones des jumeaux : BTC 79 / 80 / 81, ETH 83
const fs=require('fs'),R=require('../../../../rebound.js'),L=require('../../../../ladder.js'),D=86400,all=L.normalize({totalEur:5500,allIn:true}),from=Date.UTC(2020,6,1)/1000,S='../';
const rd=(f,w)=>{const b=fs.readFileSync(f),v=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));return Array.from({length:v.length/w},(_,i)=>v.slice(w*i,w*i+w));};
const nm=process.argv[2],Z={},X={};for(const s of['BTC','ETH']){Z[s]=rd(S+`r34/zz-${s}.bin`,13);X[s]=new Map(fs.readdirSync(S+'r35').filter(f=>f.startsWith(`zf-${nm}-${s}-`)).flatMap(f=>rd(S+'r35/'+f,20)).map(r=>[r[0],r]));}
const H={};for(const s in Z)H[s]=Z[s].map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4]}));
const mk=(b,e)=>['BTC','ETH'].map(s=>({sym:s+'USDT',h1:H[s],lv:Float64Array.from(Z[s],r=>{const x=X[s].get(r[0]);return r[12]||!x?NaN:x[1+(s==='BTC'?b:e)-74];})})),cut=(ms,to)=>ms.map(m=>{const e=m.h1.findIndex(k=>k.time>=to);return e<0?m:{sym:m.sym,h1:m.h1.slice(0,e),lv:m.lv};}),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,end=H.BTC.at(-1).time;
for(const [b,e] of [[81,83],[80,83],[79,83]]){const m=mk(b,e),x=R.account(m,all,from).stats,w=[];for(let a=from;a+182*D<=end;a+=14*D)w.push(R.account(cut(m,a+182*D),all,a).stats.profitEur);
console.log(`${nm} BTC ${b} ETH ${e} | continu ${Math.round(x.profitEur)} € | 6 mois : moy ${Math.round(mean(w))} perdants ${Math.round(100*mean(w.map(v=>+(v<0))))} % pire 5 % ${Math.round(w.slice().sort((p,q)=>p-q)[Math.floor(w.length*.05)])}`);}
