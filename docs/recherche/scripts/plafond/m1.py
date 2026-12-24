# nouvelles façons d'apprendre : départ de la formule, étiquettes douces, poids d'originalité ; chacune contre le MÊME arbre classique, puis en mélange avec l'app
import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');sys.argv=['x'];from t2 import *;from scipy.stats import norm
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];Wt=A[:,ix['W']].astype(int);mfe=np.zeros(len(t))
for s,m in(('BTC',~eth),('ETH',eth)):
    H=h1(s);i=np.searchsorted(H['t'],t[m]);b=i+Wt[m];f=np.minimum(H['o'][i]*(1-D[m]/100),H['o'][b]);h=H['h'];n=len(h);mx=np.array([h[k+1:k+72].max() if k+1<n else np.nan for k in b]);mfe[m]=np.log(np.fmax(mx,H['c'][b])/f)*100
l=lambda p:np.log(p/(1-p));S=lambda z:1/(1+np.exp(-z));g0=np.log(G)*100;rw=np.clip(2*norm.sf(2.2/(np.exp(A[:,ix['fv']])*np.sqrt(72))),.02,.98)
# originalité : nombre d'exemples de la même crypto dans les 72 h autour
hr=(t//3600).astype(int);cnt=np.zeros(len(t))
for m in(eth,~eth):
    for d in np.unique(D):
        z=np.flatnonzero(m&(D==d));o=np.argsort(t[z]);tt=t[z][o];cnt[z[o]]=np.searchsorted(tt,tt+72*3600)-np.searchsorted(tt,tt-72*3600)
V={'classique':{},'depart formule':dict(init=1),'douce 0.3':dict(soft=.3),'douce 0.8':dict(soft=.8),'douce 1.5':dict(soft=1.5),'originalite':dict(w=1),'formule + douce 0.8':dict(init=1,soft=.8)}
def go(a):
    nm,q=a;v=V[nm];tr=t<E[q]-80*3600;te=(t>=E[q])&(t<E[q+1]);Y=S((mfe-g0)/v['soft'])*1. if 'soft' in v else y*1.;p=0
    for sd in(1,2):
        dt=lgb.Dataset(A[tr][:,base],Y[tr],weight=(1/cnt[tr]) if 'w' in v else None,init_score=l(rw[tr]) if 'init' in v else None);M=lgb.train(P|dict(objective='cross_entropy',num_iterations=120,learning_rate=.05,bagging_fraction=.4,seed=sd,min_data_in_leaf=600,min_sum_hessian_in_leaf=1e-3),dt)
        z=M.predict(A[te][:,base],raw_score=True)+(l(rw[te]) if 'init' in v else 0);p=p+z/2
    return nm,te,p
if __name__=='__main__':
    R={n:np.full(len(t),np.nan) for n in V}
    with ProcessPoolExecutor(4) as e:
        for nm,te,p in e.map(go,[(n,q) for n in V for q in range(len(E)-1)]):R[nm][te]=p
    pd.to_pickle(R,'../r22/m1.pkl');ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));PER=((t>=E[0])&(t<1704067200),t>=1704067200)
    def show(n,p,b):print(f'{n:34s}',' || '.join(f'AUC {auc(y[m],p[m]):.4f} ({auc(y[m],b[m]):.4f}) gain {(ll(b)-ll(p))[m].mean()*1e4:+6.1f}e-4 (t {(ll(b)-ll(p))[m].mean()/se((ll(b)-ll(p))[m],t[m]):+.1f})' for m in PER))
    print('formule seule');show('formule',rw,app)
    for w in(.15,.3,.5):show(f'app + {w} formule',S((1-w)*l(app)+w*l(rw)),app)
    for n in V:
        # étiquette douce : ramenée à l'échelle par un recalage sur le passé
        p=np.full(len(t),np.nan)
        for q in range(1,len(E)-1):
            tr=(t>=E[0])&(t<E[q]-80*3600);te=(t>=E[q])&(t<E[q+1]);k=np.polyfit(R[n][tr],R['classique'][tr],1);p[te]=S(k[0]*R[n][te]+k[1])
        ok=np.isfinite(p);P2=[m&ok for m in PER];PER_=PER;PER=P2;show(n+' / classique',np.where(ok,p,.5),S(R['classique']));show('   mélangé à l app',np.where(ok,S((l(app)+l(np.where(ok,p,.5)))/2),.5),app);PER=PER_
