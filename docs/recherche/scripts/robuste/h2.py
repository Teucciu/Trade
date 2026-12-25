import pickle,numpy as np,pandas as pd,sys
from sklearn.metrics import roc_auc_score as auc
K,P=pickle.load(open('../r35/h1.pkl','rb'));t,q,e,y=K.T;ok=np.isfinite(P['app']);yr=pd.to_datetime(t,unit='s').year.values;ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
wk=(t//(14*86400)).astype(int);wk-=wk.min()
def tt(z,m):s=np.bincount(wk[m],z[m]-z[m].mean());return z[m].mean()/(np.sqrt((s**2).sum())/m.sum())
for n in P:
    if n=='app':continue
    print(n)
    for lb,m in(('2020-23',ok&(yr<2024)),('2024-26',ok&(yr>=2024))):
        z=ll(P['app'])-ll(P[n]);o=[]
        for th in(.78,.8,.82):
            s0=m&(P['app']>=th);s1=m&(P[n]>=np.sort(P[n][m])[-s0.sum()]);o.append(f'{100*y[s0].mean():.1f}→{100*y[s1].mean():.1f}')
        print(f'  {lb} AUC {auc(y[m],P["app"][m]):.4f}→{auc(y[m],P[n][m]):.4f} gain {1e4*z[m].mean():+.1f}e-4 (t {tt(z,m):+.1f}) | réussite à nombre égal (78, 80, 82 %) {" ".join(o)}')
    print('  par an',' '.join(f'{a}:{1e4*z[ok&(yr==a)].mean():+.0f}' for a in range(2020,2027)))
