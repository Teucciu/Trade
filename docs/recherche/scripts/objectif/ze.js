// zones exactes de l'app (formules évoluées comprises), 74 à 92 %, chaque heure depuis juillet 2020 ; modèles appris sur le passé seulement. node ze.js BTC début fin
const fs=require('fs'),RT='../../../../',R=require(RT+'rebound.js'),D=86400;R.MODELS.splice(0,R.MODELS.length,...require(RT+'docs/recherche/scripts/rebond/modeles-v29.js').m);
const TH=[];for(let t=74;t<=92;t++)TH.push(t);
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/D)*D,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume}}return[...m.values()]};
const [s,a0,a1]=process.argv.slice(2),A=+a0,Bn=+a1,load=x=>JSON.parse(fs.readFileSync('./data/data9/'+x+'USDT1h.json')).filter(k=>k.time>=A-1200*D&&k.time<Bn),B=load('BTC'),h=s==='BTC'?B:load(s),d=days(h),o=[];
R.each(h,d,s==='BTC'?null:{h1:B,daily:days(B)},(i,f)=>{if(!f||f.time<A)return;o.push(f.time,...TH.map(t=>{const z=R.zone(f,t);return z?z.price:NaN}))},h.findIndex(k=>k.time>=A));
fs.writeFileSync(`ze-${s}-${A}.bin`,Buffer.from(new Float64Array(o).buffer));
