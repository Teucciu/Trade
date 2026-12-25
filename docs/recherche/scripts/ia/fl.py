# la règle « pas pendant une chute » reste-t-elle utile sur BTC à 81 % ?
from mg import *;import mg
def jf(c):
    fb,fe,off,pm,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;pk=lambda x:np.stack([ZX[0,min(18,7+x)],ZX[1,min(18,10+x)]])*np.float32(1+off/100);ok=(ag|bu).copy()
    if not fb:ok[0]=True
    if not fe:ok[1]=True
    z0,z1,z2=pk(0),pk(-4),pk(4);hs=np.zeros(24,np.bool_);hs[n1.SCH[SC[0]]]=1;lk=looks(T5,hr,hs,sd,.15);o=[]
    for w in WW[:-1]:
        i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);o.append(s5(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],pm,sd*1000+w.month+w.year)[:3])
    return np.array(o)
n1.TH[:]=[84.];CF=[(a,b,o,p) for a,b in((1,1),(0,1),(1,0),(0,0)) for o in(-1.,-.5,0.,.5,1.) for p in(0.,.3)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=np.array(list(e.map(jf,[c+(s,) for c in CF for s in range(4)],chunksize=8))).reshape(4,-1,66,3)
    w3=np.array([w.year for w in WW[:-1]])
    for n,x in zip(('règle partout','sans pour BTC','sans pour ETH','sans'),R):g=100*x[...,0].mean(0)/12;print(f'BTC 81 ETH 84, {n:14s} {g.mean():+.2f} | 2020-22 {g[w3<2023].mean():+.2f} | 2023-25 {g[w3>=2023].mean():+.2f} | 7 pires {np.sort(g)[:7].mean():+.2f} | ventes {x[...,1].mean():.0f}')
