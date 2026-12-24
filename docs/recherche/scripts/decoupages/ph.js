// à chaque heure pile t : mêmes prix, mais bougies de 60 min coupées à t-15, t-30 ou t-45 (la dernière est donc incomplète, comme dans l'app en direct)
const fs=require('fs'),A='/home/user/Trade/',W=__dirname+'/../',DAY=86400,H=3600,R=require(A+'rebound.js');
R.MODELS.splice(0,R.MODELS.length,...require(A+'docs/recherche/scripts/rebond/modeles-v29.js').m);
const [,,s,off,part,parts]=process.argv,m=+off*60,GR=require(A+'model.js').gr,NX=require(A+'model.js').fs.length;
const toDays=a=>{const M=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=M.get(t);if(!y)M.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...M.values()];};
const S=s==='BTC'?['BTC']:['ETH','BTC'],dd={},P={};
for(const x of S){dd[x]=toDays(JSON.parse(fs.readFileSync(W+'r13/data/data9/'+x+'USDT1h.json')));
 const b=fs.readFileSync(W+'r14/data/'+x+'USDT5m.bin'),F=new Float64Array(b.buffer,b.byteOffset,b.length/8),ms=F[0]>1e12?1e3:1,full=new Map(),rest=new Map(); // full : [T, T+1h) avec T = heure - m ; rest : les m dernières minutes avant l'heure
 const add=(M,k,z)=>{const o=M.get(k);if(!o)M.set(k,{time:k,open:F[z+1],high:F[z+2],low:F[z+3],close:F[z+4],volume:F[z+5],t:F[z]});else{o.high=Math.max(o.high,F[z+2]);o.low=Math.min(o.low,F[z+3]);o.close=F[z+4];o.volume+=F[z+5];}};
 const seen=new Set();for(let j=0;j<F.length;j+=8){const t=F[j]/ms;if(seen.has(t))continue;seen.add(t);const k=Math.floor((t+m)/H)*H-m;add(full,k,j);if(t<k+m)add(rest,k,j);}
 P[x]={full,rest};}
const start=Date.parse('2020-07-01')/1e3,end=Date.parse('2026-12-17')/1e3,n=Math.floor((end-start)/H),a=Math.floor(n*part/parts),b=Math.floor(n*(+part+1)/parts),W2=2+NX+GR.length,buf=[];
const day=(x,t)=>{const D=dd[x],i=Math.floor((t-D[0].time)/DAY);return D.slice(Math.max(0,i-270),i+1).filter(k=>k.time+DAY<=t);};
const N=745,mk=(x,t)=>{const o=[],p=P[x];for(let k=t-m-N*H;k<t-m;k+=H){const c=p.full.get(k);if(c)o.push(c);else if(o.length){const l=o[o.length-1].close;o.push({time:k,open:l,high:l,low:l,close:l,volume:0});}}const r=p.rest.get(t-m);if(!r||o.length<N)return null;o.push(r);o.push({time:t-m+H,open:r.close,high:r.close,low:r.close,close:r.close,volume:0});return o;};
for(let q=a;q<b;q++){const t=start+q*H,u=mk(s,t);if(!u)continue;let B=null;if(s==='ETH'){const v=mk('BTC',t);if(!v)continue;B={h1:v,daily:day('BTC',t)};}
 let f=null;R.each(u,day(s,t),B,(i,y)=>{f=y;},u.length-1);if(!f)continue;const r=new Float32Array(W2);r[0]=q;r[1]=f.open;r.set(f.x,2);GR.forEach((d,k)=>{r[2+NX+k]=R.at(f.x,f.m,d);});buf.push(r);}
const o=new Float32Array(buf.length*W2);buf.forEach((r,i)=>o.set(r,i*W2));fs.writeFileSync(__dirname+`/p-${s}-${off}-${part}.bin`,Buffer.from(o.buffer));console.log(s,off,part,buf.length);
