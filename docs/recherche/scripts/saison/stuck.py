from m2 import *
for n in PS:
    P=PS[n];p=[];y=[];z=[];yr=[]
    for s in('BTC','ETH'):
        t,h,o=X[s]['t'],X[s]['high'],X[s]['open'];m=np.flatnonzero((t>=TS('2020-07-01'))&(t<=t[-1]-31*86400));f=lambda w:pd.Series(h[::-1]).rolling(w).max().values[::-1][m];g=o[m]*1.02/.998001;p.append(P[s][m,0]*100);y.append(f(720)<g);z.append(f(72)>=g);yr.append(t[m]>=TS('2024-01-01'))
    p,y,z,yr=map(np.concatenate,(p,y,z,yr));ok=~np.isnan(p);p,y,z,yr=p[ok],y[ok],z[ok],yr[ok];b=np.digitize(p,(55,65,70,75,80,85,90));print(n)
    for k in range(8): m=b==k;print(f'  annoncé {p[m].mean():.0f} arrivé {100*z[m].mean():.0f} (24+ {100*z[m&yr].mean():.0f}) | > 30 j {100*y[m].mean():.1f} (24+ {100*y[m&yr].mean():.1f}) n {m.sum()}')
