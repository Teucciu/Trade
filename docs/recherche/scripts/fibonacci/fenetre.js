// Retracements de Fibonacci : le prix rebondit-il mieux à 23,6 / 38,2 / 50 / 61,8 / 78,6 % qu'aux niveaux voisins ?
// Hausse L → H d'au moins X %, rien du futur : H = plus haut depuis L ; L avance au creux d'un repli d'au moins 23,6 % quand un nouveau sommet est fait.
const fs=require('fs'),[,,s,X]=process.argv,DIR=process.env.DATA||__dirname+'/data/',W=864,G=1.02/.999**2;
const b=fs.readFileSync(DIR+s+'USDT5m.bin'),a=new Float64Array(b.buffer,b.byteOffset,b.length/8),N=a.length/8,ms=a[0]>1e12?1e3:1;
const t=i=>a[i*8]/ms,h=new Float64Array(N),l=new Float64Array(N),c=new Float64Array(N);for(let i=0;i<N;i++){h[i]=a[i*8+2];l[i]=a[i*8+3];c[i]=a[i*8+4];}
const fm=new Float64Array(N),q=[];let qs=0;for(let i=N-1;i>=0;i--){while(q.length>qs&&h[q[q.length-1]]<=h[i])q.pop();q.push(i);while(q[qs]>=i+W)qs++;fm[i]=h[q[qs]];}
const first=(i,up,dn)=>{for(let j=i+1;j<Math.min(N,i+8640);j++){const d=l[j]<=dn,u=h[j]>=up;if(d)return 0;if(u)return 1;}return -1;};
const K=[];for(let r=10;r<=96;r++)K.push(r);const bk=new Map(),add=(i,k,v,y)=>{const w=Math.floor(t(i)/(28*86400));let m=bk.get(w);if(!m){m={t:t(i),n:[],y:[]};for(let z=0;z<4;z++){m.n.push(new Array(100).fill(0));m.y.push(new Array(100).fill(0));}bk.set(w,m);}m.n[v][k]++;m.y[v][k]+=y;};
let L=l[0],H=h[0],lo=l[0],next=10,i0=0;const st=new Float32Array(N*2),X0=.03;
const end=(i,D)=>{for(let r=10;r<=Math.min(96,D);r++)add(i,r,3,D<r+3?1:0);}; // s'arrête dans les 3 points sous le niveau, puis nouveau sommet
const WIN=+X.slice(1)*288;let iH=0,first0=true;
const setL=()=>{L=Infinity;for(let j=Math.max(0,iH-WIN);j<=iH;j++)if(l[j]<L)L=l[j];};
const skip=()=>{next=10;while(next<=96&&lo<=H-(H-L)*next/100)next++;};
for(let i=1;i<N;i++){
 if(h[i]>=H){if(H/L-1>=.03&&lo<H)end(i,(H-lo)/(H-L)*100);H=h[i];iH=i;setL();lo=c[i];next=10;}
 else if(i-iH>WIN){H=0;for(let j=i-WIN;j<=i;j++)if(h[j]>H){H=h[j];iH=j;}setL();lo=Infinity;for(let j=iH;j<=i;j++)if(l[j]<lo)lo=l[j];skip();}
 else{if(l[i]<lo)lo=l[i];if(H/L-1>=.03)while(next<=96&&lo<=H-(H-L)*next/100){const lv=H-(H-L)*next/100;if(i<N-W-1){add(i,next,0,fm[i+1]>=lv*G?1:0);
    let y=l[i]<=lv*.99?0:first(i,lv*1.01,lv*.99);if(y>=0)add(i,next,1,y);const d=(H-L)*.1;y=l[i]<=lv-d?0:first(i,lv+d,lv-d);if(y>=0)add(i,next,2,y);}next++;}
  if(lo<L){if(H/L-1>=.03&&next<200){end(i,200);next=200;}}}
 st[i*2]=L;st[i*2+1]=H;}
fs.writeFileSync(__dirname+`/f-${s}-${X}.json`,JSON.stringify([...bk.values()]));
// en plus de la chance de l'app : écart réel − annoncé près d'un niveau
const R=[];for(const p of ['0','1']){for(const r of JSON.parse(fs.readFileSync(__dirname+`/data/n1-${s}-${p}.json`))){const j=Math.round((r.t+r.m-t(0))/300);let i=Math.max(1,Math.min(N-1,j));while(t(i)>r.t+r.m)i--;while(i<N-1&&t(i)<r.t+r.m)i++;const Lo=st[i*2-2],Hi=st[i*2-1];if(Hi/Lo-1<X0)continue;for(const x of r.p){const ret=(Hi-r.price*(1-x[0]/100))/(Hi-Lo)*100;if(ret>5&&ret<98)R.push([r.t,ret,x[1],x[3]]);}}}
fs.writeFileSync(__dirname+`/g-${s}-${X}.json`,JSON.stringify(R));console.log(s,X,'blocs',bk.size,'cas app',R.length);
