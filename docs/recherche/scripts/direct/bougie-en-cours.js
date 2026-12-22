// Chance au prix du moment : note de l'heure figée (A, v31), bougie en cours comptée (B), heures glissantes exactes (C)
const fs=require('fs'),R=require('../../../../rebound.js'),L=require('../../../../ladder.js'),DAY=86400,H=3600,W=__dirname+'/../';
const [,,s,part,parts]=process.argv,G=1.02/.999**2;
const toDays=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const five=x=>{const b=fs.readFileSync(W+'r14/data/'+x+'USDT5m.bin');return new Float64Array(b.buffer,b.byteOffset,b.length/8);};
const F={},HH={},DD={},IX={};for(const x of ['BTC','ETH']){F[x]=five(x);HH[x]=JSON.parse(fs.readFileSync(W+'r13/data/data9/'+x+'USDT1h.json'));DD[x]=toDays(HH[x]);IX[x]=new Map(HH[x].map((k,i)=>[k.time,i]));}
const T0=F.BTC[0]/(F.BTC[0]>1e12?1e3:1),ms=F.BTC[0]>1e12?1e3:1;const at=(a,j)=>a.subarray(j*8,j*8+8);
const idx={};for(const x of['BTC','ETH']){idx[x]=new Map();const a=F[x];for(let j=0;j<a.length/8;j++)idx[x].set(a[j*8]/ms,j);}
const agg=(x,t,m)=>{let o=null;const a=F[x];for(let q=0;q<m;q+=300){const j=idx[x].get(t+q);if(j==null)continue;const k=at(a,j);if(!o)o={time:t,open:k[1],high:k[2],low:k[3],close:k[4],volume:k[5]};else{o.high=Math.max(o.high,k[2]);o.low=Math.min(o.low,k[3]);o.close=k[4];o.volume+=k[5];}}return o;};
const day=(x,t)=>{const D=DD[x],i=Math.floor((t-D[0].time)/DAY);return D.slice(Math.max(0,i-270),i+1).filter(k=>k.time+DAY<=t);};
const note=(x,h,bh,t)=>{let f=null;R.each(h,day(x,t),bh?{h1:bh,daily:day('BTC',t)}:null,(i,y)=>{f=y;},h.length-1);return f;};
const out=[],start=Date.parse('2020-07-01')/1e3,end=Date.parse('2026-12-17')/1e3,step=+process.env.STEP||23,mins=[5,15,25,35,45,55];let n=0;
const hrs=[];for(let t=start;t<end;t+=step*H)hrs.push(t);
const a=Math.floor(hrs.length*part/parts),b=Math.floor(hrs.length*(+part+1)/parts);
const seed=(k)=>{let z=(k*2654435761)>>>0;return z/4294967296;};
for(let q=a;q<b;q++){const t=hrs[q],i=IX[s].get(t),ib=IX.BTC.get(t);if(i==null||ib==null||i<760)continue;const m=mins[Math.floor(seed(q+1)*6)]*60,j0=idx[s].get(t+m);if(j0==null)continue;
 const fa=F[s],price=at(fa,j0)[1],base=HH[s].slice(i-745,i),bb=s==='BTC'?null:HH.BTC.slice(ib-745,ib);
 const cur=agg(s,t,m),cb=bb&&agg('BTC',t,m);if(!cur||(bb&&!cb))continue;cur.close=price;
 const nx={time:t+H,open:price,high:price,low:price,close:price,volume:0};
 const A=note(s,[...base,{time:t,open:cur.open,high:cur.open,low:cur.open,close:cur.open,volume:0}],bb&&[...bb,{...cb}],t);
 const B=note(s,[...base,cur,nx],bb&&[...bb,cb,{...nx}],t+m);
 let C=null;if(process.env.C){const r=(x,p)=>{const o=[];for(let z=725;z>0;z--){const k=agg(x,t+m-z*H,H);if(!k)return null;k.time=t-z*H+(m>=1800?H:0);o.push(k);}return[...o,{time:t+(m>=1800?H:0),open:p,high:p,low:p,close:p,volume:0}];};const rs=r(s,price),rb=bb?r('BTC',at(F.BTC,idx.BTC.get(t+m)||0)[1]):null;if(rs&&(!bb||rb))C=note(s,rs,rb,t+m);}
 if(!A||!B||(process.env.C&&!C))continue;
 // résultats : maintenant, puis 1, 2 et 4 % plus bas si touché en 6 h
 const N=(72*12),row={t,m,price,mv:(price/cur.open-1)*100,p:[]};
 for(const d of [0,1,2,4]){const lv=price*(1-d/100);let e=d?-1:0;if(d)for(let z=0;z<72;z++){const k=idx[s].get(t+m+z*300);if(k!=null&&at(fa,k)[3]<=lv){e=z+1;break;}}if(e<0)continue;let y=0;for(let z=e;z<e+N;z++){const k=idx[s].get(t+m+z*300);if(k!=null&&at(fa,k)[2]>=lv*G){y=1;break;}}
 row.p.push([d,y,R.chance(A,lv),R.chance(B,lv),C?R.chance(C,lv):0]);}
 const za=R.zone(A),zb=R.zone(B);row.za=za&&za.price;row.zb=zb&&zb.price;out.push(row);}
fs.writeFileSync(__dirname+`/n1-${s}-${part}.json`,JSON.stringify(out));console.log(s,part,out.length);
