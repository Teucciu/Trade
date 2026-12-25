// zones 74 à 92 % avec la chance d'un autre modèle, formules évoluées comprises : node ze2.js variante BTC début fin
const fs=require('fs'),RT='../../../../',R=require(RT+'rebound.js'),GR=require(RT+'model.js').gr,D=86400,S='../';R.MODELS.splice(0,R.MODELS.length,...require(RT+'docs/recherche/scripts/rebond/modeles-v29.js').m);
const TH=[];for(let t=74;t<=92;t++)TH.push(t);const sig=z=>1/(1+Math.exp(-z)),lift=(p,z)=>{const q=Math.min(.995,Math.max(.005,p/100));return z?100*sig(Math.log(q/(1-q))+z):p;};
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/D)*D,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume}}return[...m.values()]};
const [nm,s,a0,a1]=process.argv.slice(2),A=+a0,Bn=+a1,load=x=>JSON.parse(fs.readFileSync(S+'r13/data/data9/'+x+'USDT1h.json')).filter(k=>k.time>=A-1200*D&&k.time<Bn),B=load('BTC'),h=s==='BTC'?B:load(s),d=days(h),o=[];
const b=fs.readFileSync(S+`r35/pf-${nm}-${s}.bin`),P=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),ix=new Map();for(let i=0;i<P.length;i+=13)ix.set(P[i],i);
R.each(h,d,s==='BTC'?null:{h1:B,daily:days(B)},(i,f)=>{if(!f||f.time<A)return;const j=ix.get(f.time);if(j==null)return;f.curve=GR.map((g,k)=>lift(R.deep(100*P[j+1+k],g),R.evolved(f,g)));o.push(f.time,...TH.map(t=>{const z=R.zone(f,t);return z?z.price:NaN}))},h.findIndex(k=>k.time>=A));
fs.writeFileSync(S+`r35/zf-${nm}-${s}-${A}.bin`,Buffer.from(new Float64Array(o).buffer));
