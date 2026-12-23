from cas import fer,noel;import numpy as np,pandas as pd
from toucher import se,Y
q=pd.read_pickle('q.pkl');q['e']=q.y*100-q.p;LL=lambda y,p:-(y*np.log(p)+(1-y)*np.log(1-p))
hot=q[q.p>=75].copy()
print('cas',len(q),'dont chance >= 75 :',len(hot))
def show(nm,f,base):
    out=[]
    for n,a,b in Y:
        z=base[(base.t>=a)&(base.t<b)];m=f(z)
        if m.sum()<100: out.append(f'{n} n {m.sum()}');continue
        # écart du groupe moins écart du reste
        e=z.e.values;t=z.t.values;mm=m.values;dif=e[mm].mean()-e[~mm].mean();x=np.where(mm,(e-e[mm].mean())/mm.sum(),-(e-e[~mm].mean())/(~mm).sum());w=(t//604800).astype(int);S=np.bincount(w-w.min(),x);out.append(f'{n} n {mm.sum():6d} ecart {dif:+5.1f} (t {dif/np.sqrt((S**2).sum()):+.1f})')
    print(f'{nm:44s}',' | '.join(out))
for B,nb in((q,'TOUT'),(hot,'CHANCE >= 75')):
    print('---',nb,': reel moins annonce, groupe contre le reste')
    show('zone touchee dans les 24 h',lambda z:z.p24>0,B);show('zone deja touchee 6 h et + sur 72',lambda z:z.p72>=6,B);show('zone fraiche (0 touche en 72 h)',lambda z:z.p72==0,B)
    h=lambda z,A,b,a:pd.Series(np.any([(z.t.values>=x-b*86400)&(z.t.values<x+a*86400) for x in A],0),index=z.index)
    show('ferie US dans les 72 h',lambda z:h(z,fer,3,1),B);show('Noel au nouvel an (21 dec - 1 jan)',lambda z:h(z,noel,3,8),B)
    show('juste au-dessus d un chiffre rond',lambda z:z.rond<.15,B);show('juste sous un chiffre rond',lambda z:z.rond>.85,B)
    hr=lambda z:(z.t//3600)%24
    for a,b in((0,6),(6,12),(12,18),(18,24)): show(f'heure UTC {a}-{b}',lambda z:(hr(z)>=a)&(hr(z)<b),B)
