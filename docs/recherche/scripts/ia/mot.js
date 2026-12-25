// moteur de l'app (Rebound.account) : seuil BTC x seuil ETH (zz-BTC.bin et zz-ETH.bin : allin/zones.js avec [75, 80, 84, 79, 81, 82, 83])
const fs=require('fs'),R=require(__dirname+'/../../../../rebound.js'),L=require(__dirname+'/../../../../ladder.js'),D=86400,all=L.normalize({totalEur:5500,allIn:true}),from=Date.UTC(2020,6,1)/1000;
const C={80:6,84:7,79:8,81:9,82:10,83:11},Z={};for(const s of['BTC','ETH']){const b=fs.readFileSync(`zz-${s}.bin`),v=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));Z[s]=Array.from({length:v.length/13},(_,i)=>v.slice(13*i,13*i+13));}
const H={};for(const s in Z)H[s]=Z[s].map(r=>({time:r[0],open:r[1],high:r[2],low:r[3],close:r[4]}));
const mk=(b,e)=>['BTC','ETH'].map(s=>({sym:s+'USDT',h1:H[s],lv:Float64Array.from(Z[s],r=>r[12]?NaN:r[C[s==='BTC'?b:e]])}));
const cut=(ms,to)=>ms.map(m=>{const e=m.h1.findIndex(k=>k.time>=to);return e<0?m:{sym:m.sym,h1:m.h1.slice(0,e),lv:m.lv};}),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,end=H.BTC.at(-1).time;
const base={};
for(const [b,e] of (process.argv[2]||'84-84 81-84 80-84 82-84').split(' ').map(x=>x.split('-').map(Number))){
  const m=mk(b,e),x=R.account(m,all,from).stats,Y=[];for(let y=2020;y<2027;y++)Y.push(Math.round(R.account(cut(m,Date.UTC(y+1,0,1)/1000),all,y===2020?from:Date.UTC(y,0,1)/1000).stats.profitEur));
  const w6=[],w12=[];for(let a=from;a+182*D<=end;a+=14*D)w6.push(R.account(cut(m,a+182*D),all,a).stats.profitEur);for(let a=from;a+365*D<=end;a+=14*D)w12.push(R.account(cut(m,a+365*D),all,a).stats.profitEur);
  const q=(v,p)=>Math.round(v.slice().sort((p,q)=>p-q)[Math.floor(v.length*p)]);
  console.log(`BTC ${b} ETH ${e} | continu ${Math.round(x.profitEur)} € ventes ${x.sells} (BTC ${x.by[0].sells}) pire creux ${Math.round(x.worstLatentEur)} placé ${Math.round(x.fullPct)} % | par année ${Y.join(' ')} | 6 mois : moy ${Math.round(mean(w6))} perdants ${Math.round(100*mean(w6.map(v=>+(v<0))))} % pire 5 % ${q(w6,.05)} | 12 mois : moy ${Math.round(mean(w12))} perdants ${Math.round(100*mean(w12.map(v=>+(v<0))))} % pire 5 % ${q(w12,.05)}`);
}
