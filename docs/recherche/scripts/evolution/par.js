// même correction en JavaScript (app) et en Python (recherche), sur de vraies heures de 2026 ; et temps de calcul
const fs=require('fs'),R=require('../../../../rebound.js'),cp=require('child_process');
const J=x=>JSON.parse(fs.readFileSync('data9/'+x+'USDT1h.json')),B=J('BTC'),E=J('ETH'),DAY=86400;
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const ref=JSON.parse(cp.execSync(`python3 -c "
import numpy as np,json
z=np.load('chk-2026.npz');m=(z['t']>=1767225600+86400*150)&(z['t']<1767225600+86400*280);print(json.dumps([[float(a),float(d),float(e),float(s)] for a,d,e,s in zip(z['t'][m],z['D'][m],z['eth'][m],z['S'][m])]))"`,{maxBuffer:1e8}));
const from=1767225600+DAY*150,to=1767225600+DAY*280,want=new Map();for(const[t,d,e,s]of ref){const k=t+'_'+e;(want.get(k)||want.set(k,[]).get(k)).push([d,s]);}
let n=0,mx=0,sum=0;const bad=[];
for(const[a,e]of[[B,0],[E,1]]){const i0=a.findIndex(k=>k.time>=from)-745,i1=a.findIndex(k=>k.time>=to),h=a.slice(i0,i1),bs=B.findIndex(k=>k.time===h[0].time),b=e?{h1:B.slice(bs,bs+h.length),daily:days(B)}:null,D=days(a);const t0=Date.now();let c=0;
 R.each(h,D,b,(i,f)=>{if(!f)return;c++;const w=want.get(f.time+'_'+e);if(!w)return;for(const[d,s]of w){const v=R.evolved(f,d),x=Math.abs(v-s);n++;sum+=x;if(x>.01)bad.push([f.time,e,d,s.toFixed(3),v.toFixed(3)]);mx=Math.max(mx,x);}});
 const t1=Date.now();const lv=R.levels(h,D,b);console.log(e?'ETH':'BTC',c,'heures, mesures',t1-t0,'ms ; zones',Date.now()-t1,'ms');}
console.log('comparaisons',n,'écart moyen',(sum/n).toExponential(2),'max',mx.toFixed(5),'au-dessus de 0,01 :',bad.length,bad.slice(0,5));
