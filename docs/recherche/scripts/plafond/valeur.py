# les zones ont-elles une vraie valeur (rendement), ou seulement de l'agitation ?
import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');from lib import *;from t3 import deepzone;from scipy.stats import norm;from concurrent.futures import ProcessPoolExecutor
I={k:i for i,k in enumerate(FS)}
def one(s):
    t,o,x,C=load(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*15);t,o,C,x=t[k],o[k],C[k],x[k];i5=np.searchsorted(T5,t);R=[]
    for nm,lev in[('hasard (achat au prix, chaque heure)',o)]+[(f'zone {m}',o*(1-deepzone(C,float(m))/100)) for m in(70,75,80,83)]+[(f'baisse fixe {d} %',o*(1-d/100)) for d in(1,2,4)]:
        g=np.isfinite(lev);W,S,D,F=touch(O5,H5,L5,C5,i5[g],lev[g],72,12*72,G);z=W>=0;b=i5[g][z]+W[z];f=F[z];sg=np.exp(x[g][z][:,I['fv']])*np.sqrt(72)
        fw=[np.clip(np.log(C5[np.minimum(b+12*h,len(C5)-1)]/f)*100,-60,60) for h in(24,72,168,336)];R+= [(nm,t[g][z][q],(S[z]>=0)[q]*100.,200*norm.sf(2.2/sg[q]),*[v[q] for v in fw],sg[q]) for q in range(z.sum())]
    return R
if __name__=='__main__':
    import pandas as pd
    with ProcessPoolExecutor(2) as e:A=pd.DataFrame(sum(e.map(one,('BTC','ETH')),[]),columns=['n','t','ok','rw','r24','r72','r168','r336','sg'])
    # poids : une fois par épisode de 6 h
    for nm,m in(('2020-23',A.t<1704067200),('2024-26',A.t>=1704067200)):
        print('\n',nm,'| réussite 3 j, hasard à agitation égale | rendement moyen à 24 h / 3 j / 7 j / 14 j (t par semaine)')
        for n,g in A[m].groupby('n',sort=False):
            print(f'{n:38s} n {len(g):6d} {g.ok.mean():.1f} % contre {g.rw.mean():.1f} |',' '.join(f'{g[c].mean():+.2f} (t {g[c].mean()/se(g[c].values,g.t.values):+.1f})' for c in('r24','r72','r168','r336')))
