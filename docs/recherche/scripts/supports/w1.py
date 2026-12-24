import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *
from zoneinfo import ZoneInfo;import datetime as dt
B={}
for s in('BTC','ETH'):
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);T=a[:,0]/(1e3 if a[0,0]>1e12 else 1);B[s]=pd.DataFrame(a[:,1:],index=T.astype(np.int64),columns=list('ohlcvxy'));B[s]=B[s][~B[s].index.duplicated()].sort_index()
def fam(s):
    b=B[s];o=B['ETH' if s=='BTC' else 'BTC'].reindex(b.index).ffill();G={};r=np.log(b.c).diff();ro=np.log(o.c).diff();H=lambda h:int(h*12)
    # x, y : volume acheteur et nombre d'échanges (l'ordre est vérifié plus bas)
    n=b.y;v=b.v*b.c;sz=v/n.clip(lower=1);u={}
    for h in(1,6,24,72):u[f'taille{h}']=np.log((v.rolling(H(h)).sum()/n.rolling(H(h)).sum())/(v.rolling(H(720)).sum()/n.rolling(H(720)).sum()));u[f'nombre{h}']=np.log(n.rolling(H(h)).mean()/n.rolling(H(720)).mean())
    G['taille des échanges']=u;u={}
    beta=(r.rolling(H(720)).cov(ro)/ro.rolling(H(720)).var())
    for h in(1,6,24,72,168):u[f'propre{h}']=(r.rolling(H(h)).sum()-beta*ro.rolling(H(h)).sum())*100;u[f'autre{h}']=ro.rolling(H(h)).sum()*100
    u['corr24']=r.rolling(H(24)).corr(ro);u['beta']=beta;u['autre_haut72']=(o.c/o.h.rolling(H(72)).max()-1)*100;G['BTC contre ETH']=u;u={}
    r2=r**2
    for h in(6,24,72,168):
        d=r2.where(r<0,0).rolling(H(h)).sum();t_=r2.rolling(H(h)).sum();u[f'bas{h}']=d/t_;u[f'saut{h}']=1-(np.pi/2*(r.abs()*r.abs().shift(1)).rolling(H(h)).sum()/t_).clip(0,2);u[f'max{h}']=r2.rolling(H(h)).max()/t_;u[f'asym{h}']=r.rolling(H(h)).skew();u[f'ac{h}']=(r*r.shift(1)).rolling(H(h)).sum()/t_;u[f'illiq{h}']=np.log((r.abs().rolling(H(h)).sum()/v.rolling(H(h)).sum())/(r.abs().rolling(H(720)).sum()/v.rolling(H(720)).sum()))
    G['forme des chutes 5 min']=u
    return {g:pd.DataFrame(u).shift(1) for g,u in G.items()},b
