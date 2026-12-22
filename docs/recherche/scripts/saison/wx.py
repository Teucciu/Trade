# Or, euro, stablecoin : bougies 1h Binance
import json,urllib.request,pandas as pd,time
from concurrent.futures import ThreadPoolExecutor
def get(s):
    t=0;R=[]
    while True:
        d=json.load(urllib.request.urlopen(f'https://data-api.binance.vision/api/v3/klines?symbol={s}&interval=1h&startTime={t}&limit=1000'))
        if not d: break
        R+=[(k[0]//1000,float(k[2]),float(k[3]),float(k[4]),float(k[5])) for k in d];t=d[-1][0]+1
        if len(d)<1000: break
        time.sleep(.05)
    return s,pd.DataFrame(R,columns=['time','high','low','close','volume'])
with ThreadPoolExecutor(4) as ex: D=dict(ex.map(get,['PAXGUSDT','EURUSDT','USDCUSDT','BTCEUR','ETHBTC','BNBBTC']))
pd.to_pickle(D,'../r16/x.pkl');print({k:(len(v),str(pd.Timestamp(v.time.iloc[0],unit='s'))[:10],str(pd.Timestamp(v.time.iloc[-1],unit='s'))[:10]) for k,v in D.items()})
