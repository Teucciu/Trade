import urllib.request,json,time,sys,numpy as np
from concurrent.futures import ThreadPoolExecutor
def g(a):
    s,t0=a;u=f'https://api.exchange.coinbase.com/products/{s}-USD/candles?granularity=3600&start={t0}&end={t0+299*3600}'
    for k in range(6):
        try:return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'python'}),timeout=20).read())
        except Exception as e:time.sleep(1+2*k);r=e
    return []
for s,a in(('BTC',1437350400),('ETH',1463529600)):
    with ThreadPoolExecutor(4) as e:R=list(e.map(g,[(s,t) for t in range(a,1525132800,300*3600)]))
    v=np.array(sorted({r[0]:r for x in R for r in x}.values()),float);np.save(f'../r35/cb/{s}.npy',v[:,[0,3,2,1,4,5]]);d=np.diff(v[:,0]);print(s,len(v),time.strftime('%F',time.gmtime(v[0,0])),time.strftime('%F',time.gmtime(v[-1,0])),'trous',(d>3600).sum(),'max h',d.max()/3600)
