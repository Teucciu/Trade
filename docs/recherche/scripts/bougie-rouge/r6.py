# mèches de BTC/USDC et ETH/USDC (OKX, 5 min) : les ordres limites y passent-ils plus souvent ou plus bas que sur USDT ?
import sys;sys.path.insert(0,'../r35')
import numpy as np,pandas as pd
H='../'
for s in('BTC','ETH'):
    u,t=[np.fromfile(H+f'r33/o5-{s}-{q}.bin').reshape(-1,6) for q in('USDC','USDT')];n=min(len(u),len(t));u,t=u[-n:],t[-n:];assert (u[:,0]==t[:,0]).all()
    b=pd.Series(u[:,4]/t[:,4]).rolling(2016,center=True,min_periods=100).median().values   # écart normal USDC/USDT
    lo=100*(u[:,3]/(t[:,3]*b)-1);hi=100*(u[:,2]/(t[:,2]*b)-1);d=pd.to_datetime(t[:,0]*1000 if t[0,0]<1e12 else t[:,0],unit='ms');days=n/288
    print(f"\n{s} du {d[0].date()} au {d[-1].date()} | écart de base médian {100*(np.median(b)-1):+.3f} % | volume USDC / USDT {u[:,5].sum()/t[:,5].sum()*100:.0f} % | bougies USDC sans échange {100*(u[:,5]==0).mean():.0f} %")
    for x in(.05,.1,.2,.3,.5,1):print(f'  mèche basse USDC plus profonde de {x} % : {(lo<-x).sum()/days*30:6.1f} fois/mois | mèche haute plus haute de {x} % : {(hi>x).sum()/days*30:6.1f} fois/mois | moins profonde de {x} % : {(lo>x).sum()/days*30:6.1f}')
    # ordres au hasard : achat x % sous le prix, vente +2,2 % : part exécutée en 24 h, USDT contre USDC
    k=np.arange(0,n-2016,37);cu,ct=u[:,1]/b,t[:,1]
    for off in(1,2,4):
        fu=ft=0;pu=[]
        for i in k:
            p=ct[i]*(1-off/100);a=(u[i:i+288,3]/b[i]<=p).any();c=(t[i:i+288,3]<=p).any();fu+=a;ft+=c
        print(f'  ordre à -{off} % : exécuté en 24 h {100*ft/len(k):.1f} % sur USDT, {100*fu/len(k):.1f} % sur USDC')
