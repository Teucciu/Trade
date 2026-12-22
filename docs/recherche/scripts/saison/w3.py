# Que vaut la prévision d'agitation ? comparaison de prévisions de l'amplitude des 72 h suivantes (R2 hors échantillon), et effet week-end par période
from w0 import *
init();redef();
for s in('BTC','ETH'):
    d=O[s]['d'];t=d.time.values;h,l,c,o=[d[k].astype(float).values for k in('high','low','close','open')];x=np.log(h/l)**2/(4*np.log(2));wd=((t//86400)+3)%7
    for a,b in(('2018-01','2021-01'),('2021-01','2024-01'),('2024-01','2027-01')):
        m=(t>=pd.Timestamp(a).timestamp())&(t<pd.Timestamp(b).timestamp());v=[np.sqrt(np.median(x[m&(wd==k)])) for k in range(7)];print(s,a[:4],'agitation médiane lun→dim (lun=100) :',' '.join(f'{100*q/v[0]:.0f}' for q in v))
    up=np.array([np.nan]*len(t));U=1.02/.998001
    for i in range(24,len(t)-73): up[i]=h[i:i+72].max()>=o[i]*U
    for a,b in(('2020-01','2024-01'),('2024-01','2027-01')):
        m=(t>=pd.Timestamp(a).timestamp())&(t<pd.Timestamp(b).timestamp());print(s,a[:4],'+2 % net en 3 j selon le jour d\'achat lun→dim :',' '.join(f'{100*np.nanmean(up[m&(wd==k)]):.0f}' for k in range(7)))
