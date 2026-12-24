from ev import *
load_('b9')
if __name__=='__main__':
    R=run(list(GR2),2);report(R)
    X=GR2['indice Peur et Avidité'][:,0];z=(app>=.78)&np.isfinite(X)
    for lb,p in(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200)):print('zones à 78 % et plus',lb,' | '.join(f'{nm} {100*y[z&p&k].mean():.1f} % (n {(z&p&k).sum()}, ±{196*se(y[z&p&k]*1.,t[z&p&k]):.1f})' for nm,k in(('peur extrême ≤ 20',X<=20),('peur 21-40',(X>20)&(X<=40)),('neutre 41-60',(X>40)&(X<=60)),('avidité 61 +',X>60))));np.savez('../r25/b10.npz',**{f'r{i}':v for i,v in enumerate(R.values())},noms=np.array(list(R)));print('fin')
