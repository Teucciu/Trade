import json,urllib.request,sys,numpy as np,time
from concurrent.futures import ThreadPoolExecutor
S=['BTCEUR','ETHEUR','EURUSDT','BTCTRY','ETHTRY','USDTTRY','ETHBTC','BTCUSDT','ETHUSDT'];A=1577836800;Z=1797901200
def g(a):
    s,t=a
    for k in range(5):
        try:return s,json.load(urllib.request.urlopen(f'https://data-api.binance.vision/api/v3/klines?symbol={s}&interval=1h&limit=1000&startTime={t}000&endTime={min(Z,t+999*3600)}999',timeout=20))
        except Exception as e:time.sleep(2*k+1)
    raise SystemExit(f'{s} {t}')
with ThreadPoolExecutor(6) as e:R=list(e.map(g,[(s,t) for s in S for t in range(A,Z,3600000)]))
for s in S:
    v=np.array([[float(x[i]) for i in(0,1,2,3,4,5,8,9)] for q,r in R if q==s for x in r]);v[:,0]/=1000;v=v[np.unique(v[:,0],return_index=True)[1]];np.save(f'k-{s}.npy',v);print(s,len(v),time.strftime('%F',time.gmtime(v[0,0])),time.strftime('%F',time.gmtime(v[-1,0])))
