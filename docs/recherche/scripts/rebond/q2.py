# modèle walk-forward « rebond rapide » : prédit réussite et gain net (TP 1,5 %, 48 h max), évalué hors échantillon
import numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
from q1 import O,P,out; import lightgbm as lgb
from sklearn.linear_model import LogisticRegression; from sklearn.preprocessing import StandardScaler; from sklearn.metrics import roc_auc_score
K=[(.015,48,0),(.02,72,0)]
def feats(s):
    F=O[s]['F'].copy(); o,h,l,c=[pd.Series(x) for x in P(s)]
    v=O[s]['d'].volume.astype(float)
    F['dip24']=(c/h.rolling(24).max()-1)*100; F['dip72']=(c/h.rolling(72).max()-1)*100; F['dip7']=(c/h.rolling(168).max()-1)*100
    F['up24']=(c/l.rolling(24).min()-1)*100; F['up6']=(c/l.rolling(6).min()-1)*100; F['vol6']=((h-l)/c).rolling(6).mean()*100; F['v6']=v.rolling(6).sum()/v.rolling(720).mean()/6
    F['tb6']=(O[s]['d'].tb.rolling(6).sum()/v.rolling(6).sum()-.5)*100
    return F
if __name__=='__main__':
    drop=['asiaLo','asiaHi','hi24p','pdl','pdh','pwl','dayopen']
    X=[];
    for s in O:
        F=feats(s).drop(columns=drop); F['s']=int(s=='ETH'); t=O[s]['d'].time.values; F['t']=t
        for a,k in zip('AB',K): r,hit,_=out(*P(s),*k); F['r'+a]=r; F['h'+a]=hit
        F['i']=np.arange(len(F)); X.append(F)
    D=pd.concat(X,ignore_index=True).replace([np.inf,-np.inf],np.nan); D=D[D.rB.notna()&D.rA.notna()&D.tr200.notna()]
    col=[c for c in D if c not in('rA','hA','rB','hB','t','s','i')]
    S=['dip24','dip72','roc4','roc24','vol24','vol6','vold','v6','up6','up24','rsi1h','rsi4h','rsid','tr200','btc50','clv7','tight20','dd30']
    for z in('p_log','p_lgb','e_lgb'): D[z]=np.nan
    from concurrent.futures import ThreadPoolExecutor
    edges=[pd.Timestamp(f'{y}-{m}-01').timestamp() for y in range(2020,2027) for m in('01','07')]+[9e18]
    def fold(a,b):
        tr=D[(D.t<a-4*86400)&(D.i%3==0)]; te=D[(D.t>=a)&(D.t<b)]
        if not len(te): return None
        med=tr[S].median(); sc=StandardScaler().fit(tr[S].fillna(med)); L=LogisticRegression(C=.05,max_iter=500).fit(sc.transform(tr[S].fillna(med)),tr.hA)
        kw=dict(n_estimators=250,learning_rate=.03,num_leaves=12,min_child_samples=600,subsample=.7,subsample_freq=1,colsample_bytree=.4,reg_lambda=20,verbose=-1,n_jobs=2)
        g=lgb.LGBMClassifier(**kw).fit(tr[col],tr.hA); e=lgb.LGBMRegressor(**kw).fit(tr[col],tr.rA.clip(-.08,.02))
        return te.index,L.predict_proba(sc.transform(te[S].fillna(med)))[:,1],g.predict_proba(te[col])[:,1],e.predict(te[col])
    with ThreadPoolExecutor(2) as ex:
        for q in ex.map(lambda z:fold(*z),zip(edges[:-1],edges[1:])):
            if q: D.loc[q[0],['p_log','p_lgb','e_lgb']]=np.c_[q[1:]]
    T=D[D.p_log.notna()]; yr=pd.to_datetime(T.t,unit='s').dt.year
    for z in('p_log','p_lgb','e_lgb'):
        print('\n',z,'AUC',round(roc_auc_score(T.hA,T[z]),3))
        for lo,hi in((0,.5),(.5,.8),(.8,.9),(.9,.95),(.95,.98),(.98,.99),(.99,1)):
            m=(T[z]>=T[z].quantile(lo))&(T[z]<=T[z].quantile(hi)); g=T[m]
            print(f'  q{lo:.2f}-{hi:.2f} prédit {g[z].mean():.3f} réussite {100*g.hA.mean():.0f}% gain {100*g.rA.mean():+.2f}% (2%/72h {100*g.rB.mean():+.2f}%) | par an', ' '.join(f'{y%100}:{100*g.rA[yr[m]==y].mean():+.2f}({(yr[m]==y).sum()})' for y in range(2020,2027)))
    D[['t','s','i','p_log','p_lgb','e_lgb','rA','hA','rB','hB']].to_pickle('data/q2.pkl')
