# objectif abaissé : grille complète, seuils, cryptos, exécution 5 min, différence jour par jour (blocs de 60 j), départs décalés
import sys;sys.path.insert(0,'../r21');import os;os.chdir('../r21');from lib import *;from t3 import deepzone;import pandas as pd
F2=.999**2;ND=60*288
def prep(th,sh=0):
    Y={}
    for s in('BTC','ETH'):
        t,o,x,C=load(s);T5,O5,H5,L5,C5=m5(s);Y[s]=(t,o*(1-deepzone(C,th)/100),T5,O5,H5,L5,C5)
    T5=np.intersect1d(Y['BTC'][2],Y['ETH'][2]);T5=T5[T5>=1593561600];o=[]
    for s in Y:
        t,z,q,O5,H5,L5,C5=Y[s];i=np.searchsorted(q,T5);j=np.clip(np.searchsorted(t,T5-sh*300,'right')-1,0,len(t)-1);zz=np.where(T5-t[j]<7200,z[j],np.nan);o.append((O5[i],H5[i],L5[i],C5[i],zz))
    return T5,*[np.array([a[k] for a in o]) for k in range(5)]
@nb.njit
def sim(a,b,d1,u1,u2,use,O,H,L,C,Z):
    s=-1;f=0.;k0=0;g=0.;n=0;ls=0;eq=np.zeros((b-a)//288+1);hold=np.zeros(20000);md=0.
    for k in range(a,b):
        if s>=0:
            u=u1 if k-k0<d1 else u2;p=f*(1+u/100)/F2
            if H[s,k]>=p and k>k0:
                v=max(p,O[s,k]);g+=v/f*F2-1;hold[n]=(k-k0)/288;n+=1;s=-1
        if s<0:
            for q in range(2):
                if use>=0 and q!=use:continue
                z=Z[q,k]
                if z==z and L[q,k]<=z:
                    s=q;f=min(z,O[q,k]);k0=k;break
        if (k-a)%288==287:
            m=C[s,k]/f*F2-1 if s>=0 else 0.;eq[(k-a)//288]=g+m;md=min(md,m)
    return eq*5000,n,hold[:n].copy(),md*5000
def comp(D,per,d1,u2,use=-1,u1=2.):
    T5,O,H,L,C,Z=D;a,b=np.searchsorted(T5,per);r=[]
    for off in range(0,120*288,10*288):   # départs décalés
        e0,n0,h0,m0=sim(a+off,b,10**9,u1,u1,use,O,H,L,C,Z);e1,n1,h1_,m1=sim(a+off,b,int(d1*288),u1,u2,use,O,H,L,C,Z);df=np.diff(np.r_[0,e1-e0])[:-1];k=len(df)//60;B=df[:k*60].reshape(k,60).sum(1);r.append((e0[-2],e1[-2],B.sum()/(B.std()*np.sqrt(k)+1e-9),n0,n1,(h0>14).mean()*100 if n0 else 0,(h1_>14).mean()*100 if n1 else 0,h0.max() if n0 else 0,h1_.max() if n1 else 0,m0,m1))
    return np.mean(r,0),np.min([x[1]-x[0] for x in r]),np.mean([x[1]>x[0] for x in r])
PER=[[pd.Timestamp(a).timestamp(),pd.Timestamp(b).timestamp()] for a,b in(('2020-07-01','2024-01-01'),('2024-01-01','2026-12-17'))]
if __name__=='__main__':
    D=prep(80.);print('seuil 80, deux cryptos : écart total en € (t ; part des 12 départs gagnants)  2020-23 || 2024-26');
    for u2 in(.2,.5,1.,1.5):
        for d in(2,3,5,7,10,14,21):
            o=[]
            for p in PER:m,mn,w=comp(D,p,d,u2);o.append(f'{m[1]-m[0]:+6.0f} (t {m[2]:+.1f} ; {100*w:3.0f} %)')
            print(f'  +{u2} % après {d:2d} j : ',' || '.join(o))
    print('détail +0,5 % après 7 j : app → abaissé : gain, ventes, part > 14 j, attente max, pire perte latente')
    for th in(75.,77.,80.,82.,83.):
        Dt=prep(th)
        for nm,use in(('BTC+ETH',-1),('BTC',0),('ETH',1)):
            o=[]
            for p in PER:m,mn,w=comp(Dt,p,7,.5,use);o.append(f'{m[0]:+6.0f}→{m[1]:+6.0f} ({100*w:3.0f} %) {m[3]:.0f}→{m[4]:.0f} v, >14 j {m[5]:.0f}→{m[6]:.0f} %, max {m[7]:.0f}→{m[8]:.0f} j, pire {m[9]:.0f}→{m[10]:.0f}')
            print(f'  seuil {th:.0f} {nm:8s}',' || '.join(o))
