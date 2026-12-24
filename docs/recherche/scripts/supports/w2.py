import os,sys;sys.path.insert(0,os.getcwd());import sr;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];rng=np.random.default_rng(3);S={k:np.full((len(t),44),np.nan) for k in('S/R ±0,5 %','S/R ±1 %','témoin décalé')}
for s,m in(('BTC',~eth),('ETH',eth)):
    H=h1(s);i=np.searchsorted(H['t'],t[m]);o=H['o'][np.minimum(i,len(H['o'])-1)];lev=o*(1-D[m]/100);PL,PH=sr.piv(H['l'],12,-1.),sr.piv(H['h'],12,1.)
    # décalage du témoin : le même pour tout un semestre-crypto-heure, 1,5 à 4 % à côté
    g=np.unique(t[m],return_inverse=True)[1];sh=(rng.choice([-1,1],g.max()+1)*rng.uniform(.015,.04,g.max()+1))[g]
    for k,L,b in(('S/R ±0,5 %',lev,.005),('S/R ±1 %',lev,.01),('témoin décalé',lev*(1+sh),.005)):S[k][m]=sr.feats(H['h'],H['l'],H['c'],H['v'],PL,PH,12,i,L,b)
np.savez('../r23/sr.npz',**{f's{i}':v for i,v in enumerate(S.values())},t=t,y=y,app=app,D=D,eth=eth)
lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]]
def go2(a):
    g,q=a;X=S[g];ok=np.isfinite(app)&(t>1.5805e9);tr=ok&(t<E[q]-80*3600);te=ok&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_];p=0
    for sd in(1,2,3):p=p+lgb.train(P|dict(seed=sd,num_leaves=5,learning_rate=.02,min_data_in_leaf=800,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,1/(1+np.exp(-(p+lo_[te])))
if __name__=='__main__':
    print('lignes',len(t));R={g:np.full(len(t),np.nan) for g in S}
    with ProcessPoolExecutor(2) as e:
        for g,te,p in e.map(go2,[(g,q) for g in S for q in range(1,len(E)-1)]):R[g][te]=p
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
    for nm,m in(('2021-23',(t>=E[1])&(t<1704067200)),('2024-26',t>=1704067200)):
        ta=m&(app>=np.quantile(app[m],.85));print(nm,m.sum(),'app AUC %.4f, 15 %% meilleurs %.1f'%(auc(y[m],app[m]),100*y[ta].mean()))
        for g,p in R.items():z=(ll(app)-ll(p))[m];top=m&(p>=np.quantile(p[m],.85));print(f'  + {g:18s} AUC {auc(y[m],p[m]):.4f} gain {z.mean()*1e4:+6.1f}e-4 (t {z.mean()/se(z,t[m]):+.1f}) | 15 % meilleurs {100*y[top].mean():.1f}')
    print('zones de l app à 78 % et plus, réussite selon le support (±0,5 %)');X=S['S/R ±0,5 %'];T=S['témoin décalé'];z=app>=.78
    for N,b in((720,11),(2160,22),(8760,33)):
        for lb,f in(('creux passé au même prix',lambda X:X[:,b+5]>0),('ancien sommet devenu support',lambda X:X[:,b+6]>0),('3 visites et plus, tenues 2 fois sur 3',lambda X:(X[:,b+3]>=3)&(X[:,b+4]>=.6)),('jamais visité',lambda X:X[:,b+3]==0),('gros volume à ce prix',lambda X:X[:,b]>=np.nanquantile(X[z,b],.75)),('aucun sommet jusqu à +2,2 %',lambda X:X[:,b+10]==0)):
            o=[]
            for p in((t<1704067200),(t>=1704067200)):
                for V in(X,T):k=f(V)&np.isfinite(V[:,b]);u=z&p;a_,b_=y[u&k],y[u&~k];o.append(f'{100*a_.mean():.1f} contre {100*b_.mean():.1f} (n {len(a_)}, ±{196*se(a_*1.,t[u&k]):.1f})' if len(a_)>50 else '-')
            print(f'  {N//24:3d} j {lb:40s} 20-23 {o[0]} [témoin {o[1]}] || 24-26 {o[2]} [témoin {o[3]}]')
