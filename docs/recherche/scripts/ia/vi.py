# conseil des anciens modèles, et poids au passé récent : arbres seuls, comparés entre eux puis en correction de l'app
import numpy as np,lightgbm as lgb,pandas as pd,sys;from concurrent.futures import ProcessPoolExecutor
d=np.load('d.npz');t,y,X,app,E,S,eth=[d[k] for k in('t','y','X','app','E','S','eth')];lo=np.log(app/(1-app));P=dict(objective='binary',learning_rate=.03,num_leaves=8,min_data_in_leaf=600,feature_fraction=.3,bagging_fraction=.6,bagging_freq=1,lambda_l2=30,verbose=-1,num_threads=1)
sg=lambda z:1/(1+np.exp(-z));ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
def se(z,t):_,i=np.unique(t//604800,return_inverse=True);g=np.bincount(i,z-z.mean());return np.sqrt((g**2).sum())/len(z)
def go(a):
    k,q=a;tr=t<E[q]-80*3600;w=None
    if k[0]=='demi-vie':w=.5**((E[q]-t[tr])/(k[1]*365.25*86400))
    if k[0]=='fenêtre':tr&=t>=E[q]-k[1]*365.25*86400
    if k[0]=='crypto':tr&=(eth>0)==k[1]
    te=t>=E[q];p=0
    for sd in(1,2):p=p+lgb.train(P|dict(seed=sd,min_data_in_leaf=600 if k[0]!='crypto' else 400),lgb.Dataset(X[tr],y[tr],weight=w),200).predict(X[te],raw_score=True)/2
    return k,q,te,p
def rep(n,p,ref):
    o=[]
    for m in((t>=E[1])&(t<1704067200),t>=1704067200):
        z=(ll(sg(ref))-ll(sg(p)))[m];b=(ll(app)-ll(sg((lo+p)/2)))[m];o.append(f'contre un modèle simple {1e4*z.mean():+6.1f} (t {z.mean()/se(z,t[m]):+.1f}) ; moitié avec l app {1e4*b.mean():+6.1f} (t {b.mean()/se(b,t[m]):+.1f})')
    print(f'{n:44s}',' || '.join(o),flush=True)
if __name__=='__main__':
    ks=[('normal',0),('demi-vie',1.),('demi-vie',2.),('demi-vie',4.),('fenêtre',2.),('fenêtre',4.),('crypto',False),('crypto',True)];V={k:{} for k in ks}
    with ProcessPoolExecutor(int(sys.argv[1])) as e:
        for k,q,te,p in e.map(go,[(k,q) for k in ks for q in range(len(E)-1)]):z=np.full(len(t),np.nan);z[te]=p;V[k][q]=z
    sem=np.searchsorted(E,t,'right')-1
    def cur(k,back=0):
        z=np.full(len(t),np.nan)
        for q in range(1,len(E)-1):m=sem==q;z[m]=V[k][max(0,q-back)][m]
        return z
    ref=cur(('normal',0));print('gain en e-4 : 2021-23 || 2024-26')
    rep('modèle simple',ref,ref)
    for n in(1,2,4,8):rep(f'moyenne avec les {n} modèles précédents',np.mean([cur(('normal',0),b) for b in range(n+1)],0),ref)
    for b in(1,2,4):rep(f'modèle vieux de {b*6} mois seul',cur(('normal',0),b),ref)
    for k in ks[1:6]:rep(f'{k[0]} {k[1]:g} an(s)',cur(k),ref)
    z=np.where(eth>0,cur(('crypto',True)),cur(('crypto',False)));rep('un modèle par crypto',z,ref);rep('un modèle par crypto + commun',(z+ref)/2,ref)
    rep('moyenne : normal, demi-vies 1, 2 et 4 ans',np.mean([ref]+[cur(('demi-vie',h)) for h in(1.,2.,4.)],0),ref)
