const D=require('../../../../direct.js'),fs=require('fs'),cp=require('child_process');
const h=JSON.parse(cp.execSync(`python3 -c "import numpy as np,json;print(json.dumps(np.load('d.npz')['h'].tolist()))"`,{maxBuffer:1e8})).map(x=>({time:x[0],open:x[1],high:x[2],low:x[3],close:x[4],volume:x[5]}));
const p=h[h.length-1].close,f=D.state(h,p,false);console.log('prix',p);
for(const l of[50000,50100,50400,51100,52000,48900,48400,47800,47000,46300])console.log(l,[6,24,72].map(H=>H+' h : '+Math.round(D.reach(f,l,H))+' %').join(' | '));
for(const[a,b]of[[50100,48700],[50100,48300],[50400,48400],[51100,48000],[50100,46300]])console.log('d abord',a,'ou',b,D.first(f,a,b));
