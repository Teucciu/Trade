import sys,numpy as np,pandas as pd,time,multiprocessing as mp,warnings;warnings.filterwarnings('ignore')
import lightgbm as lgb;from sklearn.linear_model import LogisticRegression;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from sklearn.metrics import roc_auc_score as auc
from w0 import G_,R16;from t12 import FS_,OLD8,cuts,prep
A=pd.read_pickle(R16+'W.pkl');E=cuts();sg=lambda z:1/(1+np.exp(-z));lg=lambda p:np.log(p/(1-p))
ES=[(1.5778e9,1.704e9,'2020-23'),(1.704e9,9e18,'2024+')];WK=(A.t//(7*86400)).values;Y=A.y.values.astype(float)
def wts(tr): w=1/tr.groupby('d').y.transform('size').values;return w/w.mean()
def LIN(tr,te,f,C,w,y=None):
    med=tr[f].median();return make_pipeline(StandardScaler(),LogisticRegression(C=C,max_iter=300)).fit(prep(tr[f].fillna(med)).fillna(0),tr.y if y is None else y,logisticregression__sample_weight=w).predict_proba(prep(te[f].fillna(med)).fillna(0))[:,1]
def GBM(tr,te,f,w,y=None,seed=1,**k):
    p=dict(n_estimators=250,learning_rate=.03,num_leaves=8,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1,random_state=seed);p.update(k)
    return lgb.LGBMClassifier(**p).fit(tr[f].values,tr.y if y is None else y,sample_weight=w).predict_proba(te[f].values)[:,1]
def ens(tr,te,ex,ex8=None,w=None,**k):
    w=wts(tr) if w is None else w;f=list(dict.fromkeys(FS_+ex));return (LIN(tr,te,OLD8+(ex8 or []),.01,w)+LIN(tr,te,f,.003,w)+GBM(tr,te,f,w,**k))/3
def run(V,procs=4,qs=range(14)):
    global VV;VV=V
    J=[(q,n) for n in V for q in qs];o={n:np.full(len(A),np.nan) for n in V}
    with mp.get_context('fork').Pool(procs) as ex:
        for q,n,ix,p in ex.imap_unordered(_j,J): o[n][ix]=p
    return o
def _j(a):
    q,n=a;tr=A[A.t<E[q]-80*3600];ix=np.flatnonzero((A.t.values>=E[q])&(A.t.values<E[q+1]));return q,n,ix,VV[n](tr,A.iloc[ix])
def ll(p): p=np.clip(p,1e-4,1-1e-4);return -(Y*np.log(p)+(1-Y)*np.log(1-p))
W_=(1/A.groupby('d').y.transform('size')).values # profondeurs à poids égal
def rep(o,base,zone=.65):
    b=o[base];print(f'{"":30s}'+' | '.join(f'{n+z:^38s}' for _,_,n in ES for z in(' tout',' zone')))
    for n,p in o.items():
        r=f'{n[:30]:30s}'
        for lo,hi,_ in ES:
            for z in(0,1):
                m=(A.t.values>=lo)&(A.t.values<hi)&~np.isnan(b)&~np.isnan(p);m&=(np.maximum(b,p)>=zone) if z else True
                d=(ll(b)-ll(p))[m]*1e4;k=pd.Series(d).groupby(WK[m]).sum();t=k.sum()/np.sqrt((k**2).sum()) if n!=base else 0
                r+=f' | auc {auc(Y[m],b[m]):.3f}→{auc(Y[m],p[m]):.3f} gain {d.mean():+5.0f} t{t:+5.1f}'
        print(r,flush=True)
if __name__=='__main__':
    t0=time.time();S,V,M,F5=[G_[k] for k in('saison','agitation','marché','5min')];K=['fv','zt','dz','pt']
    o=run({'app':lambda a,b:ens(a,b,[]),'saison':lambda a,b:ens(a,b,S),'agitation':lambda a,b:ens(a,b,V),'agit+8':lambda a,b:ens(a,b,V,K),'saison+agit+8':lambda a,b:ens(a,b,S+V,K),'marché':lambda a,b:ens(a,b,M),'5min':lambda a,b:ens(a,b,F5),'tout+8':lambda a,b:ens(a,b,S+V+M+F5,K)})
    o['p appli']=A.p.where(~np.isnan(o['app'])).values.astype(float);rep(o,'app');pd.to_pickle(o,R16+'w1.pkl');print(round(time.time()-t0),'s')
