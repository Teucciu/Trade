import sys,os
src=open('w1.py').read().split("lo_=np.log")[0];exec(src)
lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]];TA=GR_['taille des échanges'];CM=GR_['trous du CME'][:,[0,1]]
def fake(wd):   # fausse fermeture : même calcul, un autre jour de la semaine, 49 h de « fermeture »
    f=[d for d in days if d.weekday()==wd];a=np.array([dt.datetime(d.year,d.month,d.day,17,tzinfo=NY).timestamp() for d in f]);R=np.full((len(t),2),np.nan)
    for s,m in(('BTC',~eth),('ETH',eth)):
        b=B[s];q=t[m];lev=b.o.reindex(q.astype(np.int64)).values*(1-D[m]/100);i=np.searchsorted(a,q)-1;c=b.c.reindex((a-300).astype(np.int64),method='ffill').values
        R[m]=np.c_[(lev/c[np.maximum(i,0)]-1)*100,q<a[np.maximum(i,0)]+49*3600]
    return R
r1=np.random.default_rng(9);u=np.unique(t,return_inverse=True)[1]
GR2={'témoin A':r1.normal(size=(u.max()+1,10))[u],'témoin B':r1.normal(size=(u.max()+1,10))[u],'CME ven. + taille':np.c_[CM,TA],'faux mar. + taille':np.c_[fake(1),TA],'faux jeu. + taille':np.c_[fake(3),TA],'faux dim. + taille':np.c_[fake(6),TA],'CME ven. seul':CM,'faux mar. seul':fake(1),'faux jeu. seul':fake(3)}
CF=[dict(num_leaves=3,learning_rate=.02,min_data_in_leaf=1500),dict(num_leaves=5,learning_rate=.015,min_data_in_leaf=800),dict(num_leaves=8,learning_rate=.01,min_data_in_leaf=1200)]
def go3(a):
    g,q=a;X=GR2[g];ok=np.isfinite(app)&(t>1.5805e9);tr=ok&(t<E[q]-80*3600);te=ok&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_];p=0
    for sd,c in enumerate(CF):p=p+lgb.train(P|c|dict(seed=sd,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,p
if __name__=='__main__':
    R={g:np.full(len(t),np.nan) for g in GR2}
    with ProcessPoolExecutor(4) as e:
        for g,te,p in e.map(go3,[(g,q) for g in GR2 for q in range(1,len(E)-1)]):R[g][te]=p
    np.savez('../r23/w6.npz',t=t,y=y,app=app,D=D,eth=eth,**{f'r{i}':R[g] for i,g in enumerate(GR2)})
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));sg=lambda z:1/(1+np.exp(-z));PR=((t>=E[1])&(t<1704067200),t>=1704067200);wk=np.unique(t//(14*86400),return_inverse=True)[1];rb=np.random.default_rng(0)
    print('gain sur L APP (e-4) avec 100 % puis 50 % de la correction | mêmes nombres d achats que l app à 80 % : réussite app → corrigée, écart et marge')
    for g in GR2:
        o=[]
        for m in PR:
            a=[(ll(app)-ll(sg(lo_+k*R[g])))[m] for k in(1,.5)];q=sg(lo_+.5*R[g]);n=(m&(app>=.8)).sum();c=np.sort(q[m])[-n];s0=m&(app>=.8);s1=m&(q>=c);K=wk.max()+1
            n0,n1,h0,h1_=[np.bincount(wk[x],w,K) for x,w in((s0,None),(s1,None),(s0,y[s0]),(s1,y[s1]))];bs=[]
            for _ in range(400):i=rb.integers(0,K,K);bs.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
            o.append(f'{1e4*a[0].mean():+6.1f} (t {a[0].mean()/se(a[0],t[m]):+.1f}) {1e4*a[1].mean():+6.1f} (t {a[1].mean()/se(a[1],t[m]):+.1f}) | {100*y[s0].mean():.1f}→{100*y[s1].mean():.1f} {100*(y[s1].mean()-y[s0].mean()):+.1f} ±{2*np.std(bs):.1f}')
        print(f'  {g:20s}',' || '.join(o))
