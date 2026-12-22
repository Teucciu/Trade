# Série horaire du mélange final : lin (8 variables + fv, zt, dz), arbres à coupes aléatoires (LightGBM extra_trees), forêt ExtraTrees
import sys;from w6 import *;import t12;from t12 import depth,GR;from sklearn.ensemble import ExtraTreesClassifier
F1=list(dict.fromkeys(FS_+B5));L8=OLD8+K
def fit(tr,h,nt=60,leaf=800,seed=1):
    w=recw(tr,h) if h else wts(tr);med=tr[F1].median();m8=tr[L8].median()
    l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(tr[L8].fillna(m8)),tr.y,logisticregression__sample_weight=w)
    X=tr[F1].fillna(med).values.astype('float32');g=lgb.LGBMClassifier(extra_trees=True,n_estimators=250,learning_rate=.03,num_leaves=12,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.15,reg_lambda=30,verbose=-1,n_jobs=1,random_state=seed).fit(X,tr.y,sample_weight=w)
    e=ExtraTreesClassifier(nt,min_samples_leaf=leaf,max_features=.35,n_jobs=1,random_state=seed).fit(X,tr.y.astype(int),sample_weight=w);return l,g,e,med,m8
def pred(M,x,parts=False):
    l,g,e,med,m8=M;X=x[F1].fillna(med).values.astype('float32');p=[l.predict_proba(prep(x[L8].fillna(m8)))[:,1],g.predict_proba(X)[:,1],e.predict_proba(X)[:,1]];return p if parts else sum(p)/3
def XTs():
    for s in('BTC','ETH'): XT[s]=ext2(s)[0]
XT={}
def job(a):
    q,nm=a;h,nt,leaf,seed=C[nm];M=fit(A[A.t<E[q]-80*3600],h,nt,leaf,seed);out={}
    for s in('BTC','ETH'):
        t=O[s]['d'].time.values;z=np.flatnonzero((t>=E[q])&(t<E[q+1]));r=np.empty((len(z),len(GR)))
        for k,d in enumerate(GR): x=pd.concat([depth(FULL[s].iloc[z],d),XT[s].iloc[z]],axis=1);x['dz']=d/x.sg;r[:,k]=pred(M,x)
        out[s]=(z,r)
    return out
C={'F0':(0,60,800,1),'F4':(4,60,800,1),'F4b':(4,60,800,2),'F0t30':(0,30,800,1)}
if __name__=='__main__':
    data();XTs();nm=sys.argv[1];P={s:np.full((len(O[s]['d']),len(GR)),np.nan) for s in FULL}
    with mp.get_context('fork').Pool(int(sys.argv[2])) as ex:
        for o in ex.imap_unordered(job,[(q,nm) for q in range(14)]):
            for s,(z,r) in o.items(): P[s][z]=r
    pd.to_pickle((P,),R16+f'P_{nm}.pkl');print(nm,'ok')
