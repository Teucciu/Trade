# Achats dans la zone (1 par jour et par crypto au plus), à nombre d'achats égal : délai pour +2 % net, pire baisse
from z1p import *
import glob
def zone(P,th):
    R=[]
    for k,s in enumerate(('BTC','ETH')):
        T=X[s]['t'];w=lev((GR,P),s,th)[0];o,h,l=X[s]['open'],X[s]['high'],X[s]['low'];m=np.flatnonzero((T>=TS('2020-07-01'))&(T<TS('2026-11-20'))&(l<=w));day=-1
        for i in m:
            if T[i]//86400==day: continue
            day=T[i]//86400;e=min(o[i],w[i]);u=e*1.02/.998001;j=np.flatnonzero(h[i+1:]>=u);d=j[0]+1 if len(j) else 99999;R.append((T[i],k,d,l[i:i+721].min()/e-1))
    return np.array(R)
PS={n:pickle.load(open(f'../r13/../r16/P_{n}.pkl' if n!='v24' else '../r13/data/v24P.pkl','rb'))[0] for n in sys.argv[1:]}
def line(nm,R):
    r=f'{nm:14s}'
    for a,b in((0,TS('2024-01-01')),(TS('2024-01-01'),9e18)):
        z=R[(R[:,0]>=a)&(R[:,0]<b)];r+=f' | n {len(z):4d} 3j {100*(z[:,2]<=72).mean():.0f}% 7j {100*(z[:,2]<=168).mean():.0f}% 30j {100*(z[:,2]<=720).mean():.1f}% >60j {100*(z[:,2]>1440).mean():.1f}% baisse30j méd {100*np.median(z[:,3]):.1f} p10 {100*np.quantile(z[:,3],.1):.0f}'
    print(r,flush=True)
if __name__=='__main__':
    for n,P in PS.items():
        for th in(.76,.78,.80,.82,.84,.86): line(f'{n} {th}',zone(P,th))
