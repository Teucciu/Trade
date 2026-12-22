import os,sys,pickle,numpy as np,pandas as pd
from f import load
from p2 import acct,A,t,TS,ND
os.chdir('../r13');sys.path.insert(0,'.');from t4 import lev,X
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];L={}
for th in(.70,.77,.80,.83,.86,.90):
    r=[]
    for s in('BTC','ETH'):
        T=X[s]['t'];v=lev((GR,P),s,th)[0];i=(np.searchsorted(T,t,side='right')-1).clip(0);w=v[i].copy();w[t-T[i]>=3600]=np.nan;r.append(np.nan_to_num(w,nan=-1.))
    L[th]=np.vstack(r)
os.chdir('../r14')
H,Lo,O=A['h'],A['l'],A['o'];g=1.02/.998001
def buys(lv,T0,gap=288):
    E=[];a=np.searchsorted(t,TS(T0))
    for s in(0,1):
        i=a
        while i<len(t)-1:
            q=np.flatnonzero(Lo[s,i:]<=lv[s,i:])
            if not len(q): break
            i+=q[0];e=min(O[s,i],lv[s,i]);h=np.flatnonzero(H[s,i+1:]>=e*g);k=h[0]+1 if len(h) else -1
            E.append((s,i,e,k,Lo[s,i:(i+k+1 if k>0 else None)].min()/e-1));i+=gap
    return E
def show(nm,E,T0):
    n=len(t);r=f'{nm:14s} {len(E):4d} achats'
    for d in(1,3,7,30,90,365):
        z=[x for x in E if n-x[1]>d*288];r+=f' | {d} j {100*np.mean([0<x[3]<=d*288 for x in z]):.0f}%' if z else ' | -'
    w=np.array([(x[3] if x[3]>0 else n-x[1])/288 for x in E]);r+=f' | pas encore {sum(x[3]<0 for x in E)} | attente max {w.max():.0f} j | baisse médiane {100*np.median([x[4] for x in E]):.1f}%, 1/10 {100*np.quantile([x[4] for x in E],.1):.0f}%, pire {100*min(x[4] for x in E):.0f}%';print(r,flush=True)
for T0 in('2020-07-01','2024-01-01'):
    print('\nachat dans la zone, un par jour au plus, gardé jusqu’à +2 % net, depuis',T0)
    for th in L: show(f'seuil {100*th:.0f} %',buys(L[th],T0),T0)
    rg=np.random.default_rng(3);a=np.searchsorted(t,TS(T0));R=[]
    for s in(0,1):
        for i in rg.integers(a,len(t)-300,700):
            e=O[s,i];h=np.flatnonzero(H[s,i+1:]>=e*g);k=h[0]+1 if len(h) else -1;R.append((s,i,e,k,Lo[s,i:(i+k+1 if k>0 else None)].min()/e-1))
    show('au hasard',R,T0)
print('\nCompte unique 5 500 €, 3 paliers +2 % : vendre à 7 jours ou jamais à perte')
a0=np.searchsorted(t,TS('2020-07-01'))
for th in(.77,.80,.83,.86):
    for nm,TX in(('7 j',2016),('30 j',8640),('jamais à perte',10**9)):
        for T0 in('2020-07-01','2024-01-01'):
            a=np.searchsorted(t,TS(T0));o=np.zeros(((len(t)-a)//288,3));n,k=acct(A['o'],A['h'],A['l'],L[th],a,len(t),np.array((1/3,)*3),.02,.02,TX,True,o,288,5500.,False);v=o[:k,0];s=v[182:]-v[:-182]
            full=o[:k,2]>.95;b=m=0
            for x in full: b=b+1 if x else 0;m=max(m,b)
            print(f'{100*th:.0f}% {nm:15s} {T0[:4]} : total {v[-1]:+6.0f} €, encaissé {o[k-1,1]:+6.0f}, {n} ventes, 6 mois {s.mean():+5.0f} perd {100*(s<0).mean():2.0f}%, chute {-(np.maximum.accumulate(v)-v).max():+6.0f}, tout bloqué {100*full.mean():2.0f}% du temps, d’affilée {m} j')
