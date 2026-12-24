# apprentissage avec 1 ou 4 découpages, lecture avec 1 ou 4 découpages (même modèle d'arbres, réappris chaque semestre sur le passé)
import os,sys;sys.path.insert(0,os.getcwd());from a1 import *;from feat import shift;import lightgbm as lgb;from concurrent.futures import ProcessPoolExecutor
DS=(0,1,2,3,4,6);R_={0:[],15:[],30:[],45:[]};L_=[]
for s in('BTC','ETH'):
    t,V=allv(s);T5=m5u(s);j=np.searchsorted(T5[0],t);ok=j<len(T5[0])-12*24*31;o=V[0][1]
    for D in DS:
        W,S,_,_=touch(*T5[1:],np.minimum(j,len(T5[0])-1),o*(1-D/100),72,12*24*4,G);k=(W>=0)&ok&(np.arange(len(t))%2==(s=='ETH'))
        L_.append(np.c_[t[k],((S>=0)&(S<=864))[k],np.full(k.sum(),D),V[0][3][k][:,list(GR).index(D)]/100,sum(V[m][3] for m in V)[k][:,list(GR).index(D)]/400])
        for m in V:R_[m].append(shift(V[m][2][k],D).astype(np.float32))
X={m:np.vstack(v) for m,v in R_.items()};L_=np.vstack(L_);t,y,app,app4=L_[:,0],L_[:,1],np.clip(L_[:,3],.01,.99),np.clip(L_[:,4],.01,.99)
E=[pd.Timestamp(f'{a}-{m}-01').timestamp() for a in range(2021,2027) for m in('01','07')]+[9e18]
PM=dict(objective='binary',learning_rate=.03,num_leaves=8,feature_fraction=.3,bagging_fraction=.6,bagging_freq=1,lambda_l2=30,verbose=-1,num_threads=1)
def go(a):
    n,q,sd=a;tr=t<E[q]-80*3600;te=(t>=E[q])&(t<E[q+1]);vs=(0,) if n==1 else (0,15,30,45);M_=lgb.train(PM|dict(seed=sd,min_data_in_leaf=600*n),lgb.Dataset(np.vstack([X[m][tr] for m in vs]),np.tile(y[tr],n)),200)
    p=[M_.predict(X[m][te]) for m in X];return n,te,p[0],np.mean(p,0)
if __name__=='__main__':
    R={k:np.zeros(len(t)) for k in((1,1),(1,4),(4,1),(4,4))}
    with ProcessPoolExecutor(4) as e:
        for n,te,p1,p4 in e.map(go,[(n,q,sd) for n in(4,1) for q in range(len(E)-1) for sd in(1,2)]):R[n,1][te]+=p1/2;R[n,4][te]+=p4/2
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));MX={'app':app,'app lue avec 4 découpages':app4};MX|={f'arbres appris sur {a}, lus sur {b}':np.clip(R[a,b],.01,.99) for a,b in R};MX|={'(app + arbres 1/1) / 2':(app+R[1,1])/2,'(app4 + arbres 4/4) / 2':(app4+R[4,4])/2}
    for nm,m in(('2021-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200)):
        s0=m&(app>=.8);print(nm,m.sum())
        for n,p in MX.items():z=(ll(app)-ll(p))[m];c=np.sort(p[m])[-s0.sum()];print(f'  {n:34s} AUC {auc(y[m],p[m]):.4f} gain {1e4*z.mean():+6.1f}e-4 (t {z.mean()/(se(z,t[m])+1e-12):+.1f}) | autant d achats qu à 80 % : {100*y[m&(p>=c)].mean():.2f}')
