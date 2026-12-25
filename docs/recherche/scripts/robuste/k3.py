import pickle,numpy as np,pandas as pd,sys
from sklearn.metrics import roc_auc_score as auc
sg=lambda z:1/(1+np.exp(-z));lo=lambda p:np.log(p/(1-p))
for f in sys.argv[1:]:
    K,P=pickle.load(open(f'../r35/{f}.pkl','rb'));t,q,e,y=K.T;yr=pd.to_datetime(t,unit='s').year.values;ok=np.isfinite(P['app'][:,0]);b=P['app'].mean(1);ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));wk=(t//(14*86400)).astype(int);wk-=wk.min();K_=wk.max()+1
    def tt(z,m):s=np.bincount(wk[m],z[m]-z[m].mean());return z[m].mean()/(np.sqrt((s**2).sum())/m.sum())
    print(f)
    for n in P:
        if n=='app':continue
        for lb,p in(('mélange',P[n].mean(1)),('moitié app',(P[n].mean(1)+b)/2),('app + régression nouvelle',(P[n][:,0]+P['app'][:,1]+P['app'][:,2])/3),('app + arbres nouveaux',(P['app'][:,0]+P[n][:,1]+P[n][:,2])/3)):
            o=[]
            for m in(ok&(yr<2024),ok&(yr>=2024)):
                z=ll(b)-ll(p);h=[]
                for th in(.78,.81,.84):s0=m&(b>=th);s1=m&(p>=np.sort(p[m])[-s0.sum()]);h.append(100*(y[s1].mean()-y[s0].mean()))
                o.append(f'AUC {1e4*(auc(y[m],p[m])-auc(y[m],b[m])):+3.0f} gain {1e4*z[m].mean():+5.1f} ({tt(z,m):+.1f}) zones {" ".join(f"{x:+.1f}" for x in h)}')
            print(f'  {n:22s}{lb:28s}',' || '.join(o),'|',' '.join(f'{1e4*(auc(y[ok&(yr==a)],p[ok&(yr==a)])-auc(y[ok&(yr==a)],b[ok&(yr==a)])):+.0f}' for a in range(2020,2027)))
