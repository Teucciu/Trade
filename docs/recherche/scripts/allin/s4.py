# périodes d'un an, un départ par mois : acheter dès x % contre attendre 80 % ; achats ratés au hasard, 40 parcours chacun
from s3 import *
@nb.njit
def one(a,b,O,H,L,C,Z,N,miss):
    np.random.seed(3);R=np.zeros(N)
    for r in range(N):
        s=-1;f=0.;k0=0;g=0.;block=0
        for k in range(a,b):
            if s>=0:
                p=f*1.02/F2
                if H[s,k]>=p and k>k0:g+=max(p,O[s,k])/f*F2-1;s=-1
            elif k>=block:
                for q in range(2):
                    z=Z[q,k]
                    if z==z and L[q,k]<=z:
                        if np.random.random()<miss:block=k+72
                        else:s=q;f=min(z,O[q,k]);k0=k
                        break
        m=C[s,b-1]/f*F2-1 if s>=0 else 0.
        R[r]=(g+m)*5000
    return R
def j4(th):
    T5,O,H,L,C,Z=prep(th);W=pd.date_range('2020-07-01','2025-12-01',freq='MS');return th,[one(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z,40,m).mean() for m in(.0,.25,.5) for w in W],[w.year for w in W]
if __name__=='__main__':
    with ProcessPoolExecutor(3) as e:R={t:(np.array(v).reshape(3,-1),np.array(y)) for t,v,y in e.map(j4,(70.,73.,75.,77.,78.,79.,80.,81.,82.,83.,84.,85.))}
    b,y=R[80.];print('gain moyen sur 1 an (5 000 €) selon l année de départ | part des 66 périodes où 80 % fait mieux ou pareil (aucun raté / 25 % / 50 % ratés) | pire année')
    for t,(v,_) in R.items():print(f'{t:.0f} %',' '.join(f'{q}:{v[1][y==q].mean():+6.0f}' for q in range(2020,2026)),'| moy',' '.join(f'{x.mean():+5.0f}' for x in v),'| 80 mieux',' '.join(f'{100*(b[i]>=v[i]-1).mean():3.0f} %' for i in range(3)),'| pire',f'{v[1].min():+.0f}')
