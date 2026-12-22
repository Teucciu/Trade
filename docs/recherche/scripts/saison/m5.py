# Justesse des pourcentages, achat à chaque heure au prix du moment ET dans les niveaux touchés dans les 6 h
from m2 import *
import numba as nb
W=pd.read_pickle('../r16/W.pkl')[['t','sy','d','y']]
for n,P in PS.items():
    p=np.full(len(W),np.nan)
    for s in('BTC','ETH'): m=(W.sy==s).values;p[m]=P[s][np.searchsorted(X[s]['t'],W.t.values[m]),np.searchsorted(GR,W.d.values[m].round(2))]
    for nm,m in(('2020-23',(W.t>=1.5778e9)&(W.t<1.704e9)),('2024+',W.t>=1.704e9)):
        z=m.values&~np.isnan(p);b=np.digitize(p[z],(.55,.6,.65,.7,.75,.8,.85,.9));y=W.y.values[z];print(f'{n:6s} {nm:8s}',' '.join(f'{100*p[z][b==k].mean():.0f}→{100*y[b==k].mean():.0f}({(b==k).sum()})' for k in range(9)))
