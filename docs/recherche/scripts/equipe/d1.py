# version faisable dans l'app : prix et volume seulement, 30 jours de bougies 1 h ; mêmes contrôles
import sys;exec(open('a1.py').read().split("yr=pd.to_datetime")[0])
yr=pd.to_datetime(D.t,unit='s').dt.year.values;t=D.t.values
WI=(1440,2160,4320)
SC=['a_v','a_v3','a_v6','a_v24','a_max24','a_dir','a_n3','a_up3','wick','jump','vol3','vol6','vol24','vol72']
GR=[f'r{w}' for w in(1,2,3,4,6,8,12,24,48,72,120,168,336,720)]+[f'pos{w}' for w in(3,4,6,8,12,24,48,72,120,168,336,720)]+[f'eff{w}' for w in(12,24,72,168,720)]+[f'vwr{w}' for w in(12,24,72,168,720)]+['v3','v6','v24','v72','v720','rsi14','rsi56','s0','sk24','sk72','sk168','ac24','ac72','ac168']
XA={'scanner':SC,'graphique':GR,'deux':SC+GR,'x_scanner':SC+['a_buy','buy3','buy6','buy24','ts','a_n','a_n24']}
XA={k:D[v+['eth']].values.astype(np.float32) for k,v in XA.items()}
CF={'base':dict(num_leaves=8,learning_rate=.025,n_estimators=160,colsample_bytree=.4),'souches':dict(num_leaves=4,learning_rate=.04,n_estimators=200,colsample_bytree=.4)}
def fit(a):
    f,y0,g,cf=a;cut=pd.Timestamp(f'{y0}-01-01').timestamp();y=D.Y1.values;ok=np.isin(y,(1,-1));y=(y==1).astype(int);tr=np.flatnonzero(ok&(t<cut-80*3600)&((t//3600)%5==0));te=np.flatnonzero(yr==y0);X=XA[f];P=0
    for sd in range(3):P=P+lgb.LGBMClassifier(min_child_samples=max(150,len(tr)//80),subsample=.5,subsample_freq=1,reg_lambda=50,n_jobs=1,verbose=-1,random_state=20+sd,**CF[cf]).fit(X[tr],y[tr]).predict_proba(X[te])[:,1]/3
    return a,te,P
if __name__=='__main__':
    J=[(f,'Y1',c) for c in CF for f in XA];P={j:np.full(len(D),np.nan) for j in J}
    with ProcessPoolExecutor(4) as e:
        for a,te,p in e.map(fit,[(f,y,g,c) for y in range(2026,2019,-1) for f,g,c in J]):P[a[0],a[2],a[3]][te]=p
    O=pd.DataFrame({'|'.join(k):v for k,v in P.items()})
    for c in('t','eth','Y1','Y2','Y24'):O[c]=D[c].values
    O.to_pickle('d1.pkl')
