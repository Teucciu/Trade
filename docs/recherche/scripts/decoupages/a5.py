import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *
K={s:pd.DataFrame(np.load(f'../r24/k-{s}.npy')[:,1:],index=np.load(f'../r24/k-{s}.npy')[:,0].astype(np.int64),columns=list('ohlcvnb')) for s in('BTCEUR','ETHEUR','EURUSDT','BTCTRY','ETHTRY','USDTTRY','ETHBTC','BTCUSDT','ETHUSDT')}
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]];GR2={}
def put(g,m,F,q):
    X=F.shift(1).reindex(q.astype(np.int64)).values;GR2.setdefault(g,np.full((len(t),X.shape[1]),np.nan))[m]=X
CB={c:pd.DataFrame(np.load(f'../r24/c-{c}-USD.npy')[:,1:],index=np.load(f'../r24/c-{c}-USD.npy')[:,0].astype(np.int64),columns=list('lhocv')) for c in('BTC','ETH','USDT')}
def prem(c):
    u=K[c+'USDT'];k=CB[c].reindex(u.index).ffill();return (np.log(k.c/u.c)*1e4).clip(-200,200),k,u
PB=prem('BTC')[0]
for c,m in(('BTC',~eth),('ETH',eth)):
    p,k,u=prem(c);q=t[m];us=(np.log(CB['USDT'].c.reindex(u.index).ffill())*1e4).clip(-200,200);F={};G_={};H_={}
    for h in(1,6,24,72):
        F[f'e{h}']=p.rolling(h).mean();F[f'd{h}']=p.rolling(h).mean()-p.rolling(168).mean();F[f'z{h}']=(p.rolling(h).mean()-p.rolling(720).mean())/p.rolling(720).std()
        r=k.v.rolling(h).sum()/(u.v/u.c).rolling(h).sum();G_[f'part{h}']=np.log(r/(k.v.rolling(720).sum()/(u.v/u.c).rolling(720).sum()))
        H_[f'n{h}']=(p-us).rolling(h).mean();H_[f'nd{h}']=(p-us).rolling(h).mean()-(p-us).rolling(168).mean();H_[f'us{h}']=us.rolling(h).mean()
    F['btc6']=PB.rolling(6).mean()-PB.rolling(168).mean();F['chg']=p.rolling(6).mean()-p.rolling(24).mean()
    put('écart Coinbase',m,pd.DataFrame(F),q);put('part du volume Coinbase',m,pd.DataFrame(G_),q);put('écart net du dollar USDT',m,pd.DataFrame(H_),q)
r1=np.random.default_rng(4);uq=np.unique(t,return_inverse=True)[1]
GR2={'témoin A':r1.normal(size=(uq.max()+1,15))[uq],'témoin B':r1.normal(size=(uq.max()+1,15))[uq]}|GR2|{'tout Coinbase':np.hstack(list(GR2.values()))}
CF=[dict(num_leaves=3,learning_rate=.02,min_data_in_leaf=1500),dict(num_leaves=5,learning_rate=.015,min_data_in_leaf=800),dict(num_leaves=8,learning_rate=.01,min_data_in_leaf=1200)]
def go3(a):
    g,q=a;X=GR2[g];ok=np.isfinite(app)&(t>1.5805e9);tr=ok&(t<E[q]-80*3600);te=ok&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_];p=0
    for sd,c in enumerate(CF):p=p+lgb.train(P|c|dict(seed=sd,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,p
def report(R):
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));sg=lambda z:1/(1+np.exp(-z));yr=pd.to_datetime(t,unit='s').year.values;wk=np.unique(t//(14*86400),return_inverse=True)[1];rb=np.random.default_rng(0);K_=wk.max()+1
    print('gain sur L APP (e-4), 50 % de la correction | mêmes nombres d achats qu à 80 % : écart de réussite   (2021-23 || 2024-26) | par année')
    for g in R:
        o=[];z0=ll(app)-ll(sg(lo_+.5*R[g]))
        for m in((t>=E[1])&(t<1704067200),t>=1704067200):
            q=sg(lo_+.5*R[g]);s0=m&(app>=.8);c=np.sort(q[m])[-s0.sum()];s1=m&(q>=c);n0,n1,h0,h1_=[np.bincount(wk[x],w,K_) for x,w in((s0,None),(s1,None),(s0,y[s0]),(s1,y[s1]))];bs=[]
            for _ in range(300):i=rb.integers(0,K_,K_);bs.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
            o.append(f'{1e4*z0[m].mean():+6.1f} (t {z0[m].mean()/se(z0[m],t[m]):+.1f}) | {100*(y[s1].mean()-y[s0].mean()):+.2f} ±{2*np.std(bs):.2f}')
        print(f'  {g:22s}',' || '.join(o),'|',' '.join(f'{1e4*np.nanmean(z0[(yr==a)&(t>=E[1])]):+5.0f}' for a in range(2021,2027)))

z=(app>=.78)&np.isfinite(GR2['écart Coinbase'][:,7]);X=GR2['écart Coinbase'];V=GR2['part du volume Coinbase']
for nm,v in(('écart Coinbase 6 h contre 7 j',X[:,4]),('écart Coinbase 24 h contre 7 j',X[:,7]),('part du volume Coinbase 24 h',V[:,2])):
    for lb,p in(('2020-23',t<1704067200),('2024-26',t>=1704067200)):
        m=z&p&np.isfinite(v);c=np.quantile(v[m],[.2,.4,.6,.8]);k=np.digitize(v[m],c);r=100*y[m]/1
        print(f'{nm:32s} {lb} zones à 78 % et plus, du plus vendeur au plus acheteur :',' '.join(f'{r[k==i].mean():.1f}' for i in range(5)),f'(marge ±{np.mean([196*se(y[m][k==i]*1.,t[m][k==i]) for i in range(5)]):.1f})')
