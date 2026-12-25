# solidité : coupe au temps et filtre de tendance, réglages voisins, écart apparié avec l'app sur un compte continu (blocs de 3 mois), sans et avec achats ratés
import s2;from s2 import *
@nb.njit
def path(a,b,O,H,L,C,Z,B,filt,ts0,ts1,bear_only,miss,seed,g):
    np.random.seed(seed);q=-1;f=0.;kl=0;bl=0;G=0.;out=np.zeros((b-a)//288+1);n=0;w=0
    for k in range(a,b):
        if q>=0 and k>kl:
            t=f*(1+g)/F2;x=0.;ts=ts1 if B[q,k] else ts0
            if H[q,k]>=t:x=max(t,O[q,k])
            elif ts>0 and k-kl>=ts:x=O[q,k]
            if x>0:G+=x/f*F2-1;n+=1;w+=x>f;q=-1
        if q<0 and k>=bl:
            for s in range(2):
                z=Z[s,k]
                if z==z and L[s,k]<=z and (not filt or B[s,k]):
                    if np.random.random()<miss:bl=k+72
                    else:q=s;f=min(z,O[s,k]);kl=k
                    break
        if (k-a)%288==287:out[(k-a)//288]=G+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return out[:(b-a)//288],n,w
def run4(c):
    n,th,reg,filt,t0,t1,miss=c;T5,O,H,L,C,Z,F=s2.D;B=F[reg];r=[path(0,len(T5),O,H,L,C,Z[th],B,filt,int(t0*288),int(t1*288),False,miss,s,.02) for s in range(24 if miss else 1)];return c,np.mean([x[0] for x in r],0)*5000,np.mean([x[1] for x in r]),np.mean([x[2] for x in r])
if __name__=='__main__':
    cf=[]
    for miss in(.25,0.):
        cf.append(('app',80.,'mom28',False,0,0,miss))
        for d in(2,3,4,5,7,10):cf.append((f'coupe {d} j',80.,'mom28',False,d,d,miss))
        for d in(3,5,7):cf.append((f'coupe {d} j si marché baissier',80.,'mom28',False,d,0,miss))
        for r in('mm20','mm50','mom28','mm100'):cf.append((f'zones si {r}',80.,r,True,0,0,miss))
        for d in(3,5,7):cf.append((f'zones si mom28 + coupe {d} j',80.,'mom28',True,d,d,miss));cf.append((f'zones si mom28 + coupe {d} j si retournement',80.,'mom28',True,d,0,miss))
        for th in(78.,82.):cf+=[(f'app seuil {th:.0f}',th,'mom28',False,0,0,miss),(f'seuil {th:.0f} coupe 5 j',th,'mom28',False,5,5,miss),(f'seuil {th:.0f} si mom28',th,'mom28',True,0,0,miss)]
    with ProcessPoolExecutor(4,initializer=init) as e:R=list(e.map(run4,cf))
    nd=len(R[0][1]);day=pd.date_range('2020-07-01',periods=nd);y=day.year.values;rng=np.random.default_rng(0)
    for miss in(.25,0.):
        RR=[r for r in R if r[0][-1]==miss];b=np.diff(RR[0][1],prepend=0);print(f'\nachats ratés {100*miss:.0f} %'+' '*24+'€/an 2020-23 || 2024-26 | écart avec l app par an (marge) | pire creux | ventes/an, gagnantes | par année 2020..2026')
        for c,v,n,w in RR:
            p=np.diff(v,prepend=0);d=p-b;bk=d[:nd//91*91].reshape(-1,91).sum(1);bs=[bk[rng.integers(0,len(bk),len(bk))].mean() for _ in range(400)];dd=(v-np.maximum.accumulate(np.maximum(v,0))).min();e1,e2=y<2024,y>=2024
            print(f'{c[0]:42s} {p[e1].sum()/e1.sum()*365:+6.0f} || {p[e2].sum()/e2.sum()*365:+6.0f} | {bk.mean()*365/91:+5.0f} (±{2*np.std(bs)*365/91:.0f}) | {dd:+6.0f} | {n/nd*365:3.0f}, {100*w/max(n,1):3.0f} % | '+' '.join(f'{p[y==q].sum():+6.0f}' for q in range(2020,2027)))
