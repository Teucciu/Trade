# le trait du milieu avec les mesures de l'app ; un seul modèle pour les 6 heures (h = une mesure) ; 4 départs par heure pour apprendre, 1 par heure pour juger
import numpy as np,pandas as pd,lightgbm as lgb,warnings,sys;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor
from sklearn.metrics import roc_auc_score as auc
d=pd.read_pickle('d3.pkl');b=pd.read_pickle('d3h.pkl');yr=pd.to_datetime(b.t,unit='s').dt.year.values;num=lambda *p:[c for c in d if any(c.startswith(q) and c[len(q):].isdigit() for q in p)]
MO=num('m','o','q','v');CT=num('m','q')+[c for c in num('o')];rng=np.random.default_rng(1);hz=rng.integers(1,7,len(d))
FS={'tout':MO+num('pk','rv','ph','se','sp')+['hs','hc','we','eth'],'élans':num('m','o','q'),'son élan':num('m','q')}
Yd=d[[f'y{j}' for j in range(1,7)]].values/100;Yb=b[[f'y{j}' for j in range(1,7)]].values/100;sd=np.exp(d.pk288.values)*np.sqrt(hz);yd=Yd[np.arange(len(d)),hz-1];Z=np.clip(yd/sd,-6,6);td=d.t.values
PB=dict(learning_rate=.03,num_leaves=8,min_data_in_leaf=5000,feature_fraction=.35,bagging_fraction=.5,bagging_freq=1,lambda_l2=50,verbose=-1,num_threads=1,seed=1)
def job(a):
    nm,ob,y=a;c=pd.Timestamp(f'{y}-01-01').timestamp();tr=td<c-7*3600;te=yr==y;F=FS[nm];X=np.column_stack([d[F].values,hz]).astype(np.float32)[tr];B=b.loc[te,F].values;n=len(B);XB=np.vstack([np.column_stack([B,np.full(n,j)]) for j in range(1,7)]).astype(np.float32)
    if ob=='signe':
        m=lgb.train(PB|dict(objective='binary'),lgb.Dataset(X,(Z[tr]>0)*1),200);z=m.predict(X,raw_score=True);G=np.arange(0,.61,.05);k=G[np.argmin([np.abs(Z[tr]-g*z).mean() for g in G])];P=k*m.predict(XB,raw_score=True)
    else:P=lgb.train(PB|dict(objective='regression_l1'),lgb.Dataset(X,Z[tr]),200).predict(XB)
    return (nm,ob),np.flatnonzero(te),P.reshape(6,n).T
if __name__=='__main__':
    R={};C=[(n,o) for n in FS for o in('signe','L1')]
    with ProcessPoolExecutor(4) as e:
        for k,ix,P in e.map(job,[c+(y,) for c in C for y in range(2022,2027)]):R.setdefault(k,np.full((len(b),6),np.nan))[ix]=P
    pd.to_pickle(R,'m1.pkl');S=np.exp(b.pk288.values)[:,None]*np.sqrt(np.arange(1,7));ok=yr>=2022
    for k in C:
        o=[]
        for j in(0,1,2,3,4,5):
            Y=Yb[ok,j];p=R[k][ok,j];M=p*S[ok,j];big=np.abs(p)>=np.quantile(np.abs(p),.8);g=(p>0)==(Y>0);o.append(f'{j+1}h {100*(np.abs(Y-M).mean()/np.abs(Y).mean()-1):+.2f}% AUC {auc(Y>0,p):.3f} {100*g.mean():.1f}/{100*g[big].mean():.1f}')
        print(' '.join(k),'|',' | '.join(o),'| par an 3h',' '.join(f'{100*(np.abs(Yb-R[k]*S)[yr==y,2].mean()/np.abs(Yb[yr==y,2]).mean()-1):+.2f}' for y in range(2022,2027)),flush=True)
