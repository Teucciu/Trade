// zones de l'app (modèles appris sur le passé de BTC / ETH) calculées pour d'autres cryptos, notées avec le Bitcoin à côté comme ETH
const fs=require('fs'),R=require('/home/user/Trade/rebound.js'),DAY=86400;R.MODELS.splice(0,R.MODELS.length,...require('/home/user/Trade/docs/recherche/scripts/rebond/modeles-v29.js').m);
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const bj=x=>JSON.parse(fs.readFileSync('../r13/data/data9/'+x+'USDT1h.json')),B=bj('BTC'),btcD=days(B),bi=new Map(B.map((k,i)=>[k.time,i]));
for(const n of process.argv.slice(2)){
 let a;if(n==='BTC'||n==='ETH')a=bj(n);else{const f=new Float64Array(fs.readFileSync('alt-'+n+'.bin').buffer.slice(0));const b=fs.readFileSync('alt-'+n+'.bin'),v=new Float64Array(b.buffer,b.byteOffset,b.length/8);a=[];for(let i=0;i<v.length;i+=6)a.push({time:v[i],open:v[i+1],high:v[i+2],low:v[i+3],close:v[i+4],volume:v[i+5]});}
 a=a.filter(k=>k.time>=1577836800);const D=days(a),b=n==='BTC'?null:{h1:B.filter(k=>k.time>=1577836800),daily:btcD},from=1593561600,o=[];
 R.each(a,D,b,(i,f)=>{if(!f||a[i].time<from)return;const r=[a[i].time,a[i].open,a[i].high,a[i].low,a[i].close];for(const th of[75,80,84]){const z=R.zone(f,th);r.push(z?z.price:NaN);}o.push(...r);});
 fs.writeFileSync('z1-'+n+'.bin',Buffer.from(new Float64Array(o).buffer));console.log(n,o.length/8);}
