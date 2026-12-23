const R=require('../../../../rebound.js'),L=require('../../../../ladder.js');const s=process.argv[2],rd=(i,b)=>require(`./k-${i}-${b}.json`);const cfg=L.normalize({});
const load=(c)=>{const T=rd(c+'-USDT','1H'),U=rd(c+'-USDC','1H'),dT=rd(c+'-USDT','1Dutc'),dU=rd(c+'-USDC','1Dutc');const u=new Map(U.map(k=>[k.time,k])),du=new Map(dU.map(k=>[k.time,k]));const ok=T.filter(k=>u.has(k.time));
const pre=dT.filter(k=>!du.has(k.time));
return{T:{h1:ok,daily:dT},C:{h1:ok.map(k=>u.get(k.time)),daily:pre.concat(dU)},V:{h1:ok.map(k=>({...u.get(k.time),volume:k.volume})),daily:dT.map(k=>du.has(k.time)?{...du.get(k.time),volume:k.volume}:k)}}};
const me=load(s),b=s==='ETH'?load('BTC'):null;const F={};
for(const v of['T','C','V']){F[v]=[];R.each(me[v].h1,me[v].daily,b&&b[v],(i,f)=>{F[v][i]=f;});}
const n=me.T.h1.length,q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.floor(p*(a.length-1))].toFixed(2);
for(const v of['C','V']){const dif=[],zone=[];let has=0,both=0,either=0;for(let i=0;i<n;i++){const a=F.T[i],c=F[v][i];if(!a||!c)continue;for(const d of[0,1,2,3,4])dif.push(R.chance(c,c.open*(1-d/100))-R.chance(a,a.open*(1-d/100)));const za=R.zone(a),zc=R.zone(c);if(za||zc)either++;if(za&&zc){both++;zone.push(Math.abs(zc.price/c.open-za.price/a.open)*100);}}
console.log(s,v==='C'?'USDC complet':'prix USDC + volume USDT','écart de chance (points) p5/50/95',q(dif,.05),q(dif,.5),q(dif,.95),'| |écart| moyen',(dif.reduce((x,y)=>x+Math.abs(y),0)/dif.length).toFixed(2),'| zones communes',both+'/'+either,'écart de zone % médian/p95',zone.length?q(zone,.5)+'/'+q(zone,.95):'-');}
// justesse sur les prix USDC réels : touché sous 6 h, puis +2 % net sous 72 h
const U=me.C.h1;for(const v of['T','C','V']){let N=0,p=0,o=0,br=0,z=0,zh=0,zp=0;for(let i=0;i<n-78;i++){const f=F[v][i];if(!f)continue;const zn=R.zone(f);const test=(d)=>{const e=U[i].open*(1-d/100);let t=-1;for(let k=i;k<i+6;k++)if(U[k].low<=e){t=k;break;}if(t<0)return null;const g=L.sellPrice(cfg,e);for(let k=t+1;k<t+72;k++)if(U[k].high>=g)return 1;return 0;};
for(const d of[1,2,3]){const h=test(d);if(h==null)continue;const c=R.chance(f,f.open*(1-d/100))/100;N++;p+=c;o+=h;br+=(c-h)**2;}if(zn){const h=test(zn.drop);if(h!=null){z++;zh+=h;zp+=zn.chance;}}}
const lv=R.levels(me[v].h1,me[v].daily,b&&b[v]);const k=v==='T'?i=>U[i].open/me.T.h1[i].open:()=>1;const l2=lv.map((x,i)=>x*k(i));l2.next=lv.next.map((x,i)=>x*k(i));const st=R.backtest(U,l2,cfg,{startIndex:R.WARM}).stats;
console.log(s,{T:'calcul USDT',C:'calcul USDC',V:'prix USDC+vol USDT'}[v],'cas',N,'annoncé',(100*p/N).toFixed(1),'réel',(100*o/N).toFixed(1),'Brier',(br/N).toFixed(4),'| zone : heures',z,'annoncé',(zp/z).toFixed(1),'réel',(100*zh/z).toFixed(1),'| gain €',Math.round(st.profitEur),'ventes',st.sells);}
