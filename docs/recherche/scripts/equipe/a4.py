# 1) le vote ajoute-t-il quelque chose aux zones de l'app ? 2) délai d'achat 3) sous-ensembles faisables dans l'app
import numpy as np,pandas as pd,json,warnings;warnings.filterwarnings('ignore')
import a3q as q;from a3q import *
print('--- sous-ensembles : moyenne des rangs, 7 % d\'heures les plus hautes')
import itertools
for k in(1,2,3,4,5):
    for c in itertools.combinations(F,k):
        M=np.mean([R[f] for f in c],0)
        if k>=3 or c in(('scanner','graphique'),('scanner','marché'),('graphique','marché')):ev(M>=np.quantile(M,.93),'+'.join(c))
print('--- +2 % net en 3 jours en achetant tout de suite')
M=np.mean([R[f] for f in F],0);y2=(D.Y2==1).values
for lb,p in(('20-23',yr<2024),('24-26',yr>=2024)):
    print(lb,' '.join(f'rang {a:.2f}-{b:.2f} : {100*y2[p&(Q>=a)&(Q<b)].mean():.0f} %' for Q in [pd.Series(M).rank(pct=True).values] for a,b in((0,.05),(.05,.2),(.2,.5),(.5,.8),(.8,.93),(.93,.98),(.98,1.01))))
