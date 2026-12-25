# tendance sur 7 à 28 jours, règles simples, BTC et ETH chaque jour depuis 2015 (Coinbase)
import json,urllib.request,time,numpy as np,pandas as pd,os
from concurrent.futures import ThreadPoolExecutor
def get(a):
    s,b=a;u=f'https://api.exchange.coinbase.com/products/{s}-USD/candles?granularity=86400&start={pd.to_datetime(b,unit="s").isoformat()}&end={pd.to_datetime(b+299*86400,unit="s").isoformat()}'
    for k in range(5):
        try:return json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'research/1.0'}),timeout=20))
        except Exception as e:time.sleep(1+k)
    return []
for s,a in(('BTC','2015-07-20'),('ETH','2016-05-18')):
    b=int(pd.Timestamp(a).timestamp());J=[(s,q) for q in range(b,int(time.time()),300*86400)]
    with ThreadPoolExecutor(3) as e:R=sum(e.map(get,J),[])
    d=pd.DataFrame(R,columns=['t','l','h','o','c','v']).drop_duplicates('t').sort_values('t');d.to_pickle(f'cb-{s}.pkl');c=d.c.values;t=d.t.values;yr=pd.to_datetime(t,unit='s').year.values;S=pd.Series(c);print(s,len(d),pd.to_datetime(t[[0,-1]],unit='s').date)
    R_={'monté sur 7 j':c>S.shift(7),'monté sur 28 j':c>S.shift(28),'monté sur 90 j':c>S.shift(90),'au-dessus MM50':c>S.rolling(50).mean(),'au-dessus MM200':c>S.rolling(200).mean(),'MM50 > MM200':S.rolling(50).mean()>S.rolling(200).mean(),'plus haut 20 j':c>=S.rolling(20).max(),'plus bas 20 j':c<=S.rolling(20).min()}
    for H in(7,28):
        f=(S.shift(-H)/S-1).values;ok=np.isfinite(f)&(np.arange(len(c))>=200);print(f'  {H} j, base : hausse',' / '.join(f'{100*(f[ok&m]>0).mean():.0f} %' for m in(yr<2020,(yr>=2020)&(yr<2024),yr>=2024)))
        for n,r in R_.items():r=np.asarray(r);print(f'    {n:18s} hausse si oui / si non :',' | '.join(f'{100*(f[ok&m&r]>0).mean():.0f} / {100*(f[ok&m&~r]>0).mean():.0f} %' for m in(yr<2020,(yr>=2020)&(yr<2024),yr>=2024)))
