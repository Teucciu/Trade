# zone à 80 % juste sous un support fort : test contre 300 jeux de supports déplacés
import os,sys;sys.path.insert(0,os.getcwd());import sr;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;from t3 import deepzone;from concurrent.futures import ProcessPoolExecutor
@nb.njit
def near(ih,z,X,V,n,N,w,f):   # distance du niveau le plus proche au-dessus et au-dessous (%), niveaux X (indices) V (prix)
    a=np.full(len(ih),9.);b=np.full(len(ih),9.)
    for q in range(len(ih)):
        for k in range(len(X)):
            if X[k]+w<ih[q] and X[k]>=ih[q]-N:
                d=(V[k]*f[q]/z[q]-1)*100
                if d>0:a[q]=min(a[q],d)
                else:b[q]=min(b[q],-d)
    return a,b
def job(a):
    s,th=a;t,o,x,C=load(s);H=h1(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*31);t,o,C=t[k],o[k],C[k];d=deepzone(C,th);k=np.isfinite(d)&(d<=8);t,o,d=t[k],o[k],d[k];z=o*(1-d/100)
    W,S,D,_=touch(O5,H5,L5,C5,np.searchsorted(T5,t),z,72,12*24*30,G);k=W>=0;t,z,S,d=t[k],z[k],S[k],d[k];i=np.searchsorted(H['t'],t);rng=np.random.default_rng(int(s=='ETH'));mo=t//(86400*14);u=np.unique(mo,return_inverse=True)[1];o_={}
    for w in(24,48,96):
        PL,PH=sr.piv(H['l'],w,-1.),sr.piv(H['h'],w,1.);X=np.r_[np.flatnonzero(PL),np.flatnonzero(PH)];V=np.r_[H['l'][PL],H['h'][PH]]
        r=[near(i,z,X,V,0,2160,w,np.ones(len(z)))]
        for _ in range(100 if th==80 else 0):r.append(near(i,z,X,V,0,2160,w,(1+rng.choice([-1,1],u.max()+1)*rng.uniform(.025,.08,u.max()+1))[u]))
        o_[w]=np.array(r,np.float32)
    return th,t,S,d,o_
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:Q=list(e.map(job,[(s,th) for th in(80,75) for s in('BTC','ETH')]))
    for th in(80,75):
        q=[r for r in Q if r[0]==th];t=np.concatenate([r[1] for r in q]);S=np.concatenate([r[2] for r in q]);bl=((S<0)|(S>4032))*1.;ok=((S>=0)&(S<=864))*1.;print(f'zone {th} % : {len(t)} achats, bloqués >14 j {100*bl.mean():.1f} %')
        P=[t<1704067200,t>=1704067200]
        for w in(24,48,96):
            R=np.concatenate([r[4][w] for r in q],2)
            for nm,f in(('niveau 0 à 1,2 % au-dessus',lambda a,b:a<=1.2),('niveau 0 à 2 % au-dessus',lambda a,b:a<=2),('au-dessus ET rien dessous (3 %)',lambda a,b:(a<=1.5)&(b>3)),('niveau 0 à 1,2 % au-dessous',lambda a,b:b<=1.2),('rien dessous (5 %)',lambda a,b:b>5)):
                o=[]
                for y_,lb in((bl,'bloqué'),(ok,'+2 % 3 j')):
                    v=np.array([[100*(y_[p&f(a,b)].mean()-y_[p&~f(a,b)].mean()) if (p&f(a,b)).sum()>30 else np.nan for p in P] for a,b in R]);n=v[1:]
                    o.append(lb+' '+' || '.join(f'{v[0,j]:+5.1f} pts'+(f' (hasard {np.nanmean(n[:,j]):+4.1f} ±{2*np.nanstd(n[:,j]):.1f})' if len(n) else '') for j in(0,1)))
                print(f'  force {2*w//24:2d} j {nm:32s} n {int(f(*R[0]).sum()):5d} | '+' | '.join(o))
