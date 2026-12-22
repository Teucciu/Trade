// DATA=dossier/ node mkmodel.js : v24.json (t12.py) → model.js et modeles-v24.js
const fs=require('fs'),R=require('path').join(__dirname,'../../../../'),M=JSON.parse(fs.readFileSync((process.env.DATA||'./')+'v24.json','utf8'));
const m=M.m.map(x=>({from:x.from_,a:x.a,b:x.b,t:x.t})),head=`/* Modèle de la chance de rebond, généré par docs/recherche/scripts/rebond/t12.py (ne pas modifier à la main).\n * fs : variables ; gr : profondeurs (%) ; ref : valeurs médianes depuis 2023 ; m : un modèle par semestre, appris seulement sur ce qui précède. */\n`;
const w=(f,ms)=>fs.writeFileSync(f,head+`(function (root, p) { if (typeof module !== 'undefined' && module.exports) module.exports = p; else root.Model = p; })(typeof window !== 'undefined' ? window : globalThis,\n`+JSON.stringify({fs:M.fs,gr:M.gr,ref:M.ref,m:ms})+');\n');
w(R+'model.js',m.filter(x=>x.from>=1704067200));w(R+'docs/recherche/scripts/rebond/modeles-v24.js',m);
console.log(m.map(x=>new Date(x.from*1000).toISOString().slice(0,10)).join(' '),fs.statSync(R+'model.js').size,require('zlib').gzipSync(fs.readFileSync(R+'model.js')).length);
