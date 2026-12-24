# modèles réappris chaque semestre sur le passé seulement ; A : mesures de l'app, B : + fenêtres 3 h à 1 an + forme, C : fenêtres seules, courtes ou longues
from lib import *;import lightgbm as lgb,sys,pandas as pd;from sklearn.metrics import roc_auc_score as auc
from concurrent.futures import ProcessPoolExecutor
co=json.load(open('cols.json'));ix={k:i for i,k in enumerate(co)};A=np.vstack([np.load(f'F-{s}.npy') for s in('BTC','ETH')]);A=A[(A[:,ix['W']]<6)&(A[:,ix['D']]<=4)]
t=A[:,0];y=((A[:,ix['S2']]>=0)&(A[:,ix['S2']]<72)).astype(int);app=np.clip(A[:,ix['app']]/100,.01,.99)
base=[ix[k] for k in FS];win=list(range(max(base)+1,len(co)));import re
def nn(k): m=re.search(r'\d+',k);return int(m.group()) if not k.startswith(('s7','s30')) else (168 if k.startswith('s7') else 720)
sh=[i for i in win if nn(co[i])<=24];lg=[i for i in win if nn(co[i])>=168]
SETS={'mesures de l app':base,'+ toutes les fenetres':base+win,'+ fenetres courtes (≤24 h)':base+sh,'+ fenetres longues (≥7 j)':base+lg,'fenetres seules':win}
E=[pd.Timestamp(f'{y_}-{m}-01').timestamp() for y_ in range(2020,2027) for m in('01','07')][1:]+[9e18]
P=dict(objective='binary',learning_rate=.03,num_leaves=8,min_data_in_leaf=600,feature_fraction=.3,bagging_fraction=.6,bagging_freq=1,lambda_l2=30,verbose=-1,num_threads=1)
def go(a):
    nm,q=a;c=SETS[nm];tr=t<E[q]-80*3600;te=(t>=E[q])&(t<E[q+1]);p=0
    for sd in(1,2):p=p+lgb.train(P|dict(seed=sd),lgb.Dataset(A[tr][:,c],y[tr]),200).predict(A[te][:,c])/2
    return nm,te,p
if __name__=='__main__':
    R={n:np.full(len(t),np.nan) for n in SETS}
    with ProcessPoolExecutor(4) as e:
        for nm,te,p in e.map(go,[(n,q) for n in SETS for q in range(len(E)-1)]):R[nm][te]=p
    np.savez('t2.npz',t=t,y=y,app=app,**{f'm{i}':R[n] for i,n in enumerate(SETS)})
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));lo=lambda p:np.log(p/(1-p));sg=lambda z:1/(1+np.exp(-z))
    for nm,m in(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200)):
        print(nm,m.sum(),'app : AUC',round(auc(y[m],app[m]),4),'Brier',round(((app-y)[m]**2).mean(),5))
        for n in SETS:
            for lb,p in((n,R[n]),('  mélange app + '+n,sg((lo(app)+lo(R[n]))/2))):
                z=(ll(app)-ll(p))[m];top=m&(p>=np.quantile(p[m],.85));ta=m&(app>=np.quantile(app[m],.85));print(f'  {lb:48s} AUC {auc(y[m],p[m]):.4f} gain {z.mean()*1e4:+6.1f}e-4 (t {z.mean()/se(z,t[m]):+.1f}) | 15 % meilleurs achats : {100*y[top].mean():.1f} % contre {100*y[ta].mean():.1f}')
