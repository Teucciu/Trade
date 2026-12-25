# toutes les échéances du dernier vendredi du mois (8 h UTC) depuis 2018 : avant, juste après, 1 j, 3 j, 7 j ; trimestres, décembre ; témoins : autres vendredis
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;import pandas as pd
def last_fri(y,m):
    d=pd.Timestamp(y,m,1)+pd.offsets.MonthEnd(0);return d-pd.Timedelta(days=(d.dayofweek-4)%7)
rng=np.random.default_rng(1)
for s in('BTC','ETH'):
    t=load(s)[0];H=h1(s);T=np.asarray(H['t'] if not hasattr(H,'t') else H.t);o=np.asarray(H['o'] if not hasattr(H,'o') else H.o);P=pd.Series(o,index=T);P=P[~P.index.duplicated()]
    g=lambda x:P.get(int(x.timestamp()),np.nan);print('\n',s,pd.Timestamp(T[0],unit='s').date(),pd.Timestamp(T[-1],unit='s').date())
    fr=[d+pd.Timedelta(hours=8) for d in pd.date_range('2018-01-05',pd.Timestamp(T[-1],unit='s')-pd.Timedelta(days=7),freq='W-FRI')];mo={last_fri(y,m)+pd.Timedelta(hours=8) for y in range(2018,2027) for m in range(1,13)}
    W={'24 h avant':(-24,0),'8 h avant':(-8,0),'4 h après':(0,4),'24 h après':(0,24),'3 jours après':(0,72),'7 jours après':(0,168)}
    G={'autres vendredis':[f for f in fr if f not in mo],'fin de mois':[f for f in fr if f in mo],'fin de trimestre':[f for f in fr if f in mo and f.month%3==0],'décembre':[f for f in fr if f in mo and f.month==12]}
    for n,L in G.items():
        o_=[]
        for w,(a,b) in W.items():
            r=np.array([100*(g(f+pd.Timedelta(hours=b))/g(f+pd.Timedelta(hours=a))-1) for f in L]);r=r[np.isfinite(r)];o_.append(f'{w} {100*(r>0).mean():3.0f} % ({np.median(r):+.1f} ; ±{np.abs(r).mean():.1f})')
        print(f'{n:18s} n {len(L):3d} | '+' | '.join(o_))
    for f in G['décembre']:print('   ',f.date(),' '.join(f'{w} {100*(g(f+pd.Timedelta(hours=b))/g(f+pd.Timedelta(hours=a))-1):+.1f}' for w,(a,b) in W.items()))
    # déjà haut dans le mois / monté la veille : la suite ?
    A=[f for f in G['fin de mois']];up=lambda f,h:g(f)/g(f-pd.Timedelta(hours=h))-1
    for nm,cond in(('monté sur 3 j avant',lambda f:up(f,72)>0),('baissé sur 3 j avant',lambda f:up(f,72)<=0),('+3 % ou plus sur 3 j',lambda f:up(f,72)>.03)):
        for lab,LL in(('fin de mois',A),('autres vendredis',G['autres vendredis'])):
            q=[f for f in LL if cond(f)];r=np.array([[100*(g(f+pd.Timedelta(hours=h))/g(f)-1) for h in(24,72)] for f in q]);print(f'   {nm:22s} {lab:17s} n {len(q):3d} : 24 h {100*np.nanmean(r[:,0]>0):3.0f} %, 3 j {100*np.nanmean(r[:,1]>0):3.0f} % ({np.nanmedian(r[:,1]):+.1f})')
