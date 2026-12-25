// le code de l'app sur les vrais prix OKX : une prévision par heure, comparée à ce qui s'est passé
const R=process.argv[2],D=+process.argv[3]||75,M=require(R+'/okx.js'),F=require(R+'/forecast.js'),fs=require('fs'),C=__dirname+'/okx-data.json';
(async()=>{
  let d;if(fs.existsSync(C))d=JSON.parse(fs.readFileSync(C));else{d={};const now=Date.now();
    await Promise.all(['BTCUSDT','ETHUSDT'].map(async s=>{d[s]={m5:(await M.fetchHistory(M.model(s),'5m',now-D*864e5,null,40000)).candles,h1:(await M.fetchHistory(M.model(s),'1h',now-(D+31)*864e5,null,40000)).candles};}));fs.writeFileSync(C,JSON.stringify(d));}
  const out=[];
  for(const[e,s,o]of[[0,'BTCUSDT','ETHUSDT'],[1,'ETHUSDT','BTCUSDT']]){const m=d[s].m5,q=d[o].m5,h=d[s].h1,by=new Map(q.map((k,i)=>[k.time,i]));let hi=0;
    for(let i=300;i<m.length-72;i+=12){const now=m[i].time+300;while(hi<h.length&&h[hi].time+3600<=now)hi++;const oi=by.get(m[i].time);if(oi==null||hi<722)continue;
      const r=F.make({m5:m.slice(i-299,i+1),o5:q.slice(oi-299,oi+1),h1:h.slice(hi-722,hi)},e,now);if(!r)continue;
      out.push({e,t:now,s:r.steps.map((k,j)=>[k.mid,k.in50,k.in80,k.up,Math.log(m[i+12*(j+1)].close/m[i].close)])});}}
  const f=x=>(100*x).toFixed(1);console.log(out.length,'prévisions,',new Date(out[0].t*1e3).toISOString().slice(0,10),'→',new Date(out[out.length-1].t*1e3).toISOString().slice(0,10));
  for(const e of[0,1,2])for(const j of[0,2,5]){const a=out.filter(x=>e==2||x.e===e).map(x=>x.s[j]),n=a.length,mean=g=>a.reduce((u,x)=>u+g(x),0)/n;
    console.log(['BTC','ETH','les deux'][e],`${j+1} h : dans la bande claire ${f(mean(x=>Math.abs(x[4])<x[2]))} %, foncée ${f(mean(x=>Math.abs(x[4])<x[1]))} %, bon sens ${f(mean(x=>(x[0]>0)===(x[4]>0)))} %, erreur ${((mean(x=>Math.abs(x[4]-x[0]))/mean(x=>Math.abs(x[4]))-1)*100).toFixed(2)} %, largeur ±${(100*mean(x=>x[2])).toFixed(2)} %`);}
})().catch(e=>{console.error(e);process.exit(1)});
