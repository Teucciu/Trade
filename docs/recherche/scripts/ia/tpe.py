# lecture : l'IA tableau contre l'app, sur les mêmes niveaux ; seule, en correction, et sur les zones
import numpy as np
z=np.load('tp.npz');d=np.load('d.npz');te=z['te'];t,y,app,S,E=[d[k][te] if k!='E' else d[k] for k in('t','y','app','S','E')];lo=np.log(app/(1-app));sg=lambda x:1/(1+np.exp(-x));ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
def se(z,t):_,i=np.unique(t//604800,return_inverse=True);g=np.bincount(i,z-z.mean());return np.sqrt((g**2).sum())/len(z)
from sklearn.metrics import roc_auc_score as auc
evo=lo+.06*S/np.std(S[S!=0])*np.std(S[S!=0]);P=(('2021-23',(t<1704067200)),('2024-26',t>=1704067200))
for v in('a','b'):
    n=z['N'+v];R=z['R'+v];ok=n>0
    if not ok.any():continue
    print(v,{'a':'28 mesures','b':'24 mesures + chance de l app'}[v],'tirages',n.max(),'niveaux',ok.sum())
    for nm,m in P:
        m=m&ok;h=m&(app>=.76);print(' ',nm,'AUC app',round(auc(y[m],app[m]),4),'IA',round(auc(y[m],R[m]),4),'| zones 76 %+ : AUC app',round(auc(y[h],app[h]),4),'IA',round(auc(y[h],R[h]),4),'mélange',round(auc(y[h],(lo+R)[h]),4))
        for k in(.25,.5,1.):
            q=sg((1-k)*lo+k*R);g=ll(app)-ll(q);s0=h&(app>=.8);c=np.sort(q[h])[-s0.sum()];s1=h&(q>=c);print(f'    part de l IA {k:.2f} : gain {1e4*g[m].mean():+6.1f} (t {g[m].mean()/se(g[m],t[m]):+.1f}) ; zones {1e4*g[h].mean():+6.1f} (t {g[h].mean()/se(g[h],t[h]):+.1f}) ; réussite à nombre égal {100*y[s0].mean():.1f} -> {100*y[s1].mean():.1f}')
