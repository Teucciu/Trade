# Tout sur une crypto après une baisse, revente vite (une règle simple) ; puis la zone de l’app avec un seul compte pour BTC + ETH
import numpy as np,pandas as pd,pickle,sys;from f import load;from numba import njit;from concurrent.futures import ProcessPoolExecutor
D={s:load(s) for s in('BTC','ETH')};t=D['BTC']['t'];assert (D['ETH']['t']==t).all();TS=lambda x:pd.Timestamp(x,tz='UTC').timestamp()
@njit(cache=True)
def style(O,H,L,hh,a,b,dip,g,TX,out,step):
    # une seule position à la fois, 5 500 €, sur la 1re crypto qui baisse de dip % sous son plus haut 24 h ; vente à +g net ; TX : sortie forcée
    k=-1;e=0.;t0=0;cash=0.;f=.998001;n=0;last=-1;w=0
    for i in range(a,b):
        if k>=0 and i>t0:
            T=e*(1+g)/f
            if H[k,i]>=T: cash+=5500*(max(T,O[k,i])/e*f-1);k=-1;n+=1
            elif TX>0 and i-t0>=TX: cash+=5500*(O[k,i]/e*f-1);k=-1;n+=1
        elif k<0:
            for q in (1,0):
                lv=hh[q,i]*(1-dip)
                if L[q,i]<=lv: k=q;e=min(lv,O[q,i]);t0=i;break
        if (i-a)%step==0 and w<len(out): out[w,0]=cash+(5500*(O[k,i]/e*f-1) if k>=0 else 0.);out[w,1]=cash;out[w,2]=k>=0;w+=1
    return n,w
@njit(cache=True)
def acct(O,H,L,lv,a,b,W,gap,G,TX,share,out,step,C,comp):
    # compte unique : W poids des paliers (somme 1) ; share : capital partagé entre les 2 cryptos (1er arrivé), sinon C pour chacune
    K=len(W);E=np.zeros((2,K));B=np.zeros((2,K),np.int64);Q=np.zeros((2,K));nb=np.zeros(2,np.int64);used=np.zeros((2,K),np.int64);cash=0.;f=.998001;n=0;w=0;inv=0.
    for i in range(a,b):
        for s in range(2):
            q=0
            while q<nb[s]:
                x=0.;T=E[s,q]*(1+G)/f
                if i>B[s,q]:
                    if H[s,i]>=T: x=max(T,O[s,i])
                    elif i-B[s,q]>=TX: x=O[s,i]
                if x>0:
                    cash+=Q[s,q]*(x/E[s,q]*f-1);n+=1
                    for z in range(q,nb[s]-1): E[s,z]=E[s,z+1];B[s,z]=B[s,z+1];Q[s,z]=Q[s,z+1]
                    nb[s]-=1
                else: q+=1
        eq=C+(cash if comp else 0.)
        for s in range(2):
            while nb[s]<K:
                if nb[s]==0: p=lv[s,i]
                else:
                    p=1e18
                    for z in range(nb[s]): p=min(p,E[s,z])
                    p*=1-gap
                if L[s,i]>p: break
                free=eq
                for r in range(2):
                    if share or r==s:
                        for z in range(nb[r]): free-=Q[r,z]
                sz=min(free,eq*W[nb[s]])
                if sz<eq*.05: break
                E[s,nb[s]]=min(p,O[s,i]);B[s,nb[s]]=i;Q[s,nb[s]]=sz;nb[s]+=1
        if (i-a)%step==0 and w<len(out):
            la=0.;iv=0.
            for s in range(2):
                for z in range(nb[s]): la+=Q[s,z]*(O[s,i]/E[s,z]*f-1);iv+=Q[s,z]
            out[w,0]=cash+la;out[w,1]=cash;out[w,2]=iv/eq;w+=1
    return n,w
A={k:np.vstack([D[s][k] for s in('BTC','ETH')]) for k in('o','h','l')};HH=np.vstack([pd.Series(D[s]['h']).rolling(288).max().shift(1).fillna(1e18).values for s in('BTC','ETH')]);LL=pickle.load(open('data/p1.pkl','rb'));LVA={th:np.vstack([LL[th,'BTC'],LL[th,'ETH']]) for th in(.74,.77)}
def rep(nm,o,n,comp=False,C=5500):
    i0=0;t='';days=len(o)
    for T0,lab in(('2020-07-01','2020+'),('2024-01-01','2024+')):
        k=int((TS(T0)-TS('2020-07-01'))//86400);v=o[k:,0] if not comp else np.log1p(o[k:,0]/C)*C
        s6=v[182:]-v[:-182];s3=v[21:]-v[:-21];dd=(np.maximum.accumulate(v)-v).max();t+=f' | {lab} 6 mois {s6.mean():+5.0f} perd {100*(s6<0).mean():2.0f}% p5 {np.quantile(s6,.05):+6.0f} | 3 sem {s3.mean():+4.0f}, ≥500 {100*(s3>=500).mean():2.0f}%, pire {s3.min():+6.0f} | chute max {-dd:+6.0f} investi {100*o[k:,2].mean():.0f}%'
    print(f'{nm:44s}{t}',flush=True)
a0=np.searchsorted(t,TS('2020-07-01'));b0=len(t);ND=(b0-a0)//288
if __name__=='__main__':
    print('Règle simple : tout sur une crypto après une baisse, revente vite, jamais à perte (ou au bout de x jours)')
    for dip,g,TX in((.02,.012,0),(.03,.012,0),(.04,.012,0),(.03,.02,0),(.03,.012,2016),(.03,.03,0),(.05,.02,0)):
        o=np.zeros((ND,3));n,_=style(A['o'],A['h'],A['l'],HH,a0,b0,dip,g,TX,o,288);rep(f'-{100*dip:.0f}% puis +{100*g:.1f}% {"jamais à perte" if not TX else "7 j max"} ({n} ventes)',o,n)
    print('\nZone de l’app, un seul compte de 5 500 €')
    J=[('5 500 € par crypto (11 000 € en tout, app)',.77,(1/3,)*3,.02,False)]
    for th in(.77,.74):
        for wn,w in(('1/3 1/3 1/3',(1/3,)*3),('1/2 1/2',(.5,.5)),('1/2 1/4 1/4',(.5,.25,.25)),('tout',(1.,)),('2/3 1/3',(2/3,1/3))):
            for g in((.02,.03,.04,.05) if th==.77 else (.02,.04)): J.append((f'{100*th:.0f} % partagé, {wn}, +{100*g:.0f} %',th,w,g,True))
    for nm,th,w,g,sh in J: o=np.zeros((ND,3));n,_=acct(A['o'],A['h'],A['l'],LVA[th],a0,b0,np.array(w),.02,g,2016,sh,o,288,5500.,False);rep(f'{nm} ({n} v)',o,n)
