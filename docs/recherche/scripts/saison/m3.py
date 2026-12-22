# À nombre d'achats égal : argent (compte partagé, 3 paliers, jamais à perte) et qualité des zones
from m2 import *
from concurrent.futures import ProcessPoolExecutor
def lvl(P,th):
    r=[]
    for s in('BTC','ETH'): T=X[s]['t'];v=lev((GR,P),s,th)[0];i=(np.searchsorted(T,t,side='right')-1).clip(0);w=v[i].copy();w[t-T[i]>=3600]=np.nan;r.append(np.nan_to_num(w,nan=-1.))
    return np.vstack(r)
NB=(1050,900,773,680,600,520);TH=np.arange(.60,.985,.005)
def one(n):
    P=PS[n];c=np.array([len(zone(P,th)) for th in TH]);Z=[];r=[]
    for nb in NB:
        a=TH[np.argmin(abs(c-nb))];b=TH[np.argmin(abs(c-nb*1.55))];o=np.zeros((N,2));k=ac(A['o'],A['h'],A['l'],lvl(P,a),lvl(P,b),a0,len(t),3,.02,.02,1,0.,o,288)[0];z=st(o);R=zone(P,a);q=[]
        for m in(R[:,0]<TS('2024-01-01'),R[:,0]>=TS('2024-01-01')): x=R[m,2];q+=[100*(x<=72).mean(),100*(x<=168).mean(),100*(x<=720).mean(),100*(x>1440).mean()]
        Z.append(z+[o[-1,0],o[-1,0]-o[K0,0]]+q);r.append(f'   {n} n{nb} seuil {a:.3f}/{b:.3f} total {o[-1,0]:+.0f} 2024+ {o[-1,0]-o[K0,0]:+.0f} | perd {z[1]:.0f}/{z[5]:.0f}% p5 {z[2]:+.0f}/{z[6]:+.0f}')
    return n,np.mean(Z,0),r
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for n,z,r in ex.map(one,list(PS)):
            print(f'{n:9s} moy de {len(NB)} niveaux | total {z[10]:+6.0f} 2024+ {z[11]:+6.0f} | 6 mois 2020+ {z[0]:+5.0f} perd {z[1]:2.0f}% p5 {z[2]:+5.0f} | 2024+ {z[4]:+5.0f} perd {z[5]:2.0f}% p5 {z[6]:+5.0f} | bloqué {z[8]:.0f}/{z[9]:.0f}% | zone 20-23 : 3j {z[12]:.0f} 7j {z[13]:.0f} 30j {z[14]:.1f} >60j {z[15]:.1f} | 24+ : {z[16]:.0f} {z[17]:.0f} {z[18]:.1f} {z[19]:.1f}');open('../r16/m3_detail.txt','a').write('\n'.join(r)+'\n')
