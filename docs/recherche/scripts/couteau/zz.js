const fs=require('fs'),R=require('/home/user/Trade/rebound.js'),D=86400;R.MODELS.splice(0,R.MODELS.length,...require('/home/user/Trade/docs/recherche/scripts/rebond/modeles-v29.js').m);
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/D)*D,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const load=s=>JSON.parse(fs.readFileSync('../r13/data/data9/'+s+'USDT1h.json')).filter(k=>k.time>=1514764800),B=load('BTC'),TH=[72,75,77,78,79,80,81,82,83,84,85,86,88];
const s=process.argv[2],h=s==='BTC'?B:load(s),d=days(h),o=[];
R.each(h,d,s==='BTC'?null:{h1:B,daily:days(B)},(i,f)=>{if(!f||f.time<1593561600)return;o.push(h[i].time,...TH.map(t=>{const z=R.zone(f,t);return z?z.price:NaN;}));},h.findIndex(k=>k.time>=1593561600));
fs.writeFileSync(`zz-${s}.bin`,Buffer.from(new Float64Array(o).buffer));console.log(s,o.length/(TH.length+1));
