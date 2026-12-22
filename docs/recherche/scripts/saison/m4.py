# Qualité des zones à nombre d'achats égal, moins bruité que l'argent : jours immobilisés par achat (plafond 90 j) et part > 30 j ; écart avec 'app' par tirage de blocs de 2 mois
from m2 import *
from concurrent.futures import ProcessPoolExecutor
NB=(1100,950,820,700,600,520,450,380);TH=np.arange(.56,.985,.005)
def one(n):
    P=PS[n];Zs=[zone(P,th) for th in TH];c=np.array([len(z) for z in Zs]);M=int((TS('2026-12-01')-TS('2020-07-01'))//(61*86400))+1;o=np.zeros((len(NB),M,5))
    for a,nb in enumerate(NB):
        R=Zs[int(np.argmin(abs(c-nb)))];b=((R[:,0]-TS('2020-07-01'))//(61*86400)).astype(int);w=R[:,2]
        for k,v in enumerate((np.ones(len(w)),np.minimum(w,2160)/24,w<=72,w<=168,w>720)): np.add.at(o[a,:,k],b,v)
    return n,o
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: D=dict(ex.map(one,list(PS)))
    ref=D['app'];rng=np.random.default_rng(1);M=ref.shape[1];sp=int((TS('2024-01-01')-TS('2020-07-01'))//(61*86400))
    f=lambda o,ix:(o[:,ix].sum(1)[:,1:]/o[:,ix].sum(1)[:,:1]).mean(0)
    for n,o in D.items():
        r=f'{n:9s}'
        for ix in(np.arange(sp),np.arange(sp,M)):
            v=f(o,ix);B=np.array([(lambda q:f(o,q)-f(ref,q))(rng.choice(ix,len(ix))) for _ in range(400)]);r+=f' | jours {v[0]:.2f} (Δ {v[0]-f(ref,ix)[0]:+.2f} ± {B[:,0].std():.2f}) 3j {100*v[1]:.1f}% ({100*(v[1]-f(ref,ix)[1]):+.1f} ± {100*B[:,1].std():.1f}) 7j {100*v[2]:.1f}% ({100*(v[2]-f(ref,ix)[2]):+.1f} ± {100*B[:,2].std():.1f}) >30j {100*v[3]:.1f}% ({100*(v[3]-f(ref,ix)[3]):+.1f} ± {100*B[:,3].std():.1f})'
        print(r)
