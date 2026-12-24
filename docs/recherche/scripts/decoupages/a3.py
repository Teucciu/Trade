import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *
K={s:pd.DataFrame(np.load(f'../r24/k-{s}.npy')[:,1:],index=np.load(f'../r24/k-{s}.npy')[:,0].astype(np.int64),columns=list('ohlcvnb')) for s in('BTCEUR','ETHEUR','EURUSDT','BTCTRY','ETHTRY','USDTTRY','ETHBTC','BTCUSDT','ETHUSDT')}
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]];GR2={}
def put(g,m,F,q):
    X=F.shift(1).reindex(q.astype(np.int64)).values;GR2.setdefault(g,np.full((len(t),X.shape[1]),np.nan))[m]=X
sh=lambda k,h:k.b.rolling(h).sum()/k.v.rolling(h).sum()
for c,m in(('BTC',~eth),('ETH',eth)):
    u=K[c+'USDT'];q=t[m]
    for Q,fx in(('EUR',1/K['EURUSDT'].c),('TRY',K['USDTTRY'].c)):
        k=K[c+Q].reindex(u.index);p=(np.log(k.c/(fx.reindex(u.index)*u.c))*1e4).clip(-300,300);F={'ecart':p-p.rolling(168).mean(),'ecart6':p.rolling(6).mean()-p.rolling(168).mean(),'ecart72':p.rolling(72).mean()-p.rolling(720).mean()}
        vs=(k.v/u.v).replace([np.inf,0],np.nan)
        for h in(6,24,72):
            F[f'ach{h}']=sh(k,h);F[f'dach{h}']=sh(k,h)-sh(u,h);r=k.v.rolling(h).sum()/u.v.rolling(h).sum();F[f'part{h}']=np.log(r/(k.v.rolling(720).sum()/u.v.rolling(720).sum()));F[f'taille{h}']=np.log((k.v.rolling(h).sum()/k.n.rolling(h).sum())/(k.v.rolling(720).sum()/k.n.rolling(720).sum()))
        put({'EUR':'acheteurs européens','TRY':'acheteurs turcs'}[Q],m,pd.DataFrame(F),q)
    k=K['ETHBTC'];F={}
    for h in(6,24,72,168):F[f'a{h}']=sh(k,h);F[f'v{h}']=np.log(k.v.rolling(h).mean()/k.v.rolling(720).mean());F[f'r{h}']=np.log(k.c/k.c.shift(h))*100
    put('paire ETH/BTC',m,pd.DataFrame(F),q)
r1=np.random.default_rng(4);uq=np.unique(t,return_inverse=True)[1]
GR2={'témoin A':r1.normal(size=(uq.max()+1,15))[uq],'témoin B':r1.normal(size=(uq.max()+1,15))[uq]}|GR2|{'les trois':np.hstack(list(GR2.values()))}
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
if __name__=='__main__':
    R={g:np.full(len(t),np.nan) for g in GR2}
    with ProcessPoolExecutor(4) as e:
        for g,te,p in e.map(go3,[(g,q) for g in GR2 for q in range(1,len(E)-1)]):R[g][te]=p
    report(R)
