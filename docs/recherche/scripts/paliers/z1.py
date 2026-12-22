import os,sys,pickle,numpy as np,pandas as pd
sys.path.insert(0,'../r14');os.chdir('../r14');from f import load
from p2 import acct,A,t,TS,ND
sys.path.insert(0,'../r14');os.chdir('../r13');sys.path.insert(0,'.');from t4 import lev,X
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];L={}
THS=(.70,.73,.75,.77,.78,.79,.80,.81,.82,.83,.84,.86)
for th in THS:
    r=[]
    for s in('BTC','ETH'):
        T=X[s]['t'];v=lev((GR,P),s,th)[0];i=(np.searchsorted(T,t,side='right')-1).clip(0);w=v[i].copy();w[t-T[i]>=3600]=np.nan;r.append(np.nan_to_num(w,nan=-1.))
    L[th]=np.vstack(r)
os.chdir('../r15')
from numba import njit
@njit(cache=True)
def ac(O,H,L,lv,lw,a,b,K,gap,G,mode,trail,out,step):
    # jamais à perte, compte partagé. gap : écart par palier (cumul multiplicatif) ; mode 1 : paliers suivants seulement dans la zone recalculée ; trail>0 : acheter le 1er palier quand le prix remonte de trail depuis le creux
    C=5500.;E=np.zeros((2,K));Q=np.zeros((2,K));B=np.zeros((2,K),np.int64);nb=np.zeros(2,np.int64);cash=0.;f=.998001;n=0;w=0;arm=np.zeros(2);
    for i in range(a,b):
        for s in range(2):
            q=0
            while q<nb[s]:
                T=E[s,q]*(1+G)/f
                if i>B[s,q] and H[s,i]>=T:
                    cash+=Q[s,q]*(max(T,O[s,i])/E[s,q]*f-1);n+=1
                    for z in range(q,nb[s]-1): E[s,z]=E[s,z+1];B[s,z]=B[s,z+1];Q[s,z]=Q[s,z+1]
                    nb[s]-=1
                else: q+=1
        for s in range(2):
            while nb[0]+nb[1]<K:
                if nb[s]==0:
                    if trail<=0:
                        p=lv[s,i]
                        if L[s,i]>p: break
                        p=min(p,O[s,i])
                    else:
                        if arm[s]>0:
                            p=arm[s]*(1+trail)
                            if H[s,i]>=p: p=max(p,O[s,i]);arm[s]=0.
                            else: arm[s]=min(arm[s],L[s,i]);break
                        else:
                            if L[s,i]<=lv[s,i]: arm[s]=L[s,i]
                            break
                else:
                    p=1e18
                    for z in range(nb[s]): p=min(p,E[s,z])
                    p*=1-gap
                    if mode==1:
                        if lw[s,i]<=0: break
                        p=min(p,lw[s,i])
                    if L[s,i]>p: break
                    p=min(p,O[s,i])
                E[s,nb[s]]=p;B[s,nb[s]]=i;Q[s,nb[s]]=C/K;nb[s]+=1
        if (i-a)%step==0 and w<len(out):
            la=0.
            for s in range(2):
                for z in range(nb[s]): la+=Q[s,z]*(O[s,i]/E[s,z]*f-1)
            out[w,0]=cash+la;out[w,1]=(nb[0]+nb[1])==K;w+=1
    return n,cash

K0=int((TS('2024-01-01')-TS('2020-07-01'))//86400);a0=np.searchsorted(t,TS('2020-07-01'));N=(len(t)-a0)//288
def go(th,th2=None,K=3,gap=.02,G=.02,mode=0,trail=0.,lw=None):
    o=np.zeros((N,2));n=ac(A['o'],A['h'],A['l'],L[th],L[th2 or th] if lw is None else lw,a0,len(t),K,gap,G,mode,trail,o,288);return o,n[0]
def st(o):
    z=[]
    for v in(o[:,0],o[K0:,0]): s=v[182:]-v[:-182];z+=[s.mean(),100*(s<0).mean(),np.quantile(s,.05),(np.maximum.accumulate(v)-v).max()]
    return z+[100*o[:K0,1].mean(),100*o[K0:,1].mean()]
def pr(nm,z,n): print(f'{nm:40s} 2020+ {z[0]:+5.0f} perd {z[1]:2.0f}% p5 {z[2]:+5.0f} creux {z[3]:5.0f} | 2024+ {z[4]:+5.0f} perd {z[5]:2.0f}% p5 {z[6]:+5.0f} creux {z[7]:5.0f} | bloqué {z[8]:2.0f}/{z[9]:2.0f}% {n:.0f} v',flush=True)
def row(nm,ths=(.79,.80,.81,.82,.84),**k):
    R=[go(th,**k) for th in ths];pr(nm,np.mean([st(o) for o,_ in R],0),np.mean([n for _,n in R]))
