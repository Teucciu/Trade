// Chance de chaque heure (3 modèles séparés, appris sur le passé seulement) + note refaite au moment où la zone est touchée
const fs=require('fs'),path=require('path'),Mod=require('module'),A='/home/user/Trade/',W=__dirname+'/../',DAY=86400,H=3600;
let src=fs.readFileSync(A+'rebound.js','utf8');const old='return (100 * (sig(a) + sig(trees(m.g)) + trees(m.e) / m.e.length)) / 3;';if(!src.includes(old))throw 1;
src=src.replace(old,'const p1=sig(a),p2=sig(trees(m.g)),p3=trees(m.e)/m.e.length;at.parts=[p1*100,p2*100,p3*100];return (100*(p1+p2+p3))/3;');
const mod=new Mod(A+'rebound.js');mod.filename=A+'rebound.js';mod.paths=[];mod._compile(src,A+'rebound.js');const R=mod.exports;
R.MODELS.splice(0,R.MODELS.length,...require(A+'docs/recherche/scripts/rebond/modeles-v29.js').m);
const [,,s,part,parts]=process.argv,GR=require(A+'model.js').gr;
const toDays=a=>{const m=new Map();for(const k of a){const t=Math.floor(k.time/DAY)*DAY,y=m.get(t);if(!y)m.set(t,Object.assign({},k,{time:t}));else{y.high=Math.max(y.high,k.high);y.low=Math.min(y.low,k.low);y.close=k.close;y.volume+=k.volume;}}return[...m.values()];};
const J=x=>JSON.parse(fs.readFileSync(W+'r13/data/data9/'+x+'USDT1h.json')),hh={BTC:J('BTC')};if(s==='ETH')hh.ETH=J('ETH');const dd={};for(const x in hh)dd[x]=toDays(hh[x]);
const five=x=>{const b=fs.readFileSync(W+'r14/data/'+x+'USDT5m.bin');return new Float64Array(b.buffer,b.byteOffset,b.length/8);},F={},IX={};for(const x in hh){F[x]=five(x);const ms=F[x][0]>1e12?1e3:1;IX[x]=new Map();for(let j=0;j<F[x].length/8;j++)IX[x].set(F[x][j*8]/ms,j);}
const h=hh[s],start=Date.parse('2020-07-01')/1e3,end=Date.parse('2026-12-17')/1e3,i0=h.findIndex(k=>k.time>=start),i1=h.findIndex(k=>k.time>=end),a=i0+Math.floor((i1-i0)*part/parts),b=i0+Math.floor((i1-i0)*(+part+1)/parts);
const cut=(x,t,n)=>{const q=hh[x],i=x===s?null:0;return q;};const bt=new Map(hh.BTC.map((k,i)=>[k.time,i]));
const day=(x,t)=>{const D=dd[x],i=Math.floor((t-D[0].time)/DAY);return D.slice(Math.max(0,i-270),i+1).filter(k=>k.time+DAY<=t);};
const agg=(x,t,m)=>{let o=null;for(let q=0;q<m;q+=300){const j=IX[x].get(t+q);if(j==null)continue;const y=F[x],z=j*8;if(!o)o={time:t,open:y[z+1],high:y[z+2],low:y[z+3],close:y[z+4],volume:y[z+5]};else{o.high=Math.max(o.high,y[z+2]);o.low=Math.min(o.low,y[z+3]);o.close=y[z+4];o.volume+=y[z+5];}}return o;};
const seg=h.slice(a-745,b),out=[];
const t0=seg[0].time,B=s==='BTC'?null:{h1:hh.BTC.slice(bt.get(t0),bt.get(seg[seg.length-1].time)+1),daily:dd.BTC};
const live=(i,m,price)=>{const t=h[i].time,cu=agg(s,t,m)||{time:t,open:h[i].open,high:h[i].open,low:h[i].open,close:h[i].open,volume:0};cu.close=price;cu.low=Math.min(cu.low,price);cu.high=Math.max(cu.high,price);const nx={time:t+H,open:price,high:price,low:price,close:price,volume:0};
 let bb=null;if(B){const k=bt.get(t),cb=agg('BTC',t,m)||Object.assign({},hh.BTC[k],{high:hh.BTC[k].open,low:hh.BTC[k].open,close:hh.BTC[k].open,volume:0});bb={h1:[...hh.BTC.slice(k-745,k),cb,{...nx,open:cb.close,close:cb.close,high:cb.close,low:cb.close}],daily:day('BTC',t+m)};}
 const u=[...h.slice(i-745,i),cu,nx];let f=null;R.each(u,day(s,t+m),bb,(q,y)=>{f=y;},u.length-1);return f;};
R.each(seg,dd[s],B,(q,f)=>{if(!f)return;const i=a-745+q;const c=[],P=[];for(const d of GR){c.push(+R.at(f.x,f.m,d).toFixed(2));P.push(...R.at.parts.map(v=>+v.toFixed(1)));}f.curve=c;const r=[f.time,f.open,c,P,f.soon,null];
 for(const [w,min] of [[0,80],[1,75]]){const z=R.zone(f,min);if(z&&h[i].low<=z.price){for(let m=0;m<H;m+=300){const j=IX[s].get(f.time+m);if(j==null)continue;if(F[s][j*8+3]<=z.price){const px=Math.min(z.price,F[s][j*8+1]),g=live(i,m,px);r[5]=r[5]||{};r[5][min]=[m,px,g?+R.chance(g,px).toFixed(2):null,+R.chance(f,px).toFixed(2)];break;}}}}
 out.push(r);},745);
fs.writeFileSync(__dirname+`/e-${s}-${part}.json`,JSON.stringify(out));console.log(s,part,out.length,out.filter(x=>x[5]).length);