NY=ZoneInfo('America/New_York');days=[dt.date(2019,12,1)+dt.timedelta(i) for i in range(2590)];fri=[d for d in days if d.weekday()==4]
cl=np.array([dt.datetime(d.year,d.month,d.day,17,tzinfo=NY).timestamp() for d in fri]);op=np.array([dt.datetime(d.year,d.month,d.day,18,tzinfo=NY).timestamp() for d in [f+dt.timedelta(2) for f in fri]])
ex=np.array([dt.datetime(d.year,d.month,d.day,8,tzinfo=dt.timezone.utc).timestamp() for d in fri]);last=np.array([(d+dt.timedelta(7)).month!=d.month for d in fri]);qu=np.array([l and d.month%3==0 for l,d in zip(last,fri)])
def nxt(E,q):i=np.searchsorted(E,q);return (E[np.clip(i,0,len(E)-1)]-q)/3600,(q-E[np.clip(i-1,0,len(E)-1)])/3600
eth=A[:,ix['eth_']]>0;GR_={};rng=np.random.default_rng(1);D=A[:,ix['D']]
for s,m in(('BTC',~eth),('ETH',eth)):
    G,b=fam(s);q=t[m];lev=(b.o.reindex(q.astype(np.int64)).values)*(1-D[m]/100)
    i=np.searchsorted(cl,q)-1;pc=b.c.reindex((cl-300).astype(np.int64),method='ffill').values;po=b.o.reindex(op.astype(np.int64),method='ffill').values;po=np.where(op>q.max(),np.nan,po)
    c=np.where(i>=0,pc[i],np.nan);we=(q<op[np.clip(i,0,len(op)-1)]).astype(float);gap=np.where(we>0,np.nan,(po[i]/c-1)*100)
    # trou le plus proche sous / sur le niveau, encore ouvert (8 derniers week-ends)
    lo=b.l.values;hi=b.h.values;bi=b.index.values;near=np.full(len(q),np.nan);below=np.full(len(q),np.nan)
    qi=np.searchsorted(bi,q);fill={}
    for w in range(8,len(cl)):
        if op[w]>bi[-1]:break
        k=np.searchsorted(bi,op[w]);g=po[w]/pc[w]-1
        if abs(g)<.003:continue
        a_=np.flatnonzero((lo[k:]<=pc[w]) if g>0 else (hi[k:]>=pc[w]));f=bi[k+a_[0]] if len(a_) else 9e18
        z=(q>=op[w])&(q<min(f,op[w]+60*86400));dd=(pc[w]/lev[z]-1)*100;near[z]=np.where(np.isnan(near[z])|(np.abs(dd)<np.abs(near[z])),dd,near[z])
    G['trous du CME']=pd.DataFrame({'ferm':(lev/c-1)*100,'we':we,'gap':gap,'proche':near})
    e=[nxt(ex,q),nxt(ex[last],q),nxt(ex[qu],q)];G['échéances d options']=pd.DataFrame({f'{n}{j}':e[k][j] for k,n in enumerate(('sem','mois','trim')) for j in(0,1)})
    G['témoin au hasard']=pd.DataFrame(rng.normal(size=(len(np.unique(q)),6))).iloc[np.unique(q,return_inverse=True)[1]]
    for g,X in G.items():
        X=X if len(X)==len(q) and g in('trous du CME','échéances d options','témoin au hasard') else X.reindex(q.astype(np.int64))
        GR_.setdefault(g,np.full((len(t),X.shape[1]),np.nan))[m]=X.values
lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]]
GR_['tout ensemble']=np.hstack([v for k,v in GR_.items() if 'hasard' not in k])
def go2(a):
    g,q,X=a;ok=np.isfinite(app)&(t>1.5805e9);tr=ok&(t<E[q]-80*3600);te=ok&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_];p=0
    for sd in(1,2,3):p=p+lgb.train(P|dict(seed=sd,num_leaves=5,learning_rate=.02,min_data_in_leaf=800,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,1/(1+np.exp(-(p+lo_[te])))
if __name__=='__main__':
    R={g:np.full(len(t),np.nan) for g in GR_}
    with ProcessPoolExecutor(2) as e:
        for g,te,p in e.map(go2,[(g,q,X) for g,X in GR_.items() for q in range(1,len(E)-1)]):R[g][te]=p
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
    for nm,m in(('2021-23',(t>=E[1])&(t<1704067200)),('2024-26',t>=1704067200)):
        ta=m&(app>=np.quantile(app[m],.85));print(nm,m.sum(),'app AUC %.4f, 15 %% meilleurs %.1f'%(auc(y[m],app[m]),100*y[ta].mean()))
        for g,p in R.items():z=(ll(app)-ll(p))[m];top=m&(p>=np.quantile(p[m],.85));print(f'  + {g:26s} AUC {auc(y[m],p[m]):.4f} gain {z.mean()*1e4:+6.1f}e-4 (t {z.mean()/se(z,t[m]):+.1f}) | 15 % meilleurs {100*y[top].mean():.1f}')
