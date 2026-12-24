# achat par achat (sans enchaînement) : même achat dans la zone 80 %, tout d'un coup contre 70 % + 30 % posés plus bas ; combien de temps, combien de gain
from c1 import *
@nb.njit
def exits(q,k0,f,O,H,L,r,x,mx):   # jours jusqu'à la vente, part investie, touche de la réserve
    u=1.02/F2;w=1-r;e=w/f;av=f;got=False;b=min(k0+mx,H.shape[1]);z=f*(1-x/100);kl=k0;lo=1.
    for k in range(k0,b):
        if k>kl and H[q,k]>=av*u:return (k-k0)/288,w*.02*5000,got,lo
        if not got and r>0 and L[q,k]<=z:
            p=min(z,O[q,k]) if k>k0 else z;e+=r/p;w=1.;av=1/e;got=True;kl=k
        lo=min(lo,1-w+w*(L[q,k]/av))
    return (b-k0)/288,np.nan,got,lo
if __name__=='__main__':
    T5,O,H,L,C,Z=prep([80.]);Z=Z[0];ev=[]
    for q in range(2):
        nxt=0
        for k in np.flatnonzero(L[q]<=Z[q]):
            if k>=nxt:ev.append((q,k,min(Z[q,k],O[q,k])));nxt=k+288    # au plus un achat par jour et par crypto
    print('achats',len(ev));y=np.array([T5[k] for _,k,_ in ev]);A=y<pd.Timestamp('2023-07-01').timestamp()
    B=np.array([exits(q,k,f,O,H,L,0.,5.,10**9)[:4] for q,k,f in ev],float)
    for r,x in((.2,5.),(.3,5.),(.5,5.),(.3,8.),(.3,10.),(.5,10.)):
        V=np.array([exits(q,k,f,O,H,L,r,x,10**9)[:4] for q,k,f in ev],float);o=[]
        for m in(A,~A):
            v,b=V[m],B[m];fin=np.isfinite(v[:,1])&np.isfinite(b[:,1]);g=v[:,2]>0
            o.append(f'réserve utilisée {100*g.mean():3.0f} % | gain par vente {np.nanmean(v[:,1]):3.0f} € (contre 100) | jours bloqués, moyenne {b[fin,0].mean():4.1f} → {v[fin,0].mean():4.1f} | si réserve utilisée {b[fin&g,0].mean():4.0f} → {v[fin&g,0].mean():4.0f} | plus de 30 j {100*(b[:,0]>30).mean():4.1f} → {100*(v[:,0]>30).mean():4.1f} % | pire baisse {100*b[:,3].min()-100:.0f} → {100*v[:,3].min()-100:.0f} %')
        print(f'{100*r:.0f} % à -{x:.0f} %\n   ','\n    '.join(o))
