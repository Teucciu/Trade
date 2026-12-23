// contrôle des autres chances du suivi : vente sous 7 jours (à l'achat et après), prix « une chance sur deux » en 24 h des deux côtés
const fs=require('fs'),R='/home/user/Trade/',D=require(R+'direct.js'),L=require(R+'ladder.js');const c=L.normalize({}),s=process.argv[2];
const b=fs.readFileSync('../r14/data/'+s+'USDT5m.bin'),a=new Float64Array(b.buffer,b.byteOffset,b.length/8),n=a.length/8,ms=a[0]>1e12?1e3:1;
const h1=[];let q=null;for(let i=0;i<n;i++){const t=Math.floor(a[i*8]/ms/3600)*3600;if(!q||q.time!==t){q={time:t,open:a[i*8+1],high:-1,low:1e18,close:0,volume:0};h1.push(q);}q.high=Math.max(q.high,a[i*8+2]);q.low=Math.min(q.low,a[i*8+3]);q.close=a[i*8+4];q.volume+=a[i*8+5];}
const A={};const add=(k,p,y)=>{const o=A[k]=A[k]||[0,0,0];o[0]++;o[1]+=p;o[2]+=y;};
for(let i=h1.findIndex(k=>k.time>=Date.UTC(2020,6,1)/1e3);i<h1.length-169;i+=4){const k=h1[i],p=k.open,w=h1.slice(i-760,i);w.push({time:k.time,open:p,high:p,low:p,close:p,volume:0});const f=D.state(w,p,s==='ETH');if(!f)continue;const y=k.time<1704067200?'2020-23':'2024-26';let u1=0,d1=9e18,u7=0;for(let j=i;j<i+168;j++){if(j<i+24){u1=Math.max(u1,h1[j].high);d1=Math.min(d1,h1[j].low);}u7=Math.max(u7,h1[j].high);}
for(const d of[-1,0,1,1.4]){const g=L.sellPrice(c,p*(1-d/100));add(`${y} vente sous 7 j, prix ${d<0?'1 % sous':d+' % au-dessus de'} l'achat`,D.reach(f,g,168),u7>=g?100:0);}
const U=D.far(f,50,24,1),V=D.far(f,50,24,-1);if(U)add(y+' 1 chance sur 2 en haut',50,u1>=U?100:0);if(V)add(y+' 1 chance sur 2 en bas',50,d1<=V?100:0);}
for(const k of Object.keys(A).sort()){const o=A[k];console.log(s,k,'annoncé',(o[1]/o[0]).toFixed(1),'arrivé',(o[2]/o[0]).toFixed(1),'n',o[0]);}
