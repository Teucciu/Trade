import json,urllib.request,numpy as np,time,datetime as dt
from concurrent.futures import ThreadPoolExecutor
A=1577836800;Z=1797901200;iso=lambda t:dt.datetime.fromtimestamp(t,dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
def g(a):
    s,t=a
    for k in range(6):
        try:
            r=urllib.request.Request(f'https://api.exchange.coinbase.com/products/{s}/candles?granularity=3600&start={iso(t)}&end={iso(min(Z,t+299*3600))}',headers={'User-Agent':'python'});return s,json.load(urllib.request.urlopen(r,timeout=20))
        except urllib.error.HTTPError as e:
            if e.code==404:return s,[]
            time.sleep(1.5*k+1)
        except Exception:time.sleep(1.5*k+1)
    raise SystemExit(f'{s} {t}')
with ThreadPoolExecutor(6) as e:R=list(e.map(g,[(s,t) for s in('BTC-USD','ETH-USD','USDT-USD') for t in range(A,Z,300*3600)]))
for s in('BTC-USD','ETH-USD','USDT-USD'):
    v=np.array([x for q,r in R if q==s for x in r],float);v=v[np.unique(v[:,0],return_index=True)[1]];np.save(f'c-{s}.npy',v);print(s,len(v),'sur',(Z-A)//3600+1,iso(v[0,0]),iso(v[-1,0]))
