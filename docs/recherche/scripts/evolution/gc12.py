# témoins : la même correction décalée de semaines entières (même forme, aucune information) contre la vraie, dose 0,06 (celle de evo.js)
import sys;me_=int(sys.argv[1]);sys.argv=['x','y,z']
import gc10 as g;from gc10 import *
me=int(__import__("os").environ["ME"])
from numpy.random import default_rng
OO=[sum(z[i][4] for z in g.Z_)/len(g.Z_) for i in range(2)];n=min(len(o) for o in OO);sh=[None]+[int(x)*168 for x in default_rng(5).integers(8,n//168-8,24)]
G_=1.02/F2;W=pd.date_range('2022-01-01','2025-12-01',freq='MS');yr=np.array([w.year for w in W]);S_=0
def curve(i,k):
    s,t,o,C,_=g.Z_[0][i];O=OO[i] if S_ is None else np.roll(OO[i],S_,0);return t,o,100/(1+np.exp(-(lg(C)+k*O)))
g.curve=curve
for j,s in enumerate(sh):
    if j%4!=me:continue
    S_=s;T5,O,H,L,C,Z=g.ladder(.06,80.);ev=[(q,)+e for q in range(2) for e in first(O,H,L,Z,q,144,288*31,G_)];tt=np.array([T5[e[1]] for e in ev]);r=np.array([e[2] for e in ev]);a=tt<1704067200;w=(r>=0)&(r<=864)
    v=np.array([sim(*np.searchsorted(T5,[x.timestamp(),(x+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z,Z,0.,1,0,0.,0,0,1.,30,.25).mean(0) for x in W])[:,0]
    print('vrai' if s is None else 'faux',len(r),f'{100*w[a].mean():.2f} {100*w[~a].mean():.2f} {100*w.mean():.2f} {100*(r<0).mean():.2f} {v[yr<2024].mean():.0f} {v[yr>=2024].mean():.0f} {v.mean():.0f} {np.sort(v)[:5].mean():.0f}',flush=True)
