# épisodes de blocage indépendants ; prix de revente après la réserve ; témoins ; 3 paliers de l'app ; écart continu par blocs de 60 jours
import c1;from c1 import *;from c4 import exits;import time
@nb.njit
def simu(a,b,O,H,L,C,Z,r,x,u1,u2,N,miss,fixe):   # une position, réserve par ordre fixe, objectif u1 seul puis u2 sur le prix moyen
    D_=(b-a)//288;E=np.zeros((N,D_));
    for p_ in range(N):
        np.random.seed(77+p_);g=0.;bl=0;bl1=0;q=-1;w=0.;e=0.;f=0.;kl=0;got=False
        for k in range(a,a+D_*288):
            if q>=0:
                av=w/e;t=av*(1+(u2 if got else u1)/100)/F2
                if H[q,k]>=t and k>kl:g+=w*(max(t,O[q,k])/av*F2-1);q=-1
            if q<0:
                if k>=bl:
                    for s in range(2):
                        z=Z[s,k]
                        if z==z and L[s,k]<=z:
                            if np.random.random()<miss:bl=k+72
                            else:q=s;f=min(z,O[s,k]);w=1-r;e=w/f;kl=k;got=False
                            break
            elif not got and r>0 and k>kl and k>=bl1 and L[q,k]<=f*(1-x/100):
                if np.random.random()<miss:bl1=k+72
                else:e+=r/min(f*(1-x/100),O[q,k]);w=1.;got=True;kl=k
            if (k-a)%288==287:E[p_,(k-a)//288]=(g+(w*(C[q,k]/(w/e)*F2-1) if q>=0 else 0.))*5000
    return E
def yr(E):   # gain sur 1 an, un départ tous les 10 jours, sur un compte qui tourne depuis le début
    return None
if __name__=='__main__':
    t0=time.time();D=prep([80.,75.]);T5,O,H,L,C,ZZ=D;Z=ZZ[0];ev=[]
    print('1) blocages de plus de 14 jours, regroupés en épisodes : achat | tout d un coup → 70/30 à -5 % → 50/50 à -5 % → 70/30 à -10 % (jours)')
    for q in range(2):
        nxt=0
        for k in np.flatnonzero(L[q]<=Z[q]):
            if k<nxt:continue
            f=min(Z[q,k],O[q,k]);a=exits(q,k,f,O,H,L,0.,5.,10**9);nxt=k+288
            if a[0]>14:
                v=[exits(q,k,f,O,H,L,r,x,10**9)[0] for r,x in((.3,5.),(.5,5.),(.3,10.))];nxt=k+int(a[0]*288);print('  ',['BTC','ETH'][q],pd.Timestamp(T5[k],unit='s').date(),f'{f:7.0f} : {a[0]:4.0f} → '+' → '.join(f'{i:4.0f}' for i in v),f'| au plus bas {100*a[3]-100:.0f} %')
    per=[np.searchsorted(T5,[pd.Timestamp(i).timestamp(),pd.Timestamp(j).timestamp()]) for i,j in(('2020-07-01','2023-07-01'),('2023-07-01','2026-12-17'))]
    Y=lambda r,x,u1,u2:[simu(a,b,O,H,L,C,Z,r,x,u1,u2,40,.25,1).mean(0) for a,b in per];base=Y(0.,5.,2.,2.)
    def cmp_(v):
        o=[]
        for e,b in zip(v,base):
            d=np.diff(np.r_[0,e-b]);k=len(d)//60;B=d[:k*60].reshape(k,60).sum(1);n=len(d)/365;o.append(f'{e[-1]/n:+5.0f} €/an, écart {(e[-1]-b[-1])/n:+5.0f} (t {B.mean()/(B.std(ddof=1)/np.sqrt(k)):+.1f}), pire creux {(e-np.maximum.accumulate(np.r_[0,e])[1:]).min():+6.0f}')
        return ' || '.join(o)
    print('\n2) compte continu : juil. 2020-juin 2023 || juil. 2023-déc. 2026');print(f'{"ALL IN":44s}',cmp_(base))
    for r,x,u2 in((.3,95.,2.),(.3,5.,1.),(.3,5.,1.5),(.3,5.,2.),(.3,5.,3.),(.3,5.,4.),(.3,8.,2.),(.3,10.,2.),(.2,5.,2.),(.4,5.,2.),(.5,5.,1.),(.5,5.,2.),(.5,5.,3.),(.5,10.,2.)):
        print(f'{("témoin : réserve jamais utilisée" if x>90 else f"{100*r:.0f} % à -{x:.0f} %, puis +{u2} % du prix moyen"):44s}',cmp_(Y(r,x,2.,u2)))
    c1.D=(T5,O,H,L,C,ZZ);b=c1.job(B0)[1];print('\n3) sur 1 an, comme les tests précédents');print(f'{"ALL IN":44s}',show(b,b)[:230])
    for n,c in(('3 paliers de l app (75 %, -2 %, séparés)',(2/3,2,2,2.,1,0,1.,1)),('3 paliers, vendus au prix moyen',(2/3,2,2,2.,1,1,1.,1)),('70/30, ordre fixe -5 %',(.3,1,3,5.,1,1,1.,0)),('témoin : 70 % investis, 30 % jamais',(.3,1,3,95.,1,1,1.,0))):print(f'{n:44s}',show(c1.job(c)[1],b)[:230])
    print('fin',round(time.time()-t0))
