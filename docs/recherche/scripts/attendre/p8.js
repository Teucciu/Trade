const root=require('path').join(__dirname,'../../../../'),D=require(root+'direct.js'),L=require(root+'ladder.js'),fs=require('fs');
// 1) back : palier acheté, prix entre l'achat et la vente ; 2) first selon l'écart bas ; 3) reach vers le bas et le haut en 72 h
const T={};const add=(n,p,y)=>{const Q=T[n]=T[n]||{},k=Math.min(90,Math.floor(p/20)*20),q=Q[k]=Q[k]||[0,0,0];q[0]++;q[1]+=p;q[2]+=y};
for(const s of['BTC','ETH']){const h=JSON.parse(fs.readFileSync(''+(process.env.DATA||'./')+'data9/'+s+'USDT1h.json'));let k0=h.findIndex(k=>k.time>=Date.UTC(2020,6,1)/1000);
for(let i=k0;i<h.length-80;i+=29){const o=h[i].open,w=h.slice(i-721,i);w.push({time:h[i].time,open:o,high:o,low:o,close:o,volume:0});const f=D.state(w,o,s=='ETH'?1:0);if(!f)continue;
const race=(u,d)=>{for(let k=i;k<i+72;k++){const a=h[k].high>=u,b=h[k].low<=d;if(a&&b)return 3;if(a)return 1;if(b)return 2}return 0};
for(const[du,dd]of[[1.2,1],[.7,1.5],[1.7,.5],[2.2,2.2],[2.2,5],[2.2,8]]){const u=o*(1+du/100),d=o*(1-dd/100),r=race(u,d);if(r==3)continue;const p=D.first(f,u,d);add(`first +${du}/-${dd} haut`,p.up,r==1);add(`first +${du}/-${dd} bas`,p.down,r==2)}
for(const[n,l]of[['reach +2.2',2.2],['reach -5',-5],['reach -8',-8]]){const x=o*(1+l/100);let y=0;for(let k=i;k<i+72;k++)if(l>0?h[k].high>=x:h[k].low<=x){y=1;break}add(n,D.reach(f,x,72),y)}}}
for(const n in T)console.log(n.padEnd(24),Object.values(T[n]).map(q=>`${(q[1]/q[0]).toFixed(0)}→${(100*q[2]/q[0]).toFixed(0)} (${q[0]})`).join('  '))
