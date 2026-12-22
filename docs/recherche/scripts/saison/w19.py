# Recaler les pourcentages sur les derniers mois (résultats connus seulement) ; et variables or / euro / stablecoin
from w1 import *
c={}
import glob
for f in glob.glob(R16+'w1[02]_*.pkl'): c.update(pd.read_pickle(f))
b=np.mean([c['lin8b'],c['x_col15'],c['et_l800']],0);t=A.t.values;ok=~np.isnan(b);z=lg(np.clip(b,.01,.99));o={'base':b}
day=np.unique(t//86400)
for D,lam in((60,50),(120,50),(180,50),(365,50),(120,300),(365,300)):
    p=b.copy();H=np.arange(0,1)
    res=np.where(ok,Y-b,0)*W_/W_.mean();v=np.where(ok,b*(1-b),0)*W_/W_.mean();dd=(t//86400).astype(int);n=dd.max()+1;R=np.cumsum(np.bincount(dd,res,n));V=np.cumsum(np.bincount(dd,v,n));eff=np.bincount(dd,ok.astype(float),n).max()
    hi=dd-4;lo=np.maximum(hi-D,0);num=R[hi]-R[lo];den=V[hi]-V[lo]+lam*eff*.2 # retrait vers 0
    o[f'recalé {D} j λ{lam}']=sg(z+num/den)
rep(o,'base')
