# Modèle v24 final : 56 variables, longues fenêtres tirées des bougies jour ; export pour l'app ; argent, calibration, hasard
import json,sys; import t2,t6; from t6 import *; import t4
from t4 import lev,allw,X
FS_=KEEP+EX+['btc50','btc72','rel72','tight20','rng60','pos60','volr7','eth'];LOGS=['vol24','vold','volr24'];SEED=1
def redef():
    for s in FULL:
        d=O[s]['d'];o,h,l,c,v=[d[k].astype(float).values for k in('open','high','low','close','volume')];day=d.time.values//86400;g=O[s]['D'];on=lambda q:pd.Series(q.shift(1).reindex(day).values)
        H=np.fmax(pd.Series(h).rolling(720).max().values,on(g.high.rolling(60).max()).values);L=np.fmin(pd.Series(l).rolling(720).min().values,on(g.low.rolling(60).min()).values)
        r20=(g.high.rolling(20).max()/g.low.rolling(20).min()-1)*100;F=pd.DataFrame(dict(rng60=(H/L-1)*100,pos60=(c-L)/(H-L)));F['tight20']=(pd.Series(h).rolling(480).max()/pd.Series(l).rolling(480).min()-1)*100/on(r20.rolling(180).median());F['volr7']=pd.Series(v).rolling(168).mean()/(on(g.volume.rolling(90).sum())/2160)
        for k in F: FULL[s][k]=F[k].shift(1).values
def rows12(step=3):
    A=[]
    for s in('BTC','ETH'):
        a=[O[s]['d'][k].values.astype(float) for k in('open','high','low','close')];t=O[s]['d'].time.values;ix=np.arange(5000,len(t),step);Y,R=touch(*a,ix,GR,G,72,6);Z=FULL[s].iloc[ix]
        for q,d in enumerate(GR): m=~np.isnan(Y[:,q]);x=depth(Z[m],d);x['y']=Y[m,q];x['r']=R[m,q];x['t']=t[ix[m]];x['sy']=s;A.append(x)
    return pd.concat(A,ignore_index=True)
