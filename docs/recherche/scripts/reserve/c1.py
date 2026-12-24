# capital gardé de côté : exécution 5 min, BTC et ETH, zones >= 80 %, +2 % net, jamais à perte, achats ratés 1 fois sur 4, un départ par mois pendant 1 an
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;from t3 import deepzone;import pandas as pd
from concurrent.futures import ProcessPoolExecutor
F2=.999**2
def m5u(s):
    T,O,H,L,C=m5(s);_,i=np.unique(T,return_index=True);return T[i],O[i],H[i],L[i],C[i]
def prep(ths):
    Y={s:(load(s),m5u(s)) for s in('BTC','ETH')};T5=np.intersect1d(Y['BTC'][1][0],Y['ETH'][1][0]);T5=T5[T5>=1593561600];o=[]
    for s in Y:
        (t,op,x,C),(q,O5,H5,L5,C5)=Y[s];i=np.searchsorted(q,T5);j=np.clip(np.searchsorted(t,T5,'right')-1,0,len(t)-1);zz=[np.where(T5-t[j]<7200,(op*(1-deepzone(C,th)/100))[j],np.nan) for th in ths];o.append((O5[i],H5[i],L5[i],C5[i],zz))
    return T5,*[np.array([a[k] for a in o]) for k in range(4)],np.array([[a[4][v] for a in o] for v in range(len(ths))])
# cond : 0 tout de suite, 1 bloqué depuis x jours, 2 crypto bloquée à -x % ; scope : 0 première zone venue, 1 même crypto, 2 l'autre ; merge : vente au prix moyen
@nb.njit
def sim(a,b,O,H,L,C,Z,Z2,r,parts,cond,x,scope,merge,ef,N,miss):
    R=np.zeros((N,7));M=1+parts;u=1.02/F2
    for p_ in range(N):
        np.random.seed(1000+p_);S=np.full(M,-1);P=np.zeros(M);W=np.zeros(M);K=np.zeros(M,np.int64);g=0.;bl0=0;bl1=0;n=0;ls=a;gap=0;md=0.;full=0;nr=0
        for k in range(a,b):
            busy0=S[0]>=0;sold=False
            if merge and busy0:
                q=S[0];w=0.;e=0.
                for m in range(M):
                    if S[m]>=0:w+=W[m];e+=W[m]/P[m]
                av=w/e
                if H[q,k]>=av*u and k>K.max():
                    v=max(av*u,O[q,k]);g+=w*(v/av*F2-1);n+=1;S[:]=-1;W[:]=0;K[:]=0;sold=True
            elif not merge:
                for m in range(M):
                    if S[m]>=0 and H[S[m],k]>=P[m]*u and k>K[m]:
                        v=max(P[m]*u,O[S[m],k]);g+=W[m]*(v/P[m]*F2-1);n+=1;nr+=m>0;S[m]=-1;W[m]=0;sold=True
            if sold:gap=max(gap,k-ls);ls=k
            if not busy0 and S[0]<0:
                if k>=bl0:
                    for q in range(2):
                        z=Z[q,k]
                        if z==z and L[q,k]<=z:
                            if np.random.random()<miss:bl0=k+72
                            else:
                                free=1-W.sum();S[0]=q;P[0]=min(z,O[q,k]);W[0]=min(free,(1-r)*(ef if q==1 else 1.));K[0]=k
                            break
            elif busy0 and S[0]>=0 and k>=bl1:
                m=0
                for j in range(1,M):
                    if S[j]<0:m=j;break
                free=1-W.sum()
                if m>0 and free>.02:
                    c0=S[0];last=K[0];lp=P[0]
                    for j in range(1,M):
                        if S[j]>=0:
                            last=max(last,K[j])
                            if S[j]==c0:lp=min(lp,P[j])
                    if cond!=1 or k-last>=x*288:
                        for q in range(2):
                            if scope==1 and q!=c0 or scope==2 and q==c0:continue
                            z=Z2[q,k]
                            if cond==3 and q==c0:z=lp*(1-x/100)
                            if cond==2:
                                if q==c0:z=min(z,lp*(1-x/100)) if z==z else z
                                elif C[c0,k-1]>lp*(1-x/100):continue
                            if z==z and L[q,k]<=z:
                                if np.random.random()<miss:bl1=k+72
                                else:S[m]=q;P[m]=min(z,O[q,k]);W[m]=min(free,(1-(1-r))/parts if ef==1. else free);K[m]=k
                                break
            if k%12==0:
                lat=0.
                for m in range(M):
                    if S[m]>=0:lat+=W[m]*(C[S[m],k]/P[m]*F2-1)
                md=min(md,g*0+lat);full+=(1-W.sum()<.05)
        lat=0.
        for m in range(M):
            if S[m]>=0:lat+=W[m]*(C[S[m],b-1]/P[m]*F2-1)
        gap=max(gap,b-ls);R[p_,0]=(g+lat)*5000;R[p_,1]=g*5000;R[p_,2]=n;R[p_,3]=gap/288;R[p_,4]=md*5000;R[p_,5]=100*full*12/(b-a);R[p_,6]=nr
    return R
