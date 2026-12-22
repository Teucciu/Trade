# Zones proches : à chaque heure et pour chaque profondeur d, P(+2 % net en 72 h | prix touché dans les W h). Variables tirées des seules bougies OHLCV BTC/ETH.
import sys; from t1 import *; import t1
G=.02; GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.])
BAN={'del24','del72','del168','del720','del6','nt','absorb7','absorb1','br50','alt7','alt30','hour','dow'}
ST=[c for c in ALL if c not in BAN and not c.startswith('st') and c not in('amdL','amdH','asiaLo','asiaHi','asiaR')]
@nb.njit(cache=True)
def touch(o,h,l,c,idx,gr,g,T,W):
    m=len(idx);k=len(gr);Y=np.full((m,k),np.nan);R=np.full((m,k),np.nan);n=len(c);U=(1+g)/(1-FEE)**2
    for a in range(m):
        i=idx[a]
        if i+W+T+1>=n: continue
        for q in range(k):
            L=o[i]*(1-gr[q]/100);j=i
            while j<i+W and l[j]>L: j+=1
            if j>=i+W: continue
            y=0.
            for z in range(j+1,j+T+1):
                if h[z]>=L*U: y=1.;break
            Y[a,q]=y;R[a,q]=g if y>0 else c[j+T]/L*(1-FEE)**2-1
    return Y,R
def state(s):  # connu à l'ouverture de l'heure i
    X=D[D.s==s];Z=X[ST].shift(1).reset_index(drop=True);return Z
def depth(Z,d):  # variables vues depuis le prix visé
    Z=Z.copy();f=1-d/100;v=Z.vol24.clip(lower=.05)
    for k in('hi24p','lo6','lo72','lo168','lo720','pdl','pdh','pwl','vwap24','hi6','dd30'): Z[k]=((1+Z[k]/100)*f-1)*100
    Z['d']=d;Z['dv']=d/v;Z['repv']=-Z.hi24p/v;Z['lrep']=np.log(1+(-Z.hi24p).clip(lower=.05));Z['ldd']=np.log(d+1);Z['sousbas']=(Z.lo72<0)*1.;Z['bas72v']=(Z.lo72/v).clip(-20,20);Z['bas168v']=(Z.lo168/v).clip(-20,20);return Z
OLD8=['lrep','ldd','vol24','vold','repv','volr24','rsid','clv7']
def rows(W,T=72,step=3):
    A=[]
    for s in('BTC','ETH'):
        X=D[D.s==s];a=[O[s]['d'][k].values.astype(float) for k in('open','high','low','close')];t=X.t.values;ix=np.arange(5000,len(t),step);Y,R=touch(*a,ix,GR,G,T,W);Z=state(s).iloc[ix]
        for q,d in enumerate(GR):
            m=~np.isnan(Y[:,q]);x=depth(Z[m],d);x['y']=Y[m,q];x['r']=R[m,q];x['t']=t[ix[m]];x['sy']=s;A.append(x)
    return pd.concat(A,ignore_index=True)
TR={};FULL={}
def init():
    for s in('BTC','ETH'): FULL[s]=state(s)
def fold(a):
    nm,W,q=a;E=cuts();A=TR[W];f=OLD8 if nm=='lin8' else FS;tr=A[A.t<E[q]-(74+W)*3600];w=1/tr.groupby('d').y.transform('size');w/=w.mean();med=tr[f].median()
    if nm=='gbm': m=lgb.LGBMClassifier(n_estimators=250,learning_rate=.03,num_leaves=8,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1);g=lambda x:x[f]
    else: m=make_pipeline(StandardScaler(),LogisticRegression(C=.01 if nm=='lin8' else .003,max_iter=300));g=lambda x:prep(x[f].fillna(med))
    m.fit(g(tr),tr.y,**({'sample_weight':w} if nm=='gbm' else {'logisticregression__sample_weight':w}))
    out={}
    for s in FULL:
        t=O[s]['d'].time.values;z=np.where((t>=E[q])&(t<E[q+1]))[0]
        if len(z): out[s]=(z,np.column_stack([m.predict_proba(g(depth(FULL[s].iloc[z],d)))[:,1] for d in GR]))
    te=(A.t>=E[q])&(A.t<E[q+1]);return nm,W,out,A.index[te].values,(m.predict_proba(g(A[te]))[:,1] if te.any() else np.array([]))
if __name__=='__main__':
    Ws=[int(x) for x in sys.argv[1].split(',')];init()
    for W in Ws: TR[W]=rows(W)
    FS=[c for c in TR[Ws[0]].columns if c not in('y','r','t','sy')];print(len(FS),{W:len(TR[W]) for W in Ws},flush=True);P={};S={}
    with ProcessPoolExecutor(4) as ex:
        for nm,W,o_,ix,p in ex.map(fold,[(n,W,q) for W in Ws for n in('lin8','lin','gbm') for q in range(14)]):
            P.setdefault((nm,W),np.full(len(TR[W]),np.nan))[ix]=p
            for s,(z,pp) in o_.items(): S.setdefault((nm,W),{}).setdefault(s,np.full((len(O[s]['d']),len(GR)),np.nan))[z]=pp
    pickle.dump((GR,S),open(f'data/t2_{sys.argv[1]}.pkl','wb'))
    for W in Ws:
        A=TR[W];P['moy',W]=(P['lin8',W]+P['gbm',W])/2
        for nm in('lin8','lin','gbm','moy'):
            p=P[nm,W];ok=~np.isnan(p);a=ok&(A.t<1.704e9);b=ok&(A.t>=1.704e9);t=f'W{W} {nm:5s} AUC {auc(A.y[a],p[a]):.3f} {auc(A.y[b],p[b]):.3f}'
            for lo,hi in((.65,.7),(.7,.75),(.75,.8),(.8,.85),(.85,1)):
                for z in(a,b): m=z&(p>=lo)&(p<hi);t+=f' | {lo:.2f} {100*A.y[m].mean():3.0f}% {100*A.r[m].mean():+.2f}'
            print(t,flush=True)