def train(q):
    A=TR[6];E=cuts();end=E[q] if q<14 else 9e18;tr=A[A.t<end-80*3600];w=1/tr.groupby('d').y.transform('size');w/=w.mean()
    g=lgb.LGBMClassifier(n_estimators=250,learning_rate=.03,num_leaves=8,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1,random_state=SEED).fit(tr[FS_],tr.y,sample_weight=w)
    def L(f,C):
        m=make_pipeline(StandardScaler(),LogisticRegression(C=C,max_iter=300)).fit(prep(tr[f].fillna(tr[f].median())),tr.y,logisticregression__sample_weight=w);s,l=m[0],m[1];k=l.coef_[0]/s.scale_;return [float(f'{x:.5g}') for x in [float(l.intercept_[0]-(k*s.mean_).sum())]+list(k)]
    def walk(n):
        if 'leaf_value' in n: return [float(f"{n['leaf_value']:.4g}")]
        l,r=walk(n['left_child']),walk(n['right_child']);return [n['split_feature'],float(f"{n['threshold']:.5g}"),len(l)]+l+r
    return dict(from_=int(E[q]) if q<14 else int(A.t.max()//86400*86400+86400*5),a=L(OLD8,.01),b=L(FS_,.003),t=[walk(t['tree_structure']) for t in g.booster_.dump_model()['tree_info']])
def pred(M,Zd):
    Zp=prep(Zd);sg=lambda z:1/(1+np.exp(-z));p1=sg(M['a'][0]+Zp[OLD8].values@np.array(M['a'][1:]));p2=sg(M['b'][0]+Zp[FS_].values@np.array(M['b'][1:]));V=Zd[FS_].values;s=np.zeros(len(V))
    def go(n,ix):
        if len(ix)==0: return
        if len(n)==1: s[ix]+=n[0];return
        m=V[ix,n[0]]<=n[1];k=n[2];go(n[3:3+k],ix[m]);go(n[3+k:],ix[~m])
    for t in M['t']: go(t,np.arange(len(V)))
    return (p1+p2+sg(s))/3
def serie(a):
    q,M,s=a;E=cuts();t=O[s]['d'].time.values;z=np.where((t>=E[q])&(t<E[q+1]))[0];return s,z,np.column_stack([pred(M,depth(FULL[s].iloc[z],d)) for d in GR])
def perm(a):
    q,T0,e_=a;lv={}
    for s in X: k=np.searchsorted(X[s]['t'],pd.Timestamp(T0).timestamp());e=e_[s].copy();e[k:]=np.roll(e[k:],q);lv[s]=e*X[s]['open']
    r=np.vstack(allw(lv,T0))[:,0];return r.mean(),(r<0).mean()*100,np.quantile(r,.05)
def sh(a):
    import io,contextlib;th,P=a;b=io.StringIO();L={s:lev((GR,P),s,th) for s in X}
    with contextlib.redirect_stdout(b): t4.show(f'v24 {th}',{s:L[s][0] for s in X},{s:L[s][1] for s in X})
    return b.getvalue().strip()
if __name__=='__main__':
    init();redef();TR[6]=rows12()
    with ProcessPoolExecutor(4) as ex: MS=list(ex.map(train,range(15)))
    ref={k:float(f'{v:.5g}') for k,v in pd.concat([FULL[s][O[s]['d'].time.values>1.6725e9] for s in FULL])[[f for f in FS_ if f not in EX]].median().items()}
    json.dump(dict(fs=FS_,gr=GR.tolist(),ref=ref,m=MS),open('data/v24.json','w'),separators=(',',':'));P={s:np.full((len(O[s]['d']),len(GR)),np.nan) for s in FULL}
    with ProcessPoolExecutor(4) as ex:
        for s,z,p in ex.map(serie,[(q,MS[q],s) for q in range(14) for s in FULL]): P[s][z]=p
    pickle.dump((P,{s:FULL[s][[f for f in FS_ if f not in EX]] for s in FULL}),open('data/v24P.pkl','wb'));A=TR[6];R=[]
    for s in FULL: B=A[A.sy==s];i=np.searchsorted(O[s]['d'].time.values,B.t.values);R.append(pd.DataFrame(dict(p=P[s][i,np.searchsorted(GR,B.d.values)],y=B.y.values,r=B.r.values,t=B.t.values)))
    R=pd.concat(R).dropna();z=R.t>1.704e9;print('AUC',round(auc(R.y[~z],R.p[~z]),3),round(auc(R.y[z],R.p[z]),3))
    for lo,hi in((.5,.6),(.6,.7),(.7,.75),(.75,.8),(.8,.85),(.85,1)): q=R[(R.p>=lo)&(R.p<hi)];y=q[q.t>1.704e9];print(f'  {lo:.2f}-{hi:.2f} n {len(q)} réel {100*q.y.mean():.0f}% gain {100*q.r.mean():+.2f} | 2024+ n {len(y)} {100*y.y.mean():.0f}% {100*y.r.mean():+.2f}')
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(sh,[(th,P) for th in(.74,.75,.76,.77,.78,.8)]): print(r,flush=True)
        rng=np.random.default_rng(7);N=len(X['BTC']['t']);TH=.77;e_={s:lev((GR,P),s,TH)[0]/X[s]['open'] for s in X}
        for T0 in('2020-07-01','2024-01-01'):
            m=N-np.searchsorted(X['BTC']['t'],pd.Timestamp(T0).timestamp());H=np.array(list(ex.map(perm,[(0,T0,e_)]+[(int(q),T0,e_) for q in rng.integers(720,m-720,200)],chunksize=10)))
            a,h=H[0],H[1:];print(f'hasard {T0[:4]} : moy {a[0]:+.0f} vs {np.median(h[:,0]):+.0f} p={(h[:,0]>=a[0]).mean():.3f} | <0 {a[1]:.0f}% vs {np.median(h[:,1]):.0f}% p={(h[:,1]<=a[1]).mean():.3f} | p5 {a[2]:+.0f} vs {np.median(h[:,2]):+.0f} p={(h[:,2]>=a[2]).mean():.3f}')