W_=pd.date_range('2020-07-01','2025-12-01',freq='MS');A1=np.array([w<pd.Timestamp('2023-01-02') for w in W_]);A2=np.array([w>=pd.Timestamp('2024-01-01') for w in W_])
D=None
def init():
    global D
    D=prep([80.,83.,85.])
def job(c):
    global D
    if D is None:init()
    T5,O,H,L,C,Z=D;r,parts,cond,x,scope,merge,ef,z2=c;o=[]
    for w in W_:
        a,b=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);o.append(sim(a,b,O,H,L,C,Z[0],Z[z2],r,parts,cond,x,scope,merge,ef,20,.25).mean(0))
    return c,np.array(o)
def nm(c):
    r,parts,cond,x,scope,merge,ef,z2=c
    if r==0 and ef==1:return 'ALL IN (app)'
    return (f'{100*r:.0f} % de côté' if ef==1 else f'ETH {100*ef:.0f} %, BTC {100*(1-r):.0f} %')+(f' en {parts}' if parts>1 else '')+', '+('tout de suite',f'après {x:.0f} j',f'à -{x:.0f} %',f'ordre fixe -{x:.0f} %')[cond]+', '+('1re zone','même crypto','autre crypto')[scope]+(', prix moyen' if merge else '')+('',' ≥83 %',' ≥85 %')[z2]
def show(v,base):
    d=v[:,0]-base[:,0];return f'{v[A1,0].mean():+6.0f} || {v[A2,0].mean():+6.0f} | moy {v[:,0].mean():+5.0f} | pire an {v[:,0].min():+6.0f} | 10 % pires {np.sort(v[:,0])[:7].mean():+6.0f} | latent max {v[:,4].min():+6.0f} (moy {v[:,4].mean():+5.0f}) | sans vente {v[:,3].mean():3.0f} j, max {v[:,3].max():3.0f} | ventes {v[:,2].mean():3.0f} | tout investi {v[:,5].mean():2.0f} % | mieux {100*(d>0).mean():3.0f} %'
HD='gain sur 1 an pour 5 000 € : départs 2020-22 || 2024-25 | …'
B0=(0.,1,0,0.,0,0,1.,0)
if __name__=='__main__':
    J=[B0]+[(r,1,0,0.,s,0,1.,0) for r in(.1,.2,.3,.4,.5) for s in(0,1,2)]
    J+=[(r,1,1,x,s,0,1.,0) for r in(.2,.3,.5) for x in(3.,7.,14.,30.) for s in(0,1)]
    J+=[(r,1,2,x,s,m,1.,0) for r in(.2,.3,.5) for x in(5.,10.,20.,30.) for s,m in((0,0),(1,0),(1,1))]
    import time;t0=time.time()
    with ProcessPoolExecutor(4) as e:R=dict(e.map(job,J,chunksize=3))
    import pickle;pickle.dump(R,open('../r26/c1.pkl','wb'));b=R[B0];print(HD);print(f'{nm(B0):46s}',show(b,b))
    for c in sorted(J[1:],key=lambda c:-R[c][:,0].mean()):print(f'{nm(c):46s}',show(R[c],b))
    print('fin',len(J),round(time.time()-t0),'s')
