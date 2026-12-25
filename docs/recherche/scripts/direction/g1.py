# monter ou descendre : arbres et régression, appris sur le passé, année par année 2020-2026, 8 horizons ; BTC et ETH ensemble
import sys,os,numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression;from sklearn.metrics import roc_auc_score as auc
from concurrent.futures import ProcessPoolExecutor
HZ=[1,4,12,24,72,168,336,720];SY=('BTC','ETH')
X=pd.concat([pd.read_pickle(f'X-{s}.pkl') for s in SY]);Y=pd.concat([pd.read_pickle(f'Y-{s}.pkl') for s in SY]);t=X.index.values;eth=np.r_[np.zeros(len(X)//2),np.ones(len(X)//2)].astype(np.float32);cols=list(X.columns);X=np.column_stack([X.values,eth]);cols.append('eth');Y=Y.values
yr=pd.to_datetime(t,unit='s').year.values
def job(a):
    j,y0=a;H=HZ[j];y=Y[:,j];ok=np.isfinite(y);cut=pd.Timestamp(f'{y0}-01-01').timestamp();tr=np.flatnonzero(ok&(t<cut-(H+2)*3600));te=np.flatnonzero(ok&(yr==y0));st=max(1,min(6,H//4));tr=tr[(t[tr]//3600)%st==0];lab=(y[tr]>0).astype(int);sd=np.nanstd(y[tr]);w=np.clip(np.abs(y[tr])/sd,.1,3)
    ps=[]
    for sd_ in range(2):
        m=lgb.LGBMClassifier(n_estimators=250,learning_rate=.02,num_leaves=8,min_child_samples=max(200,len(tr)//100),subsample=.5,subsample_freq=1,colsample_bytree=.2,reg_lambda=50,n_jobs=1,verbose=-1,random_state=sd_).fit(X[tr],lab,sample_weight=w);ps.append(m.predict_proba(X[te])[:,1])
    med=np.nanmedian(X[tr],0);mu=np.nanmean(X[tr],0);s=np.nanstd(X[tr],0)+1e-6;z=lambda q:np.clip(np.nan_to_num((np.where(np.isnan(q),mu,q)-mu)/s),-4,4);l=LogisticRegression(C=2e-4,max_iter=300).fit(z(X[tr]),lab,sample_weight=w);pl=l.predict_proba(z(X[te]))[:,1]
    return j,te,np.mean(ps,0),pl
if __name__=='__main__':
    P=np.full((len(t),len(HZ),2),np.nan,np.float32)
    with ProcessPoolExecutor(4) as e:
        for j,te,a,b in e.map(job,[(j,y) for j in map(int,sys.argv[1].split(',')) for y in range(2020,2027)]):P[te,j,0]=a;P[te,j,1]=b
    np.save(f'P1-{sys.argv[1]}.npy',P)
