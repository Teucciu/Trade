# objectif différent par crypto / selon la tendance (zones exactes, 84 %) ; fiabilité par crypto ; réinvestir les gains
from m5 import *
import m5
@nb.njit
def s6(O,H,L,C,Zt,Zl,Zh,ok,lk,G,mo,nm,rein):
    n=O.shape[1];R=np.zeros(nm);cv=np.zeros(n//288);tot=1.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;g=0.;M=1.
    for k in range(n):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if H[q,k]>=t:
                x=max(t,O[q,k])/f*F2-1;R[mo[k]]+=x*(tot if rein else 1.);tot+=x*(tot if rein else 1.);v+=1;q=-1;s0=-1
            else:st+=1
        if q<0:
            if lk[k]:
                b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k;g=G[s0,k]
        if k%288==287:cv[k//288]=tot-1+((C[q,k]/f*F2-1)*(tot if rein else 1.) if q>=0 else 0.)
    return cv,R,v,st/n
def j6(c):
    nm,gb,ge,ub,rein,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=m5.ZX;pk=lambda a:ZX[:,84-74+a];hs=np.zeros(24,np.bool_);hs[n1.SCH[S]]=1;G=np.array([[gb],[ge]])/100*np.ones(O.shape)
    if ub:G=np.where(bu,ub/100,G)
    return s6(O,H,L,C,pk(0),pk(-4),pk(4),ag|bu,looks(T5,hr,hs,sd,.15),G,n1.mo,n1.mo[-1]+1,rein)
if __name__=='__main__':
    n1.TH[:]=[84.];CF=[('+2 % partout',2.,2.,0,0)]+[(f'BTC +{a:g} %, ETH +{b:g} %',a,b,0,0) for a in(1.5,2.,3.) for b in(1.5,2.,2.5,3.,4.) if (a,b)!=(2.,2.)]+[(f'+{b:g} % au-dessus de la moyenne 200 j, sinon +2 %',2.,2.,b,0) for b in(1.5,2.5,3.,4.,5.)]+[('gains réinvestis',2.,2.,0,1)]
    ND=12
    with ProcessPoolExecutor(3,initializer=ini5) as e:R=list(e.map(j6,[c+(d,) for c in CF for d in range(ND)],chunksize=6))
    pr2(CF[:-1],R[:-ND],ND)
    # réinvestir : capital après 6, 12, 24 mois, pour chaque mois de départ et chaque tirage (gain encaissé + position au prix du jour)
    for lab,off in(('mise fixe',0),('gains réinvestis',len(CF)-1)):
        V=1+np.array([r[0] for r in R[off*ND:off*ND+ND]])
        for h in(182,365,730):
            X=np.array([(v[j+h]/v[j]-1 if off else v[j+h]-v[j]) for v in V for j in range(0,len(v)-h,30)])*100;print(f'{lab:18s} après {h//30:2d} mois : médiane {np.median(X):+5.0f} % | 1 départ sur 10 fait moins de {np.quantile(X,.1):+4.0f} % | en perte {100*(X<0).mean():2.0f} % | 1 sur 10 fait plus de {np.quantile(X,.9):+4.0f} %')
    ini5();T5,O,H,L,C,Z,hr,ag,bu=n1.D;ok=ag|bu;print('\nfiabilité : zones touchées (1 par 12 h), +2 % net en 72 h / encore bloqué après 30 j')
    for s,nm in enumerate(('BTC','ETH')):
        for a,b in((0,2023),(2023,2027)):
            o=[]
            for th in(78,80,82,84,86,88):
                z=m5.ZX[s,th-74];yy=pd.to_datetime(T5,unit='s').year.values;K=np.flatnonzero((L[s]<=z)&ok[s]&(yy>=a)&(yy<b));w=[];nx=0;t=[]
                for k in K:
                    if k<nx or k+8640>=len(T5):continue
                    f=min(z[k],O[s,k]);u=np.flatnonzero(H[s,k+1:k+8641]>=f*1.02/F2);w.append(u[0] if len(u) else 99999);nx=k+144
                w=np.array(w);o.append(f'{th} % : {100*(w<864).mean():.0f}/{100*(w>8640).mean():.0f} ({len(w)})')
            print(nm,'2020-22' if a==0 else '2023-26',' | '.join(o))
