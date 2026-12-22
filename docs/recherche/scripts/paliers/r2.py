import numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from sklearn.metrics import roc_auc_score as auc,log_loss
from concurrent.futures import ProcessPoolExecutor
A=pd.read_pickle('data/A.pkl').reset_index(drop=True);FUT=list(A.columns[A.columns.get_loc('fund'):A.columns.get_loc('tk24')+1]);BASE=[c for c in A.columns[:A.columns.get_loc('fund')]]
A['lp']=np.log(A.p/(1-A.p));A['ETH']=(A.sy=='ETH')*1.
SLOW=['tr50','tr200','btc50','rsid','macdD','dd30','rng20','rng60','pos60','vold','vol24','lo720','roc336','roc168','lp','d','ETH'];SLOW=[c for c in SLOW if c in A]
E=[pd.Timestamp(x).timestamp() for x in('2021-07-01','2022-01-01','2022-07-01','2023-01-01','2023-07-01','2024-01-01','2024-07-01','2025-01-01','2025-07-01','2026-01-01','2026-07-01','2026-12-31')]
SETS={'v24 seul':['lp','d'],'+slow':SLOW,'+futures':['lp','d','ETH']+FUT,'+slow+futures':SLOW+FUT,'+tout ohlcv':list(dict.fromkeys(BASE+['lp','ETH']))}
FAM={'financement':['fund','fund3','fund30','fundz'],'prime':['prem','prem6','prem24','premlo','premz'],'flux futures':['pdel6','pdel24','pdel168','ps','psd','tk24'],'positions':['oi6','oi24','oi72','oi168','oim','oidd'],'long/short':['tt','ttd','ttm','tp','tpd','tpm','ls','lsd','lsm']}
def job(a):
    H,nm,fs,kind=a;y=(A.w<=H).values.astype(int);ok=(A.left>H).values;o=np.full(len(A),np.nan)
    for q in range(len(E)-1):
        tr=ok&(A.t<E[q]-(H+8)*3600);te=ok&(A.t>=E[q])&(A.t<E[q+1])
        if te.sum()<50: continue
        if kind=='lin':
            med=A.loc[tr,fs].median();f=lambda m:A.loc[m,fs].clip(A.loc[tr,fs].quantile(.005),A.loc[tr,fs].quantile(.995),axis=1).fillna(med).fillna(0);M=make_pipeline(StandardScaler(),LogisticRegression(C=.003 if len(fs)>3 else 1,max_iter=300)).fit(f(tr),y[tr]);o[te]=M.predict_proba(f(te))[:,1]
        else:
            b=LogisticRegression().fit(A.loc[tr,['lp']],y[tr]);z=b.decision_function(A.loc[:,['lp']]);M=lgb.LGBMClassifier(n_estimators=120,learning_rate=.03,num_leaves=6,min_child_samples=1500,subsample=.6,subsample_freq=1,colsample_bytree=.4,reg_lambda=50,verbose=-1,n_jobs=1).fit(A.loc[tr,fs],y[tr],init_score=z[tr]);o[te]=1/(1+np.exp(-(z[te]+M.booster_.predict(A.loc[te,fs],raw_score=True))))
    return H,nm,kind,o
def rep(H,nm,k,o,b=None):
    y=(A.w<=H).values.astype(int);r=f'{H:4d} h {nm:18s}{k:4s}'
    for lo,hi in((E[0],E[5]),(E[5],9e18)):
        for thr in(0,.65):
            m=~np.isnan(o)&(A.t>=lo)&(A.t<hi)&(A.p>=thr);r+=f' | {"2021-23" if hi<8e18 else "2024+  "} p≥{thr}: AUC {auc(y[m],o[m]):.3f} LL {log_loss(y[m],o[m]):.4f}'
    print(r,flush=True)
if __name__=='__main__':
    J=[(H,n,f,k) for H in(72,720) for n,f in SETS.items() for k in(('lin',) if n=='v24 seul' else ('lin','gbm'))]+[(H,'+'+n,['lp','d','ETH']+f,'lin') for H in(72,720) for n,f in FAM.items()]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(job,J): rep(*r)
