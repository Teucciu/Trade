# de quoi sont faites les formules ? et à quoi ça sert : à réussite égale, combien d'achats en plus
from gp5 import *;import collections
C=collections.Counter();n=0
for x in L:
    seen=set()
    for s,f,tx in x['fFalse']:
        n+=1;import re
        for k in set(re.findall(r'[a-z_]\w*',tx,re.I))-{'max','min','signe','si','haut','sin','cloche','tanh'}:C[k]+=1
print(n,'formules ; mesures les plus présentes :',', '.join(f'{k} {v}' for k,v in C.most_common(22)))
allm=np.isfinite(app)&np.isin(yr,Y)
for lab,m in(('2022-23',allm&(yr<2024)),('2024-26',allm&(yr>=2024))):
    s0=m&(app>=.8);r0=y[s0].mean();o=[]
    for k in(.05,.08):
        q=lo_+k*S[False];z=np.sort(q[m])[::-1];i=np.argsort(-np.where(m,q,-9e9))[:m.sum()];c=np.cumsum(y[i])/np.arange(1,m.sum()+1);w=np.flatnonzero(c>=r0);w=w[w<4*s0.sum()].max()+1;i0=np.argsort(-np.where(m,lo_,-9e9))[:m.sum()];c0=np.cumsum(y[i0])/np.arange(1,m.sum()+1);w0=np.flatnonzero(c0>=r0);w0=w0[w0<4*s0.sum()].max()+1;o.append(f'dose {k}: {w} cas contre {w0} ({100*(w/w0-1):+.0f} %)')
    print(lab,f'réussite {100*r0:.1f} % à 80 %, {s0.sum()} cas ; à réussite égale :',' | '.join(o))
# contre d'autres corrections apprises sur les mêmes 213 mesures
z=np.load('../r25/b6.npz') if os.path.exists('../r25/b6.npz') else None
if z is not None:
    nm=list(z['noms']);print(nm)
    for i,a in enumerate(nm):
        if 'mesures' in a:
            r=np.nan_to_num(z[f'r{i}']);
            for lab,q in((a,sg(lo_+r)),(a+' + évoluées',sg(lo_+r+.05*S[False]))):
                d=ll(app)-ll(q);print(f'{lab:45s}',' || '.join(f'{l} {1e4*d[m].mean():+5.1f} (t {d[m].mean()/se(d[m],t[m]):+.1f}) ; 80 % : {g[0]:+.2f} ±{g[1]:.2f}' for l,m in(('2022-23',allm&(yr<2024)),('2024-26',allm&(yr>=2024))) for g in [gain(q,m,.8,200)]))
