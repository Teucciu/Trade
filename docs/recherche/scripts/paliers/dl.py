import io,zipfile,json,sys,numpy as np,pandas as pd,requests,time
from concurrent.futures import ThreadPoolExecutor
B='https://s3-ap-northeast-1.amazonaws.com/data.binance.vision/data/';S=requests.Session();a=requests.adapters.HTTPAdapter(pool_connections=48,pool_maxsize=48,max_retries=3);S.mount('https://',a)
def z(k,hdr=None):
    for q in range(4):
        try:
            r=S.get(B+k,timeout=25)
            if r.status_code==404: return None
            r.raise_for_status();f=zipfile.ZipFile(io.BytesIO(r.content));t=f.read(f.namelist()[0]);return pd.read_csv(io.BytesIO(t),header=0 if t[:1].isalpha() else None)
        except Exception as e: time.sleep(1+q)
    print('raté',k);return None
M=[str(p) for p in pd.period_range('2020-01','2026-11',freq='M')];D=[str(d.date()) for d in pd.date_range('2020-09-01','2026-12-21')];DD=[str(d.date()) for d in pd.date_range('2026-12-01','2026-12-21')]
def many(ks):
    with ThreadPoolExecutor(40) as ex: return [x for x in ex.map(z,ks) if x is not None]
def main(w):
    for s in('BTCUSDT','ETHUSDT'):
        if w=='fut':
            f=pd.concat(many([f'futures/um/monthly/fundingRate/{s}/{s}-fundingRate-{m}.zip' for m in M]));f.columns=['t','h','r'];f.to_pickle(f'data/{s}fund.pkl');print(s,'financement',len(f))
            for k in('premiumIndexKlines','klines'):
                p=pd.concat([x.set_axis(range(x.shape[1]),axis=1) for x in many([f'futures/um/monthly/{k}/{s}/1h/{s}-1h-{m}.zip' for m in M]+[f'futures/um/daily/{k}/{s}/1h/{s}-1h-{d}.zip' for d in DD])]);p.to_pickle(f'data/{s}{k}.pkl');print(s,k,len(p))
        if w==s: m=pd.concat(many([f'futures/um/daily/metrics/{s}/{s}-metrics-{d}.zip' for d in D]));m.to_pickle(f'data/{s}met.pkl');print(s,'positions',len(m),list(m.columns))
    if w=='alt':
        M2=[str(p) for p in pd.period_range('2017-08','2026-11',freq='M')]
        for s in 'BNB SOL XRP ADA DOGE LTC LINK AVAX DOT BCH ETC TRX ATOM UNI NEAR XLM'.split():
            x=many([f'spot/monthly/klines/{s}USDT/1h/{s}USDT-1h-{m}.zip' for m in M2]);x=pd.concat([q.set_axis(range(12),axis=1) for q in x]);t=x[0].astype(float).values;t=np.where(t>1e14,t/1e6,t/1e3).astype(int);d=pd.DataFrame(dict(time=t,open=x[1],high=x[2],low=x[3],close=x[4],volume=x[5],buy=x[9])).astype({'open':float}).sort_values('time').drop_duplicates('time');d.to_pickle(f'data/alt_{s}.pkl');print(s,len(d),pd.Timestamp(t.min(),unit='s').date(),flush=True)
main(sys.argv[1])
