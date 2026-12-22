import os,sys,pickle,numpy as np,pandas as pd
from f import load
from p2 import acct,A,t,TS,ND
os.chdir('../r13');sys.path.insert(0,'.');from t4 import lev,X
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];L={}
for th in(.75,.77,.78,.79,.80,.81,.82,.83,.84,.85,.87):
    r=[]
    for s in('BTC','ETH'):
        T=X[s]['t'];v=lev((GR,P),s,th)[0];i=(np.searchsorted(T,t,side='right')-1).clip(0);w=v[i].copy();w[t-T[i]>=3600]=np.nan;r.append(np.nan_to_num(w,nan=-1.))
    L[th]=np.vstack(r)
os.chdir('../r14')
print('jamais à perte, compte unique 5 500 €, 3 paliers')
for th in L:
    r=''
    for T0 in('2020-07-01','2024-01-01'):
        a=np.searchsorted(t,TS(T0));o=np.zeros(((len(t)-a)//288,3));n,k=acct(A['o'],A['h'],A['l'],L[th],a,len(t),np.array((1/3,)*3),.02,.02,10**9,True,o,288,5500.,False);v=o[:k,0];s=v[182:]-v[:-182];full=o[:k,2]>.95
        b=m=0
        for x in full: b=b+1 if x else 0;m=max(m,b)
        r+=f' | {T0[:4]} 6 mois {s.mean():+5.0f} perd {100*(s<0).mean():2.0f}% bloqué {100*full.mean():2.0f}% max {m:3d} j, {n} v'
    a=np.searchsorted(t,TS('2024-01-01'));lv=L[th][:,a:];d=[100*(np.median(lv[s][lv[s]>0]/A['o'][s,a:][lv[s]>0])-1) for s in(0,1)];z=[100*(lv[s]>0).mean() for s in(0,1)]
    # départs décalés : chaque départ mensuel depuis 2020, gain à 12 mois
    G=[]
    for q in range(np.searchsorted(t,TS('2020-07-01')),len(t)-288*365,288*30):
        o=np.zeros((366,3));acct(A['o'],A['h'],A['l'],L[th],q,q+288*365+1,np.array((1/3,)*3),.02,.02,10**9,True,o,288,5500.,False);G.append(o[365,0])
    G=np.array(G);print(f'{100*th:.0f}%{r} | départs mensuels, 12 mois : {G.mean():+5.0f}, perd {100*(G<0).mean():2.0f}%, p10 {np.quantile(G,.1):+5.0f} | distance médiane BTC {d[0]:.1f}% ETH {d[1]:.1f}%, zone présente {z[0]:.0f}/{z[1]:.0f}%',flush=True)
