# ALL IN actuel (zone 80 %, +2 % net, jamais à perte) : à quoi passe le temps, année par année ; 5 min, 1 achat sur 4 raté
import os,sys;sys.path.insert(0,'../r26');os.chdir('../r21');sys.path.insert(0,'.');from c1 import *
T5,O,H,L,C,Z=prep([80.]);Z=Z[0]
@nb.njit
def one(a,b,O,H,L,C,Z,miss,seed):
    np.random.seed(seed);q=-1;f=0.;kl=0;bl=0;g=0.;w=0;hold=0;st=0;n=0;tr=[]
    for k in range(a,b):
        if q>=0:
            hold+=1;st+=k-kl>8640
            if k>kl and H[q,k]>=f*1.02/F2:v=max(f*1.02/F2,O[q,k]);g+=v/f*F2-1;tr.append((q,kl,k,f));q=-1;n+=1
        if q<0:
            w+=1
            if k>=bl:
                for s in range(2):
                    z=Z[s,k]
                    if z==z and L[s,k]<=z:
                        if np.random.random()<miss:bl=k+72
                        else:q=s;f=min(z,O[s,k]);kl=k
                        break
    return g+(C[q,b-1]/f*F2-1 if q>=0 else 0.),g,w/(b-a),st/(b-a),n,tr
for y in range(2020,2027):
    a,b=np.searchsorted(T5,[pd.Timestamp(f'{y}-01-01').timestamp(),pd.Timestamp(f'{y+1}-01-01').timestamp()]);R=[one(a,b,O,H,L,C,Z,.25,s) for s in range(40)];m=np.mean([r[:5] for r in R],0);print(y,f'mois {(b-a)/8760:.0f} | total {5000*m[0]:+5.0f} € réalisé {5000*m[1]:+5.0f} | attend {100*m[2]:.0f} % du temps, bloqué > 30 j {100*m[3]:.0f} % | ventes {m[4]:.0f} | ETH tenu {100*(C[1,b-1]/C[1,a]-1):+.0f} %, BTC {100*(C[0,b-1]/C[0,a]-1):+.0f} %')
