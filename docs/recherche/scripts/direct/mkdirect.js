// DATA=dossier/ node mkdirect.js : live.json (m3.py) → coefficients dans direct.js
const fs=require('fs'),R=process.env.REPO||require('path').join(__dirname,'../../../../')+'/',W=JSON.parse(fs.readFileSync((process.env.DATA||'./')+'live.json','utf8'));
const f=R+'direct.js',s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,s.replace(/const W = \{[\s\S]*?\n  \};/,'const W = {\n'+Object.keys(W).map(k=>`    ${k}: [${W[k].join(', ')}],`).join('\n')+'\n  };'));
