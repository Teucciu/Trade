# vrai avantage = chance au-delà de l'agitation ; et modèles qui apprennent directement le rendement
import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');sys.argv=['x'];from t2 import *;from scipy.stats import norm
eth=A[:,ix['eth_']]>0;r={h:np.zeros(len(t)) for h in(24,72,168)};D=A[:,ix['D']];Wt=A[:,ix['W']].astype(int)
for s,m in(('BTC',~eth),('ETH',eth)):
    H=h1(s);i=np.searchsorted(H['t'],t[m]);b=i+Wt[m];f=np.minimum(H['o'][i]*(1-D[m]/100),H['o'][b])
    for h in r:r[h][m]=np.log(H['c'][np.minimum(b+h,len(H['c'])-1)]/f)*100
fv=A[:,ix['fv']];sg=np.exp(fv)*np.sqrt(72);l=lambda p:np.log(p/(1-p));rw=np.clip(2*norm.sf(2.2/sg),.02,.98);edge=l(app)-l(rw)
yr=np.clip(r[72]/sg,-3,3);y24=np.clip(r[24]/(sg/np.sqrt(3)),-3,3);yx=y-rw
TG={'rendement 3 j':yr,'rendement 24 h':y24,'succès au-delà de l agitation':yx}
def go(a):
    nm,q=a;Y=TG[nm];tr=t<E[q]-80*3600;te=(t>=E[q])&(t<E[q+1]);p=0
    for sd in(1,2):p=p+lgb.train(P|dict(objective='l2',num_iterations=120,learning_rate=.04,min_data_in_leaf=1200,bagging_fraction=.4,num_leaves=6,seed=sd),lgb.Dataset(A[tr][:,base],Y[tr])).predict(A[te][:,base])/2
    return nm,te,p
if __name__=='__main__':
    R={n:np.full(len(t),np.nan) for n in TG}
    with ProcessPoolExecutor(4) as e:
        for nm,te,p in e.map(go,[(n,q) for n in TG for q in range(len(E)-1)]):R[nm][te]=p
    np.savez('../r22/edge.npz',edge=edge,rw=rw,r24=r[24],r72=r[72],r168=r[168],**{f'm{i}':v for i,v in enumerate(R.values())})
    PER=(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200));w=lambda v,m:f'{v[m].mean():+.2f} (t {v[m].mean()/se(v[m],t[m]):+.1f})'
    for lo in(.72,.77):
        for nm,M in PER:
            m=M&(app>=lo);print(f'\n{nm}, chance >= {lo:.0%} (n {m.sum()}) : tiers bas / milieu / haut → chance annoncée, réussite | rendement 24 h, 3 j, 7 j')
            for k,v in {'chance elle-même':app,'avantage (chance − agitation)':edge,'agitation seule':rw,**R}.items():
                q=np.quantile(v[m],[1/3,2/3]);print(f'  {k}')
                for n,z in(('bas',m&(v<q[0])),('milieu',m&(v>=q[0])&(v<q[1])),('haut',m&(v>=q[1]))):print(f'     {n:7s} {100*app[z].mean():.0f} → {100*y[z].mean():.1f} | {w(r[24],z)}  {w(r[72],z)}  {w(r[168],z)}')
