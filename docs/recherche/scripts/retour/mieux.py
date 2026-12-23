import numpy as np
from concurrent.futures import ProcessPoolExecutor
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier as G
from sklearn.metrics import roc_auc_score as auc
X=np.load('X.npy');t=X[:,0];y=X[:,5];pd=X[:,3]/(X[:,3]+X[:,4]);d=X[:,1];ok=y!=.5
X,t,y,pd,d=X[ok],t[ok],y[ok].astype(int),pd[ok],d[ok];F=X[:,8:];lo=np.log(pd/(1-pd));new=t>=1704067200
s=X[:,7];mu,sd=F[~new].mean(0),F[~new].std(0)+1e-9;Z=(F-mu)/sd
def cmp(nm,p,m):
    a=(pd[m]-y[m])**2;b=(p-y[m])**2;z=a-b;_,i=np.unique(t[m]//604800,return_inverse=True);g=np.bincount(i,z-z.mean());se=np.sqrt((g**2).sum())/len(z)
    # justesse a distance egale
    A=lambda q:np.mean([auc(y[m][d[m]==D],q[d[m]==D]) for D in np.unique(d)])
    return f'{nm}: gain de Brier {z.mean()*1e4:+.1f}e-4 (t {z.mean()/se:+.1f}) | classement à distance égale {A(pd[m]):.3f} → {A(p):.3f}'
def lg(C):
    tr=~new;W=np.c_[lo,Z,Z*lo[:,None]];m=LogisticRegression(C=C,max_iter=400).fit(W[tr],y[tr]);return cmp(f'logistique C={C} (appris 2020-23, jugé 2024-26)',m.predict_proba(W[new])[:,1],new)
def gb(leaf):
    tr=~new;W=np.c_[lo,F];m=G(max_iter=150,learning_rate=.03,max_leaf_nodes=leaf,min_samples_leaf=2000,l2_regularization=50).fit(W[tr],y[tr]);return cmp(f'arbres {leaf} feuilles',m.predict_proba(W[new])[:,1],new)
if __name__=='__main__':
    names=['log s','v3','v6','v72','v168','v720','m1','m4','m24','m72','m168','volume','pos168','pos720','sin','cos','we','eth']
    with ProcessPoolExecutor(3) as e:
        for r in [e.submit(lg,.0001),e.submit(lg,.01),e.submit(gb,4),e.submit(gb,12)]:print(r.result(),flush=True)
    print('situations comme la tienne : arrivé − annoncé (points), 2020-23 | 2024-26')
    m24=F[:,8]*s*np.sqrt(24)
    for nm,q in(('après +3 % en 24 h',m24>3),('après +5 % en 24 h',m24>5),('après −3 % en 24 h',m24<-3),('marché très agité',s>np.quantile(s,.9)),('marché calme',s<np.quantile(s,.2)),('volume 24 h fort',F[:,11]>np.quantile(F[:,11],.9)),('haut du mois',F[:,13]>.9),('bas du mois',F[:,13]<.1),('dernière heure en hausse',F[:,6]>1),('dernière heure en baisse',F[:,6]<-1)):
        o=[]
        for m in(q&~new,q&new):
            z=(y-pd)[m]*100;_,i=np.unique(t[m]//604800,return_inverse=True);g=np.bincount(i,z-z.mean());o.append(f'{z.mean():+.1f} (t {z.mean()/(np.sqrt((g**2).sum())/len(z)):+.1f}, n {m.sum()})')
        print(' ',nm,' | '.join(o))
