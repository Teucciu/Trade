# de combien le prix a-t-il manqué la zone ETH juste avant les longs blocages ? et effet d'un ordre un peu plus haut ou plus bas (prix décalé de quelques dixièmes)
from bt import *;import bt
def jg(c):
    a,b,off,pm,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;cl=lambda v:max(0,min(18,v));pk=lambda x:np.stack([ZX[0,cl(a-74+x)],ZX[1,cl(b-74+x)]])*np.float32(1+off/100);z0,z1,z2=pk(0),pk(-4),pk(4);ok=ag|bu;hs=np.zeros(24,np.bool_);hs[n1.SCH[SC[0]]]=1;lk=looks(T5,hr,hs,sd,.15);o=[]
    for w in WW[:-1]:
        i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);o.append(s5(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],pm,sd*1000+w.month+w.year)[:3])
    return np.array(o)
if __name__=='__main__':
    n1.TH[:]=[84.];ini5();T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;d=pd.to_datetime(T5,unit='s')
    for a,b in(('2021-11-25','2021-12-20'),('2021-08-28','2021-09-25'),('2022-01-01','2022-02-28'),('2022-05-01','2022-05-20'),('2024-03-05','2024-03-25'),('2024-12-10','2025-01-20'),('2025-02-01','2025-03-10')):
        m=(d>=a)&(d<b);ok=(ag|bu)[1]&m;print('ETH',a,b,' '.join(f'{th} % : {100*np.nanmin(np.where(ok,L[1]/ZX[1,th-74]-1,np.nan)):+.2f} %' for th in(80,81,82,83,84,85,86)),'(négatif = zone touchée)')
    CF=[(a,b,o,p) for a,b in((84,84),(81,84),(81,83),(81,82)) for o in(-1.,-.5,-.25,0.,.25,.5,1.) for p in(0.,.3)]
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=np.array(list(e.map(jg,[c+(s,) for c in CF for s in range(6)],chunksize=6))).reshape(4,7,2,6,-1,3)
    g=100*R[...,0].mean((2,3))/12;print('\ngain par mois quand l ordre est décalé de -1 -0,5 -0,25 0 +0,25 +0,5 +1 %')
    for i,n in enumerate(('BTC 84 ETH 84','BTC 81 ETH 84','BTC 81 ETH 83','BTC 81 ETH 82')):print(n,' '.join(f'{v:+.2f}' for v in g[i].mean(-1)),'| moyenne',f'{g[i].mean():+.2f}','| 7 pires',' '.join(f'{np.sort(v)[:7].mean():+.2f}' for v in g[i]))
