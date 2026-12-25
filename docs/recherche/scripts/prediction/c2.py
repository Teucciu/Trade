# sens des 1, 3, 6 h : probabilité de monter ; quelles mesures, quel délai, quelle méthode
import numpy as np,pandas as pd,lightgbm as lgb,warnings,sys;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from concurrent.futures import ProcessPoolExecutor
from sklearn.metrics import roc_auc_score as auc
d=pd.read_pickle('d1.pkl');yr=pd.to_datetime(d.t,unit='s').dt.year.values;t=d.t.values;sg=np.exp(d.pk288.values)*100
g=lambda *p:[c for c in d if any(c.startswith(q) and c[len(q):].isdigit() for q in p)];CL=['hs','hc','we']
S={'tout':g('m','o','q','v','pk','rv','se','sp')+CL+['eth'],'son élan':g('m'),'élan de l autre':g('o'),'place dans le range':g('q'),'volume':g('v'),'agitation':g('pk','rv'),'horloge':g('se','sp')+CL,'élans + range':g('m','o','q'),'sans agitation':g('m','o','q','v')+CL}
PB=dict(objective='binary',learning_rate=.02,num_leaves=6,min_data_in_leaf=1500,feature_fraction=.3,bagging_fraction=.5,bagging_freq=1,lambda_l2=50,verbose=-1,num_threads=1)
def job(a):
    nm,m,y,j=a;c=pd.Timestamp(f'{y}-01-01').timestamp();tr=t<c-7*3600;te=yr==y;X=d[S[nm]].values.astype(np.float32);u=(d[f'y{j}'].values>0)*1
    if m=='logit':p=make_pipeline(StandardScaler(),LogisticRegression(C=.001,max_iter=300)).fit(X[tr],u[tr]).predict_proba(X[te])[:,1]
    else:p=np.mean([lgb.train(PB|dict(seed=s),lgb.Dataset(X[tr],u[tr]),150).predict(X[te]) for s in range(2)],0)
    return (nm,m,j),np.flatnonzero(te),p
if __name__=='__main__':
    CF=[(n,m) for n in S for m in(('arbres','logit') if n in('tout','sans agitation','élans + range') else('arbres',))];R={}
    with ProcessPoolExecutor(4) as e:
        for k,ix,p in e.map(job,[(n,m,y,j) for n,m in CF for y in range(2022,2027) for j in(1,3,6)]):R.setdefault(k,np.full(len(d),np.nan))[ix]=p
    pd.to_pickle(R,'c2.pkl')
    for n,m in CF:
        o=[]
        for j in(1,3,6):
            p=R[(n,m,j)];ok=np.isfinite(p);u=d[f'y{j}'].values>0;k=ok&(np.abs(p-np.nanmedian(p))>=np.nanquantile(np.abs(p-np.nanmedian(p)),.8));o.append(f'{j} h AUC {auc(u[ok],p[ok]):.3f} ({" ".join(f"{auc(u[yr==a],p[yr==a]):.3f}" for a in range(2022,2027))}) nets {100*((p>.5)==u)[k].mean():.1f}')
        print(f'{n:22s}{m:7s}',' | '.join(o))
