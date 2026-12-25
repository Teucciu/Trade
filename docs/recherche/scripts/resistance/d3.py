# combien de cas faudrait-il pour prouver un petit progrès ? et : la cassure ajoutée au ALL IN (acheter aussi à la cassure d un plafond testé 2 fois)
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r26');from c1 import *
D=prep([80.]);T5,O,H,L,C,Z=D;Z=Z[0];BR=np.full_like(Z,np.nan)
for q,s in enumerate(('BTC','ETH')):
    Hh=h1(s);th,hh,cc=Hh['t'],Hh['h'],Hh['c']
    for i in range(760,len(th)):
        if th[i]<T5[0]:continue
        R=hh[i-336:i].max()
        if not(R*.965<=cc[i-1]<=R*.999) or hh[i-6:i].max()>=R:continue
        ix=np.flatnonzero(hh[i-336:i]>=R*.988);n=1+(np.diff(ix)>24).sum()
        if n>=2:
            k=np.searchsorted(T5,th[i]);BR[q,k:k+12]=R*1.003
@nb.njit
def run2(a,b,O,H,L,C,Z,BR,mode,N,miss):   # mode 0 : zones 80 seules ; 1 : zones + cassures ; 2 : cassures seules
    R=np.zeros(N)
    for p_ in range(N):
        np.random.seed(p_);q=-1;f=0.;g=0.;bl=0;kl=0
        for k in range(a,b):
            if q>=0:
                t=f*1.02/.998001
                if k>kl and H[q,k]>=t:g+=max(t,O[q,k])/f*.998001-1;q=-1
            if q<0 and k>=bl:
                for s in range(2):
                    z=Z[s,k];r=BR[s,k]
                    if mode!=2 and z==z and L[s,k]<=z:f0=min(z,O[s,k])
                    elif mode>0 and r==r and H[s,k]>=r and O[s,k]<=r*1.004:f0=max(r,O[s,k])
                    else:continue
                    if np.random.random()<miss:bl=k+72
                    else:q=s;f=f0;kl=k
                    break
        R[p_]=(g+(C[q,b-1]/f*.998001-1 if q>=0 else 0))*5000
    return R
W=pd.date_range('2020-07-01','2025-12-01',freq='MS');yr=np.array([w.year for w in W])
for m,n in enumerate(('zones à 80 % seules','zones + cassures de plafond','cassures seules')):
    v=np.array([run2(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z,BR,m,30,.25).mean() for w in W]);print(f'{n:30s} départs 2020-22 {v[yr<2023].mean():+6.0f} | 2024-25 {v[yr>=2024].mean():+6.0f} | 7 pires {np.sort(v)[:7].mean():+6.0f}')
