// risque de repasser par le prix d'achat avant la vente : annoncé (Direct.first, 72 h) contre arrivé
const fs=require('fs'),R='/home/user/Trade/',D=require(R+'direct.js'),L=require(R+'ladder.js');const c=L.normalize({});const s=process.argv[2],part=+process.argv[3],N=+process.argv[4];
const b=fs.readFileSync('../r14/data/'+s+'USDT5m.bin'),a=new Float64Array(b.buffer,b.byteOffset,b.length/8),n=a.length/8,ms=a[0]>1e12?1e3:1,T=i=>a[i*8]/ms;
const h1=[];let q=null;for(let i=0;i<n;i++){const t=Math.floor(T(i)/3600)*3600;if(!q||q.time!==t){q={time:t,open:a[i*8+1],high:-1,low:1e18,close:0,volume:0,i};h1.push(q);}q.high=Math.max(q.high,a[i*8+2]);q.low=Math.min(q.low,a[i*8+3]);q.close=a[i*8+4];q.volume+=a[i*8+5];}
const out=[];const W=760;let from=h1.findIndex(k=>k.time>=Date.UTC(2020,6,1)/1e3);
for(let i=from;i<h1.length-1;i+=3){if((((i-from)/3)|0)%N!==part)continue;const k=h1[i],p=k.open,w=h1.slice(i-W,i);w.push({time:k.time,open:p,high:p,low:p,close:p,volume:0});const f=D.state(w,p,s==='ETH');if(!f)continue;
for(const d of[.3,.6,1,1.4,1.8]){const e=p*(1-d/100),g=L.sellPrice(c,e),pr=D.first(f,g,e);let r=0,h=0;for(let j=k.i;j<n&&j<k.i+288*60;j++){const dn=a[j*8+3]<=e,up=a[j*8+2]>=g;if(dn||up){r=dn?(up?.5:1):0;h=(j-k.i)/12;break;}h=-1;}
if(h<0)continue;const u=(g/p-1)*100;out.push([k.time,d,u,pr.down/100,pr.up/100,r,h,f.s,...f.x].map(x=>+(+x).toFixed(5)));}}
fs.writeFileSync(`b-${s}-${part}.json`,JSON.stringify(out));
