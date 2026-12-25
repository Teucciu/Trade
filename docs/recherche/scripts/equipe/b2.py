# solidité : autres réglages d'arbres, autres distances, régression simple ; scanner et graphique séparés puis moyenne des rangs
import sys;sys.argv=['x'];exec(open('a1.py').read().split("yr=pd.to_datetime")[0])
import json;yr=pd.to_datetime(D.t,unit='s').dt.year.values;t=D.t.values
from sklearn.linear_model import LogisticRegression
# distances 3 %, 4 % et 1,5 % : premier touché en 7 jours
for g,u,h in(('B15',.015,72),('B3',.03,168),('B4',.04,240)):
    c=np.zeros(len(D),np.int8)
    for e,s in enumerate(SY):
        d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time');d=d.reindex(np.arange(d.index[0],d.index[-1]+1,3600)).ffill();o=d.open.shift(-1).values;H=d.high.values;Lo=d.low.values;n=len(o);f=np.zeros(n,np.int8)
        for k in range(1,h+1):
            i=np.arange(n-k);a=H[i+k]>=o[i]*(1+u+.002);b=Lo[i+k]<=o[i]*(1-u);f[i]=np.where(f[i]==0,np.where(a&~b,1,np.where(b&~a,-1,np.where(a&b,2,0))),f[i])
        j=np.flatnonzero(D.eth==e);c[j]=f[np.searchsorted(d.index.values,t[j])]
    D[g]=c
CF={'base':dict(num_leaves=8,learning_rate=.025,n_estimators=160,colsample_bytree=.4),'profond':dict(num_leaves=20,learning_rate=.02,n_estimators=200,colsample_bytree=.3),'souches':dict(num_leaves=3,learning_rate=.04,n_estimators=250,colsample_bytree=.4)}
XA={f:D[FAM[f]+['eth']].values.astype(np.float32) for f in('scanner','graphique')};XA['deux']=D[FAM['scanner']+FAM['graphique']+['eth']].values.astype(np.float32)
def fit(a):
    f,y0,tg,cf=a;cut=pd.Timestamp(f'{y0}-01-01').timestamp();y=D[tg].values;ok=np.isin(y,(1,-1));y=(y==1).astype(int);tr=np.flatnonzero(ok&(t<cut-250*3600)&((t//3600)%5==0));te=np.flatnonzero(yr==y0);X=XA[f]
    if cf=='lin':
        mu=np.nanmean(X[tr],0);s=np.nanstd(X[tr],0)+1e-6;z=lambda q:np.clip(np.nan_to_num((q-mu)/s),-4,4);return a,te,LogisticRegression(C=3e-4,max_iter=200).fit(z(X[tr]),y[tr]).predict_proba(z(X[te]))[:,1]
    P=0
    for sd in range(3):P=P+lgb.LGBMClassifier(min_child_samples=max(150,len(tr)//80),subsample=.5,subsample_freq=1,reg_lambda=50,n_jobs=1,verbose=-1,random_state=10+sd,**CF[cf]).fit(X[tr],y[tr]).predict_proba(X[te])[:,1]/3
    return a,te,P
if __name__=='__main__':
    J=[(f,g,c) for c in('base','profond','souches','lin') for g in('Y1',) for f in XA]+[(f,g,'base') for g in('B15','B3','B4') for f in XA];P={j:np.full(len(D),np.nan) for j in J}
    with ProcessPoolExecutor(4) as e:
        for a,te,p in e.map(fit,sorted([(f,y,g,c) for f,g,c in J for y in range(2020,2027)],key=lambda x:-x[1])):P[a[0],a[2],a[3]][te]=p
    O=pd.DataFrame({'|'.join(k):v for k,v in P.items()})
    for c in('t','eth','Y1','Y2','Y24','B15','B3','B4'):O[c]=D[c].values
    O.to_pickle('b2.pkl')
