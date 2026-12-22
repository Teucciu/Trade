// bougies 5 min Binance (avec achats agressifs) → binaire float64 : time o h l c v tb nt
import fs from 'fs';
const S=5*60e3,FROM=Date.UTC(2020,0,1),NOW=Math.floor(Date.now()/S)*S;
const one=async(s,a)=>{for(let k=0;k<8;k++){try{const r=await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${s}&interval=5m&startTime=${a}&limit=1000`);if(r.ok)return await r.json();if(r.status===429||r.status===418)await new Promise(q=>setTimeout(q,15000));}catch(e){}await new Promise(q=>setTimeout(q,800*(k+1)));}throw new Error('echec '+s+a)};
for(const s of ['BTCUSDT','ETHUSDT']){const st=[];for(let a=FROM;a<NOW;a+=1000*S)st.push(a);const out=new Array(st.length);let i=0;
 await Promise.all(Array.from({length:12},async()=>{while(i<st.length){const k=i++;out[k]=await one(s,st[k]);}}));
 const rows=out.flat().filter(r=>r[0]<NOW);const f=new Float64Array(rows.length*8);rows.forEach((r,j)=>f.set([r[0]/1000,+r[1],+r[2],+r[3],+r[4],+r[5],+r[9],+r[8]],j*8));
 fs.writeFileSync(`data/${s}5m.bin`,Buffer.from(f.buffer));console.log(s,rows.length,new Date(rows[0][0]).toISOString(),new Date(rows.at(-1)[0]).toISOString());}
