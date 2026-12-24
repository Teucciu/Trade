# banc commun : correction de l'app par une famille, réapprise chaque semestre sur le passé
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *;import pickle
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]];GR2={}
CF=[dict(num_leaves=3,learning_rate=.02,min_data_in_leaf=1500),dict(num_leaves=5,learning_rate=.015,min_data_in_leaf=800),dict(num_leaves=8,learning_rate=.01,min_data_in_leaf=1200)]
def load_(tag):
    for c,m in(('BTC',~eth),('ETH',eth)):
        T,O=pickle.load(open(f'../r25/{tag}-{c}.pkl','rb'));i=np.searchsorted(T,t[m]-3600);i=np.minimum(i,len(T)-1);good=T[i]==t[m]-3600   # dernière bougie terminée
        for g,X in O.items():
            z=X[i].copy();z[~good]=np.nan;GR2.setdefault(g,np.full((len(t),X.shape[1]),np.nan))[m]=z
def go3(a):
    g,q=a;X=GR2[g];tr=np.isfinite(app)&(t<E[q]-80*3600);te=np.isfinite(app)&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_].astype(np.float32);p=0
    for sd,c in enumerate(CF):p=p+lgb.train(P|c|dict(seed=sd,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,p
def report(R,k=.5):
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));sg=lambda z:1/(1+np.exp(-z));yr=pd.to_datetime(t,unit='s').year.values;wk=np.unique(t//(14*86400),return_inverse=True)[1];rb=np.random.default_rng(0);K_=wk.max()+1
    print('gain sur L APP (e-4), 50 % de la correction (t) | autant d achats qu à 80 % : écart de réussite   2021-23 || 2024-26 | par année')
    for g in R:
        o=[];z0=ll(app)-ll(sg(lo_+k*R[g]));q=sg(lo_+k*R[g])
        for m in((t>=E[1])&(t<1704067200),t>=1704067200):
            s0=m&(app>=.8);c=np.sort(q[m])[-s0.sum()];s1=m&(q>=c);n0,n1,h0,h1_=[np.bincount(wk[x],w,K_) for x,w in((s0,None),(s1,None),(s0,y[s0]),(s1,y[s1]))];bs=[]
            for _ in range(200):i=rb.integers(0,K_,K_);bs.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
            o.append(f'{1e4*z0[m].mean():+6.1f} ({z0[m].mean()/se(z0[m],t[m]):+.1f}) | {100*(y[s1].mean()-y[s0].mean()):+.2f} ±{2*np.std(bs):.2f}')
        print(f'  {g:42s}',' || '.join(o),'|',' '.join(f'{1e4*np.nanmean(z0[(yr==a)&(t>=E[1])]):+4.0f}' for a in range(2021,2027)),flush=True)
def run(names,w=4):
    R={g:np.full(len(t),np.nan) for g in names}
    with ProcessPoolExecutor(w) as e:
        for g,te,p in e.map(go3,[(g,q) for g in names for q in range(1,len(E)-1)]):R[g][te]=p
    return R
