# plus d'exemples (toutes les 15 min), réglages, délai de 5 min (z), horizons ensemble
import numpy as np,pandas as pd,lightgbm as lgb,warnings,sys;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor
from sklearn.metrics import roc_auc_score as auc
d=pd.read_pickle('d2.pkl');yr=pd.to_datetime(d.t,unit='s').dt.year.values;t=d.t.values;g=lambda *p:[c for c in d if any(c.startswith(q) and c[len(q):].isdigit() for q in p)]
F=g('m','o','q','v','pk','rv','se','sp')+['hs','hc','we','eth'];X=d[F].values.astype(np.float32);hour=(np.arange(len(d))%4==0)   # jugé sur un départ par heure
PB=dict(objective='binary',learning_rate=.02,num_leaves=6,min_data_in_leaf=1500,feature_fraction=.3,bagging_fraction=.5,bagging_freq=1,lambda_l2=50,verbose=-1,num_threads=1)
C={'1 par heure':(PB,150,hour,'y'),'4 par heure':(PB|dict(min_data_in_leaf=6000),150,None,'y'),'4/h, 12 feuilles':(PB|dict(min_data_in_leaf=4000,num_leaves=12),200,None,'y'),'4/h, extra':(PB|dict(min_data_in_leaf=4000,num_leaves=16,extra_trees=True,feature_fraction=.2),300,None,'y'),'4/h, retard 5 min':(PB|dict(min_data_in_leaf=6000),150,None,'z')}
def job(a):
    n,y,j=a;pb,k,m,tg=C[n];c=pd.Timestamp(f'{y}-01-01').timestamp();tr=t<c-7*3600
    if m is not None:tr=tr&m
    te=(yr==y)&hour;u=(d[f'{tg}{j}'].values>0)*1;return (n,j),np.flatnonzero(te),lgb.train(pb,lgb.Dataset(X[tr],u[tr]),k).predict(X[te])
if __name__=='__main__':
    R={}
    with ProcessPoolExecutor(4) as e:
        for k,ix,p in e.map(job,[(n,y,j) for n in C for y in(2022,2023,2024,2025,2026) for j in(1,3,6)]):R.setdefault(k,np.full(len(d),np.nan))[ix]=p
    pd.to_pickle(R,'c3.pkl')
    for n in C:
        o=[]
        for j in(1,3,6):
            p=R[(n,j)];ok=np.isfinite(p);u=d[f'{C[n][3]}{j}'].values>0;s=np.abs(p-.5);k=ok&(s>=np.nanquantile(s,.8));o.append(f'{j} h AUC {auc(u[ok],p[ok]):.3f} ({" ".join(f"{auc(u[ok&(yr==a)],p[ok&(yr==a)]):.3f}" for a in range(2022,2027))}) bon sens {100*((p>.5)==u)[ok].mean():.1f} nets {100*((p>.5)==u)[k].mean():.1f}')
        print(f'{n:20s}',' | '.join(o),flush=True)
