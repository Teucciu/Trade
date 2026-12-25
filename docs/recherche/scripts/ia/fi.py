# fiabilité réelle des zones exactes de l'app (regardées chaque heure) : chaque arrivée du prix dans la zone, une par 12 h et par crypto, exécution 5 min
import sys;sys.path.insert(0,'../objectif');from m5 import *;import m5 as MM
@nb.njit
def ar(O,H,L,Z,ok,gap,G):
    out=[(0,0,0,0.)];n=O.shape[1]
    for q in range(2):
        nx=0
        for k in range(n):
            if k<nx or not ok[q,k] or not(L[q,k]<=Z[q,k]):continue
            f=min(Z[q,k],O[q,k]);r=-1;dd=0.
            for j in range(k+1,n):
                dd=min(dd,L[q,j]/f-1)
                if H[q,j]>=f*G:r=j-k;break
            out.append((q,k,r,dd));nx=k+gap
    return out[1:]
if __name__=='__main__':
    n1.TH[:]=[84.];ini5();T5,O,H,L,C,Z,hr,ag,bu=n1.D;G=1.02/F2;n=len(T5);yr=pd.to_datetime(T5,unit='s').year.values;print('dernière bougie',pd.to_datetime(T5[-1],unit='s'))
    for th,fl in((84,1),(80,1),(84,0)):
        ev=ar(O,H,L,MM.ZX[:,th-74],(ag|bu) if fl else np.ones_like(ag),144,G);a=np.array([(yr[k],q,r,dd,n-k) for q,k,r,dd in ev]);print(f'\nzone à {th} %'+(' avec la règle « pas pendant une chute »' if fl else ', sans la règle'))
        for nm,m in [(str(y),a[:,0]==y) for y in range(2020,2027)]+[('2020-26',a[:,0]>0),('depuis juillet 2026',a[:,4]<n-np.searchsorted(T5,pd.Timestamp('2026-07-01').timestamp()))]:
            x=a[m];x3=x[(x[:,2]>=0)|(x[:,4]>=864)]
            if len(x3):ok=lambda d:100*((x3[:,2]>=0)&(x3[:,2]<=288*d)).mean();print(f'  {nm:20s} arrivées {len(x3):3d} (BTC {int((x3[:,1]==0).sum())}, ETH {int((x3[:,1]==1).sum())}) | +2 % net en 3 j {ok(3):.0f} % | 7 j {ok(7):.0f} % | 30 j {ok(30):.0f} % | pas encore vendues {int((x[:,2]<0).sum())} | délai médian {np.median(x3[x3[:,2]>=0,2])/12:.0f} h')
