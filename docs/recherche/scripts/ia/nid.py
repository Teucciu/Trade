# choix honnête : meilleur couple sur les départs 2020-22, jugé sur 2023-25 ; et même chose dans l'autre sens (ca.npy)
import numpy as np,pandas as pd
g=np.load('ca.npy');TB=list(range(76,87));TE=list(range(80,88));n=g.shape[-1];WW=pd.date_range('2020-07-01','2025-12-01',freq='MS');w3=np.array([w.year for w in WW]);A=g.mean(2)
from itertools import product
for a,b,l in((w3<2023,w3>=2023,'2020-22 → 2023-25'),(w3>=2023,w3<2023,'2023-25 → 2020-22')):
    x,y=A[...,a].mean(-1),A[...,b].mean(-1);o=np.argsort(-x.ravel())
    print(l,'| 84/84 :',f'{x[8,4]:.2f} puis {y[8,4]:.2f}');
    for k in o[:6]:i,j=np.unravel_index(k,x.shape);print('   BTC',TB[i],'ETH',TE[j],f'{x[i,j]:.2f} puis {y[i,j]:.2f} (rang {1+(y>y[i,j]).sum()} sur {y.size})')
for y in range(2020,2026):
    m=w3!=y;x=A[...,m].mean(-1);i,j=np.unravel_index(x.argmax(),x.shape);print('sans',y,': choix BTC',TB[i],'ETH',TE[j],f'| sur {y} : {A[i,j][w3==y].mean():+.2f} contre {A[8,4][w3==y].mean():+.2f} pour 84/84')
