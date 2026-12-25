# plus de cryptos : fiabilité des zones sur chacune, puis compte ALL IN (bougies 1 h, une position à la fois)
import numpy as np,numba as nb,pandas as pd,os,sys
from concurrent.futures import ProcessPoolExecutor
F2=.999**2;N0=[n for n in 'BTC ETH SOL XRP BNB ADA DOGE LINK LTC AVAX DOT TRX UNI ETC ATOM BCH NEAR XLM'.split() if os.path.exists(f'z1-{n}.bin')]
A={n:np.fromfile(f'z1-{n}.bin').reshape(-1,8) for n in N0};T=np.arange(1593561600,max(a[-1,0] for a in A.values())+1,3600)
def mat(c):
    M=np.full((len(N0),len(T)),np.nan)
    for i,n in enumerate(N0):a=A[n];M[i,((a[:,0]-T[0])//3600).astype(int)]=a[:,c]
    return M
O,H,L,C,Z75,Z80,Z84=[mat(c) for c in range(1,8)];d=pd.read_pickle('cb-BTC.pkl')
Cd=pd.DataFrame(C.T).ffill();MOM=(Cd.shift(1)>Cd.shift(1+672)).values.T;BM=np.repeat(MOM[:1],len(N0),0)
@nb.njit
def sim(a,b,ids,O,H,L,C,Z,ok,g,ts,late,miss,N):
    R=np.zeros((N,4))
    for p in range(N):
        np.random.seed(p);q=-1;f=0.;kl=0;G=0.;n=0;st=0;bl=0;last=0.
        for k in range(a,b):
            if q>=0:
                if C[q,k]==C[q,k]:
                    last=C[q,k];x=0.
                    if H[q,k]>=f*(1+g)/F2:x=max(f*(1+g)/F2,O[q,k])
                    elif ts>0 and k-kl>=ts:x=O[q,k]
                    if x>0:G+=x/f*F2-1;n+=1;q=-1;continue
                st+=k-kl>720
            if q<0 and k>=bl:
                m=0;w=-1
                for s in ids:
                    if Z[s,k]==Z[s,k] and L[s,k]<=Z[s,k] and ok[s,k]:
                        m+=1
                        if np.random.random()<1/m:w=s
                if w>=0:
                    if np.random.random()<miss:bl=k+6
                    else:q=w;f=C[w,k] if late else min(Z[w,k],O[w,k]);kl=k;last=C[w,k]
        R[p]=np.array([G+(last/f*F2-1 if q>=0 else 0.),G,n,st/(b-a)])
    return R
if __name__=='__main__':
    print('fiabilité des zones à 80 % (1 arrivée par 12 h) : +2 % net en 3 jours / bloqué > 30 j')
    for lab,m0 in(('2020-23',T<1704067200),('2024-26',T>=1704067200)):
        r=[]
        for i,n in enumerate(N0):
            hit=[];nx=0
            for k in np.flatnonzero((L[i]<=Z80[i])&m0):
                if k<nx or k+720>=len(T):continue
                f=min(Z80[i,k],O[i,k]);w=np.flatnonzero(H[i,k+1:k+721]>=f*1.02/F2);hit.append(w[0] if len(w) else 9999);nx=k+12
            h=np.array(hit);r.append(f'{n} {100*(h<72).mean():.0f}/{100*(h>720).mean():.0f} ({len(h)})')
        print(lab,' '.join(r))
    W=pd.date_range('2020-07-01','2025-11-01',freq='MS');wy=np.array([w.year for w in W]);al=np.ones_like(MOM);U={'BTC+ETH':['BTC','ETH'],'+SOL XRP':['BTC','ETH','SOL','XRP'],'+SOL XRP BNB ADA DOGE LINK':['BTC','ETH','SOL','XRP','BNB','ADA','DOGE','LINK'],'toutes':N0}
    for late in(False,True):
        print('\nachat au prix de la zone' if not late else '\nachat à la main, à la fin de l heure où la zone est touchée')
        for un,ns in U.items():
            ids=np.array([N0.index(n) for n in ns])
            for lab,ok,ts in(('jamais à perte',al,0),('coupe 7 j',al,168),('si tendance 28 j',MOM,0),('tendance BTC + coupe 7 j',BM,168)):
                v=np.array([sim(*np.searchsorted(T,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),ids,O,H,L,C,Z80,ok,.02,ts,late,.25,12).mean(0) for w in W]);x=5000*v[:,0];print(f'{un:27s} {lab:25s} | {x[wy<2023].mean():+6.0f} || {x[wy>=2024].mean():+6.0f} | 7 pires {np.sort(x)[:7].mean():+6.0f} | ventes {v[:,2].mean():3.0f} | bloqué {100*v[:,3].mean():2.0f} % | '+' '.join(f'{x[wy==y].mean():+6.0f}' for y in range(2020,2026)),flush=True)
