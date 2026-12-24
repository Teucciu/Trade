# ALL IN : quel seuil d'entrée ? Chaque achat est raté au hasard 1 fois sur 4 et chaque départ est tiré au sort : 300 parcours par seuil
from s2 import *;from concurrent.futures import ProcessPoolExecutor
@nb.njit
def mc(a,b,u,use,O,H,L,C,Z,N,seed,miss):
    np.random.seed(seed);R=np.zeros((N,6))
    for r in range(N):
        s=-1;f=0.;k0=0;g=0.;n=0;lng=0;md=0.;inv=0;block=0;st=a+np.random.randint(0,180*288)
        for k in range(st,b):
            if s>=0:
                p=f*(1+u/100)/F2;inv+=1;md=min(md,L[s,k]/f-1)
                if H[s,k]>=p and k>k0:
                    g+=max(p,O[s,k])/f*F2-1;n+=1;lng+=(k-k0)>14*288;s=-1
            elif k>=block:
                for q in range(2):
                    if use>=0 and q!=use:continue
                    z=Z[q,k]
                    if z==z and L[q,k]<=z:
                        if np.random.random()<miss:block=k+12*6   # raté : on attend 6 h
                        else:s=q;f=min(z,O[q,k]);k0=k
                        break
        yr=(b-st)/288/365;m=C[s,b-1]/f*F2-1 if s>=0 else 0.
        R[r]=((g+m)*5000/yr,g*5000/yr,n/yr,100*lng/max(1,n),md*100,100*inv/(b-st))
    return R
def job(a):
    th,use,u=a;D=prep(th);T5,O,H,L,C,Z=D;return a,[mc(*np.searchsorted(T5,p),u,use,O,H,L,C,Z,300,7,.25) for p in PER]
if __name__=='__main__':
    J=[(float(t),u,2.) for u in(-1,0,1) for t in(70,74,76,78,79,80,81,82,83,84,85,86,88)]
    print('gain par an sur 5 000 € (moyenne ; 10 % pires) | ventes/an | part > 14 j | pire baisse (médiane) | temps investi   2020-23 || 2024-26')
    with ProcessPoolExecutor(3) as e:
        for (th,use,u),r in e.map(job,J):print(f"{['BTC+ETH','BTC','ETH'][use+1]:8s} {th:.0f} %",' || '.join(f'{x[:,0].mean():+6.0f} ; {np.quantile(x[:,0],.1):+6.0f} | {x[:,2].mean():4.0f} | {x[:,3].mean():4.1f} % | {np.median(x[:,4]):4.0f} % | {x[:,5].mean():3.0f} %' for x in r),flush=True)
