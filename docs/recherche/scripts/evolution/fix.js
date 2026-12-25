// fixture : 4 vraies heures de 2026 (2 BTC, 2 ETH), mesures et corrections de la recherche (Python)
const fs=require('fs'),R=require('../../../../rebound.js'),cp=require('child_process');
const J=x=>JSON.parse(fs.readFileSync('data9/'+x+'USDT1h.json')),B=J('BTC'),E=J('ETH'),DAY=86400;
const days=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const ref=JSON.parse(cp.execSync(`python3 -c "
import numpy as np,json
z=np.load('chk-2026.npz');o=[]
for e in(0,1):
    for lo in(170,230):
        m=(z['eth']==e)&(z['t']>=1767225600+86400*lo)&(z['t']<1767225600+86400*(lo+50));u,n=np.unique(z['t'][m],return_counts=True);t0=u[n.argmax()];q=m&(z['t']==t0);o.append([int(t0),e,[[float(d),float(s)] for d,s in zip(z['D'][q],z['S'][q])]])
print(json.dumps(o))"`));
const g=x=>+Number(x).toPrecision(7),out=[];
for(const[t,e,p]of ref){const a=e?E:B,i=a.findIndex(k=>k.time===t),h=a.slice(i-760,i+1),bs=B.findIndex(k=>k.time===h[0].time),b=e?{h1:B.slice(bs,bs+h.length),daily:days(B)}:null;let f=null;R.each(h,days(a),b,(j,x)=>{f=x;},h.length-1);
 out.push({s:e?'ETH':'BTC',time:t,x:[...f.x].map(g),w:{l:f.w.l.map(g),v:f.w.v.map(g),sg:g(f.w.sg)},z:p.map(([d,s])=>[d,+s.toFixed(5)])});}
fs.writeFileSync('../../../../tests/fixtures/evo.json',JSON.stringify(out));console.log(out.map(o=>[o.s,o.time,JSON.stringify(o.z)].join(' ')).join('\n'));
