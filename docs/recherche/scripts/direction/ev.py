import numpy as np,pandas as pd,sys
from sklearn.metrics import roc_auc_score as auc
def hit(p,y,t,q):   # les q % d'heures les plus sûres, dans chaque sens (seuil fixé sur le passé : rang glissant 1 an évité, rang par période)
    r=pd.Series(p).rank(pct=True).values;u=r>1-q;d=r<q;s=np.where(u,1.,np.where(d,-1.,0.));m=s!=0;return 100*(y[u]>0).mean(),100*(y[d]<0).mean(),1e2*y[u].mean(),1e2*y[d].mean()
def show(P,Y,t,HZ,js,names,per):
    for j in js:
        for k,n in enumerate(names):
            r=f'{HZ[j]:4d} h {n:8s}'
            for lab,m0 in per:
                m=m0&np.isfinite(P[:,j,k])&np.isfinite(Y[:,j]);p,y,tt=P[m,j,k],Y[m,j],t[m];yr=pd.to_datetime(tt,unit='s').year.values;a=[auc(y[yr==q]>0,p[yr==q]) for q in np.unique(yr)]
                blk=(tt//(86400*max(7,HZ[j]/12)));ub,ib=np.unique(blk,return_inverse=True);rng=np.random.default_rng(0);gi=[np.flatnonzero(ib==b) for b in range(len(ub))];bs=[]
                for _ in range(60):s=np.concatenate([gi[x] for x in rng.integers(0,len(gi),len(gi))]);bs.append(auc(y[s]>0,p[s]))
                h=hit(p,y,tt,.05);r+=f' | {lab} AUC {auc(y>0,p):.3f} ±{2*np.std(bs):.3f} (par an {" ".join(f"{x:.2f}" for x in a)}) base {100*(y>0).mean():.0f} % ; 5 % les plus sûrs : hausse {h[0]:.0f} % ({h[2]:+.2f}), baisse {h[1]:.0f} % ({h[3]:+.2f})'
            print(r,flush=True)
