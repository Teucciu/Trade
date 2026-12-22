# Tout le capital d'un coup dans la zone, vente à +g % net, contre 3 paliers. Bougies 5 min, frais 0,1 % par ordre, 5 500 € par crypto.
import os,sys,pickle,numpy as np,pandas as pd;from f import load;from numba import njit;from concurrent.futures import ProcessPoolExecutor
@njit(cache=True)
def sim(o,h,l,c,lv,a,b,NP,gap,g,sl,TX,fee,comp):
    # sl>0 : stop à −sl % ; TX : durée max (bougies 5 min), 0 = jamais ; comp : gains réinvestis. → gain €, ventes, gagnantes, pire perte en cours, part du temps investi
    cap=5500.;E=np.zeros(NP);B=np.zeros(NP,np.int64);Q=np.zeros(NP);k=0;cash=0.;n=0;win=0;f=(1-fee)**2;worst=0.;inm=0;peak=cap;dd=0.
    for i in range(a,b):
        q=0
        while q<k:
            s=0.;T=E[q]*(1+g)/f
            if i>B[q]:
                S=E[q]*(1-sl)
                if sl>0 and l[i]<=S: s=min(S,o[i])
                elif h[i]>=T: s=max(T,o[i])
                elif TX>0 and i-B[q]>=TX: s=o[i]
            if s>0:
                r=s/E[q]*f-1;cash+=Q[q]*r;n+=1;win+=r>0
                for z in range(q,k-1): E[z]=E[z+1];B[z]=B[z+1];Q[z]=Q[z+1]
                k-=1
            else: q+=1
        size=max(0.,cap+(cash if comp else 0.))/NP
        if k==0 and l[i]<=lv[i]: E[0]=min(o[i],lv[i]);B[0]=i;Q[0]=size;k=1
        while 0<k<NP:
            nx=E[:k].min()*(1-gap)
            if l[i]>nx: break
            E[k]=min(o[i],nx);B[k]=i;Q[k]=size;k+=1
        lat=0.
        for z in range(k): lat+=Q[z]*(l[i]/E[z]*f-1)
        inm+=k>0;worst=min(worst,lat);eq=cap+cash+lat;peak=max(peak,eq);dd=max(dd,(peak-eq)/peak)
    lat=0.
    for z in range(k): lat+=Q[z]*(c[b-1]/E[z]*f-1)
    return cash+lat,n,win,worst,inm/(b-a),dd*100
def prep():
    os.chdir('../r13');sys.path.insert(0,'.');from t4 import lev,X
    GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];R={}
    for th in(.70,.74,.77,.80):
        for s in X: R[th,s]=(X[s]['t'],lev((GR,P),s,th)[0])
    os.chdir('../r14');O={}
    for (th,s),(t,v) in R.items():
        d=load(s);i=np.searchsorted(t,d['t'],side='right')-1;w=v[i.clip(0)].copy();w[d['t']-t[i.clip(0)]>=3600]=np.nan;O[th,s]=np.nan_to_num(w,nan=-1.)
    pickle.dump(O,open('data/p1.pkl','wb'))
def go(a):
    nm,th,kw=a;L=pickle.load(open('data/p1.pkl','rb'));W=288*182;p=dict(NP=3,gap=.02,g=.02,sl=0.,TX=2016,fee=.001,comp=False);p.update(kw);t=''
    for T0 in('2020-07-01','2024-01-01'):
        r=[]
        for s in('BTC','ETH'):
            d=load(s);k0=np.searchsorted(d['t'],pd.Timestamp(T0).timestamp());r.append(np.array([sim(d['o'],d['h'],d['l'],d['c'],L[th,s],q,q+W,**p) for q in range(k0,len(d['t'])-W,2016)]))
        z=np.vstack(r);t+=f" | {z[:,0].mean():+5.0f} (B{r[0][:,0].mean():+5.0f} E{r[1][:,0].mean():+5.0f}) perd {100*(z[:,0]<0).mean():2.0f}% p5 {np.quantile(z[:,0],.05):+6.0f} pire en cours {z[:,3].min():+6.0f} v{z[:,1].mean():3.0f} g{100*z[:,2].sum()/max(1,z[:,1].sum()):.0f}%"
    return f'{nm:36s}{t}'
if __name__=='__main__':
    prep();G=(.02,.03,.04,.05,.06,.07,.08,.10);J=[('3 paliers +2 % (app)',.77,{})]
    J+=[(f'3 paliers +{100*g:.0f} %',.77,dict(g=g)) for g in G[1:]]
    J+=[(f'tout d’un coup +{100*g:.0f} %, 7 j',.77,dict(NP=1,g=g)) for g in G]
    J+=[(f'tout d’un coup +{100*g:.0f} %, 30 j',.77,dict(NP=1,g=g,TX=8640)) for g in G]
    J+=[(f'tout d’un coup +{100*g:.0f} %, sans limite',.77,dict(NP=1,g=g,TX=0)) for g in G]
    J+=[(f'tout d’un coup +{100*g:.0f} %, stop −{100*s:.0f} %',.77,dict(NP=1,g=g,sl=s)) for g in(.02,.04,.06) for s in(.03,.05,.08)]
    J+=[(f'seuil {100*th:.0f} %, tout d’un coup +{100*g:.0f} %, 7 j',th,dict(NP=1,g=g)) for th in(.70,.74,.80) for g in(.02,.03,.05)]
    with ProcessPoolExecutor(4) as ex:
        for x in ex.map(go,J): print(x,flush=True)
