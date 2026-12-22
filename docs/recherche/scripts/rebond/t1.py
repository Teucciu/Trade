# « Et si j'achète maintenant ? » : chance de +g % net en T h depuis le prix actuel, avec toutes les variables disponibles
import pickle,numpy as np,pandas as pd,numba as nb,warnings; warnings.filterwarnings('ignore')
import lightgbm as lgb; from sklearn.linear_model import LogisticRegression; from sklearn.preprocessing import StandardScaler; from sklearn.pipeline import make_pipeline; from sklearn.metrics import roc_auc_score as auc
from concurrent.futures import ProcessPoolExecutor
O=pickle.load(open('data/all.pkl','rb')); FEE=.001; GS=(.005,.01,.015,.02,.03); TS=(24,72,168)
@nb.njit(cache=True)
def out(o,h,l,c,g,T):
    n=len(c);y=np.full(n,np.nan);r=np.full(n,np.nan)
    for i in range(n-T-2):
        e=o[i+1];t=e*(1+g)/(1-FEE)**2;y[i]=0
        for j in range(i+1,i+1+T):
            if h[j]>=t: y[i]=1;break
        r[i]=g if y[i]>0 else c[i+T]/e*(1-FEE)**2-1
    return y,r
def rsi(s,n):
    x=s.diff();u=x.clip(lower=0).ewm(alpha=1/n,adjust=False).mean();v=(-x.clip(upper=0)).ewm(alpha=1/n,adjust=False).mean();return 100-100/(1+u/v)
def feats(s):
    d=O[s]['d'];F=O[s]['F'].copy();o,h,l,c,v=[d[k].astype(float) for k in('open','high','low','close','volume')]
    for k in('pdl','pdh','pwl','asiaLo','asiaHi','hi24p'): F[k]=(c/F[k]-1)*100
    F['rsi2']=rsi(c,2);F['rsi2_4h']=rsi(c,8);F['ibs']=(c-l)/(h-l).replace(0,np.nan);F['ibs24']=(c-l.rolling(24).min())/(h.rolling(24).max()-l.rolling(24).min())
    for w in(20,72,168): m=c.rolling(w).mean();F[f'bb{w}']=(c-m)/c.rolling(w).std()
    vw=(c*v).rolling(24).sum()/v.rolling(24).sum();F['vwap24']=(c/vw-1)*100
    for w in(72,168,720): F[f'lo{w}']=(c/l.rolling(w).min()-1)*100
    F['lo6']=(c/l.rolling(6).min()-1)*100;F['hi6']=(c/h.rolling(6).max()-1)*100;F['rng6']=(h.rolling(6).max()/l.rolling(6).min()-1)*100
    mean=v.rolling(168).mean();F['vspike']=v/mean;F['vspike6']=v.rolling(6).max()/mean;F['nt']=(d.nt/d.nt.rolling(168).mean())
    F['del6']=(2*d.tb-v).rolling(6).sum()/v.rolling(6).sum()*100;F['down']=(c<o).groupby((c>=o).cumsum()).cumsum();F['roc1']=c.pct_change()*100;F['roc2']=c.pct_change(2)*100
    F['low_age']=l.rolling(72).apply(lambda x:71-x.argmin(),raw=True);F['tested']=((l.rolling(168).min().shift(1)*1.01>l)*1).rolling(72).sum()
    b=O['BTC']['d'];bc=pd.Series(b.close.astype(float).values,index=b.time);bh=bc.pct_change
    if s=='ETH':
        for k in(1,4,24,72): F[f'btc{k}']=pd.Series((bc.pct_change(k)*100).reindex(d.time).values,index=d.index)-0
        F['rel72']=c.pct_change(72)*100-F.btc72
    else: 
        for k in(1,4,24,72): F[f'btc{k}']=c.pct_change(k)*100
        F['rel72']=0.
    F['eth']=1.*(s=='ETH');return F.replace([np.inf,-np.inf],np.nan).astype(float)
def data():
    R=[]
    for s in('BTC','ETH'):
        d=O[s]['d'];F=feats(s);a=[d[k].values.astype(float) for k in('open','high','low','close')]
        for g in GS:
            for T in TS: F[f'y{g}_{T}'],F[f'r{g}_{T}']=out(*a,g,T)
        F['t']=d.time;F['s']=s;F['px']=d.close.astype(float);F['i']=np.arange(len(F));R.append(F)
    return pd.concat(R,ignore_index=True)
def cuts(): return [pd.Timestamp(f'{y}-{m}-01').timestamp() for y in range(2020,2027) for m in('01','07')]+[9e18]
CORE=['hi24p','vol24','vold','volr24','rsid','clv7','tr200','roc72','roc24']
def lgbm(): return lgb.LGBMClassifier(n_estimators=220,learning_rate=.03,num_leaves=8,min_child_samples=600,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1)
def lin(): return make_pipeline(StandardScaler(),LogisticRegression(C=.003,max_iter=400))
D=None
def prep(X):
    X=X.copy()
    for k in('vol24','vold','volr24'): X[k]=np.log(X[k].clip(lower=.05))
    return X
def job(a):
    nm,key,q=a;E=cuts();T=int(key.split('_')[1]);tr=D[(D.t<E[q]-(T+2)*3600)&D['y'+key].notna()&(D.i>5000)&(D.i%3==0)];te=D[(D.t>=E[q])&(D.t<E[q+1])]
    f=ALL if nm in('gbm','linall') else CORE; tr_=tr[f].fillna(MED[f]);te_=te[f].fillna(MED[f])
    if nm in('lin','linall'): m=lin().fit(prep(tr_),tr['y'+key]);p=m.predict_proba(prep(te_))[:,1]
    else: m=lgbm().fit(tr_,tr['y'+key]);p=m.predict_proba(te_)[:,1]
    return nm,key,te.index.values,p
D=data();ALL=[c for c in D.columns if not c[:2] in('y0','r0') and c not in('t','s','i','px')];MED=D[D.t<cuts()[0]][ALL].median().fillna(0)
if __name__=='__main__':
    print(len(ALL),'variables')
    K=['0.005_24','0.01_24','0.01_72','0.015_72','0.02_72','0.02_168','0.03_168'];P={}
    J=[(nm,k,q) for nm in('lin','linall','gbm') for k in K for q in range(14)]
    with ProcessPoolExecutor(4) as ex:
        for nm,k,ix,p in ex.map(job,J): P.setdefault((nm,k),np.full(len(D),np.nan))[ix]=p
    pickle.dump(P,open('data/t1.pkl','wb'))
    for k in K:
        y,r=D['y'+k],D['r'+k];ok=y.notna()&~np.isnan(P['lin',k]);a=ok&(D.t<1.704e9);b=ok&(D.t>=1.704e9)
        print(f'\n+{float(k.split("_")[0])*100:.1f}% en {k.split("_")[1]} h : base {100*y[a].mean():.0f}% / {100*y[b].mean():.0f}% ; gain moyen {100*r[a].mean():+.2f} / {100*r[b].mean():+.2f} (2020-23 / 2024-26)')
        for nm in('lin','linall','gbm'):
            p=P[nm,k];t=f'  {nm:7s} AUC {auc(y[a],p[a]):.3f} {auc(y[b],p[b]):.3f}'
            for lo,hi in((.75,.8),(.8,.85),(.85,.9),(.9,1)):
                for z in(a,b): m=z&(p>=lo)&(p<hi);t+=f' | {lo:.2f} {100*m.sum()/z.sum():2.0f}% t. {100*y[m].mean():3.0f}% {100*r[m].mean():+.2f}' if m.sum()>50 else ' | -'
            print(t)
