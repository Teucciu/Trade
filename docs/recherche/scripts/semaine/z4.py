# écart (réel − annoncé) par jour de la semaine, par année, partout et dans les zones
from z3 import *
N=load(1);N=N[N[:,0]>=pd.Timestamp('2019-01-01').timestamp()];Yr=pd.to_datetime(N[:,0],unit='s').year.values;wd=pd.to_datetime(N[:,0],unit='s').dayofweek.values;h=(N[:,0]//3600%24).astype(int);r=100*(N[:,3]-N[:,4])
J=['lun','mar','mer','jeu','ven','sam','dim']
for nm,z in(('partout',N[:,4]>0),('chance ≥ 75',N[:,4]>=.75),('chance ≥ 80',N[:,4]>=.80)):
    print(nm);print('   an  ',' '.join(f'{j:>6s}' for j in J))
    for y in list(range(2019,2027))+['19-22','23-26']:
        m=z&((Yr==y) if isinstance(y,int) else (Yr<=2022) if y=='19-22' else (Yr>=2023));print('  ',y,' '.join(f'{r[m&(wd==d)].mean():+6.1f}' if (m&(wd==d)).sum()>50 else '     .' for d in range(7)),' n',m.sum())
for nm,z in(('heure UTC, partout',N[:,4]>0),('heure UTC, ≥ 80',N[:,4]>=.80)):
    print(nm,' '.join(f'{a:02d}h' for a in range(0,24,3)))
    for y,m in(('19-22',Yr<=2022),('23-26',Yr>=2023)):print('  ',y,' '.join(f'{r[z&m&(h//3==k)].mean():+5.1f}' for k in range(8)))
