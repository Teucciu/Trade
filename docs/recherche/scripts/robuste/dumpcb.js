// variables de l'app sur les bougies Coinbase 2015-2018 (même code que l'app)
const fs=require('fs'),A='../../../../',R=require(A+'rebound.js'),M=require(A+'model.js'),DAY=86400;
R.MODELS.splice(0,R.MODELS.length,...require(A+'docs/recherche/scripts/rebond/modeles-v29.js').m);
const rd=s=>{const b=fs.readFileSync(__dirname+`/cb/${s}.bin`),f=new Float64Array(b.buffer,b.byteOffset,b.length/8),o=[];for(let i=0;i<f.length;i+=6)o.push({time:f[i],open:f[i+1],high:f[i+2],low:f[i+3],close:f[i+4],volume:f[i+5]});return o;};
const toDays=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const s=process.argv[2],b=rd('BTC'),h=s==='BTC'?b:rd('ETH'),end=Math.min(h[h.length-1].time,b[b.length-1].time),hh=h.filter(k=>k.time<=end),B=s==='BTC'?null:{h1:b.filter(k=>k.time>=h[0].time&&k.time<=end),daily:toDays(b)};
const NX=M.fs.length,W=2+NX,out=[];R.each(hh,toDays(hh),B,(q,f)=>{if(!f)return;const r=new Float64Array(W);r[0]=f.time;r[1]=f.open;r.set(f.x,2);out.push(r);},745);
const o=new Float64Array(out.length*W);out.forEach((r,i)=>o.set(r,i*W));fs.writeFileSync(__dirname+`/cb/x-${s}.bin`,Buffer.from(o.buffer));let nan=0;for(const v of o)if(v!==v)nan++;console.log(s,out.length,new Date(out[0][0]*1e3).toISOString(),'vides',nan);
