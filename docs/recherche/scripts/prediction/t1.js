// chance d'atteindre un prix (Direct.reach, l'app actuelle) sur les bougies 5 min : prévu et réel → t1.bin
const fs=require('fs'),R=require('path').resolve(__dirname,'../../../..'),D=require(R+'/direct.js'),B=process.env.DATA||'./';const [e]=[+process.argv[2]],s=['BTC','ETH'][e];
const b=fs.readFileSync(`${B}r14/data/${s}USDT5m.bin`),v=new Float64Array(b.buffer,b.byteOffset,b.length/8),n0=v.length/8,by=new Map();for(let i=0;i<n0;i++)by.set(v[i*8],i*8);
const T0=1577836800,N=Math.floor((v[(n0-1)*8]-T0)/300)+1,O=new Float64Array(N*5);let c=NaN;for(let i=0;i<N;i++){const k=by.get(T0+i*300);if(k===undefined){O.set([c,c,c,c,0],i*5);}else{O.set([v[k+1],v[k+2],v[k+3],v[k+4],v[k+5]],i*5);c=v[k+4];}}
const H=Math.floor(N/12),h1=[];const agg=(a,z)=>{let hi=-1e99,lo=1e99,q=0;for(let i=a;i<z;i++){hi=Math.max(hi,O[i*5+1]);lo=Math.min(lo,O[i*5+2]);q+=O[i*5+4];}return{time:T0+a*300,open:O[a*5],high:hi,low:lo,close:O[(z-1)*5+3],volume:q}};for(let h=0;h<H;h++)h1.push(agg(h*12,h*12+12));
const U=[.3,.5,.8,1.2,1.8,2.5,3.5,5],TT=[6,24],out=[];
for(let i=8640*2,g=0;i<N-289;i+=12,g++){const k=i+(g*7%12);const h=Math.floor((k+1)/12),part=(k+1)%12;const list=h1.slice(h-725,h);list.push(part?agg(h*12,k+1):{time:T0+h*3600,open:O[k*5+3],high:O[k*5+3],low:O[k*5+3],close:O[k*5+3],volume:0});const p=O[k*5+3],f=D.state(list,p,e);if(!f)continue;
  const row=[T0+k*300+300,e];for(const T of TT){let hi=0,lo=1e99;for(let q=k+1;q<=k+T*12;q++){hi=Math.max(hi,O[q*5+1]);lo=Math.min(lo,O[q*5+2]);}row.push(Math.log(hi/p)*100,Math.log(lo/p)*100);for(const u of U)row.push(D.reach(f,p*(1+u/100),T),D.reach(f,p*(1-u/100),T));}
  out.push(...row);}
fs.writeFileSync(`${B}r36/t1-${s}.bin`,Buffer.from(new Float64Array(out).buffer));console.log(s,out.length/(2+2*(2+16)));
