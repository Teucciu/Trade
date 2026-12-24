# 3 paliers (et 2) : revendus un par un ou ensemble au prix moyen ; plusieurs écarts, seuils et taux d'achats ratés
import c1;from c1 import *;import time
TH=[80.,75.,77.]
def ini():c1.D=prep(TH)
def w(a):
    p,x,z2,m,miss=a;T5,O,H,L,C,Z=c1.D;o=[]
    for d in W_:
        i,j=np.searchsorted(T5,[d.timestamp(),(d+pd.DateOffset(years=1)).timestamp()]);o.append(sim(i,j,O,H,L,C,Z[0],Z[max(z2,0)],p/(p+1),p,3 if z2<0 else 2,x,1,m,1.,20,miss).mean(0))
    return a,np.array(o)
if __name__=='__main__':
    t0=time.time();J=[(p,x,z,m,ms) for ms in(.25,0.) for p in(1,2) for z in(1,0,-1) for x in(2.,3.,5.) for m in(0,1)]
    with ProcessPoolExecutor(4,initializer=ini) as e:R=dict(e.map(w,J,chunksize=3))
    f=lambda v:f'{v[A1,0].mean():+5.0f}/{v[A2,0].mean():+5.0f}/{np.sort(v[:,0])[:7].mean():+5.0f}'
    print('départs 2020-22 / 2024-25 / 7 pires    revendus un par un → ensemble au prix moyen (+2 % net) | départs où ensemble fait mieux')
    for a in J:
        if a[3]==0:
            u,v=R[a],R[(*a[:3],1,a[4])];print(f'ratés {100*a[4]:2.0f} %, {a[0]+1} paliers, {("zone 80","zone 75","","ordre fixe")[a[2]]:10s} -{a[1]:.0f} % : {f(u)} → {f(v)} | {100*(v[:,0]>u[:,0]).mean():3.0f} %')
    print('fin',round(time.time()-t0))
