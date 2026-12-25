# filtre du couteau appliqué seulement en marché de fond baissier : 5 définitions, réglages voisins, témoins, achats ratés 0 / 25 / 50 %
from m2 import *
if __name__=='__main__':
    V=[(w,a) for w in(72,120,168) for a in(18,24,30,36,48)];cf=[{}]
    for ou in(None,'mm50','mm100','mm200','croix','mom90'):cf+=[dict(w=w,a=a,**({'ou':ou} if ou else {})) for w,a in V]
    best=[dict(w=120,a=30,ou=o,shift=int(s)) for o in('mm200','croix') for s in np.random.default_rng(4).integers(4,330,30)]
    with ProcessPoolExecutor(4,initializer=init3) as e:R=list(e.map(job,cf+best,chunksize=3))
    print('app'.ljust(28),f(R[0][1],R[0][2]))
    for ou in(None,'mm50','mm100','mm200','croix','mom90'):
        S=[(c,r,y) for c,r,y in R[1:len(cf)] if c.get('ou')==ou];r=np.mean([s[1] for s in S],0);y=np.mean([s[2] for s in S],0);mn=min(sum(s[2])/6.45 for s in S);print(f'sauf si {ou or "(toujours)"} : moy. 15'.ljust(28),f(r,y),f'(le moins bon {mn:+.0f})')
    for c in(dict(w=120,a=30,ou='mm200'),dict(w=120,a=30,ou='croix')):
        b=next((r,y) for q,r,y in R if q==c);t=[(r,y) for q,r,y in R[len(cf):] if q['ou']==c['ou']];print(c,f(*b))
        for n,g in(('2020-22',lambda r,y:r[0]),('2024-26',lambda r,y:r[1]),('7 pires',lambda r,y:r[2]),('continu/an',lambda r,y:sum(y)/6.45)):q=np.array([g(*x) for x in t]);print(f'   {n:10s}: vrai {g(*b):+.0f}, témoins {np.median(q):+.0f} (de {q.min():+.0f} à {q.max():+.0f}), rang {1+(q>g(*b)).sum()} sur {len(q)+1}')
