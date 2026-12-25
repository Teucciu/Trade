# attente jusqu'au prochain achat ALL IN possible sur BTC OU ETH (règle de chute comprise), selon la situation
import numpy as np,json,glob,pandas as pd
R={}
for s,th in(('BTC',81),('ETH',83)):
    a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(f'zf-app-{s}-*.bin'))]);t=a[:,0].astype(int)
    h=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).set_index('time').loc[t];o,l,c=h.open.values,h.low.values,h.close.values;raw=a[:,1+th-74];z=raw.copy()
    L=pd.Series(l);am=np.r_[np.nan,L.rolling(120).apply(lambda v:119-np.argmin(v),raw=True).values[:-1]];ma=np.r_[np.nan,pd.Series(c).rolling(4800).mean().values[:-1]];z[(am<30)&~(o>ma)]=np.nan
    R[s]=pd.DataFrame({'d':100*(1-raw/o),'hit':np.isfinite(z)&(l<=z)},index=t)
j=R['BTC'].join(R['ETH'],lsuffix='B',rsuffix='E',how='inner');t=j.index.values;hit=(j.hitB|j.hitE).values
nx=np.full(len(t),-1);k=-1
for i in range(len(t)-1,-1,-1):
    nx[i]=k
    if hit[i]:k=i
far=((j.dB>=7.5)&~(j.dE<6)).values
for nm,m in(('toujours',np.ones(len(t),bool)),('BTC à 7,5 % ou plus et ETH pas proche',far)):
    for per,q in(('2020-26',t>0),('2024-26',t>=1704067200)):
        i=np.flatnonzero(m&q&(nx>0));w=(t[nx[i]]-t[i])/86400
        ep=1+np.sum(np.diff(i)>24*7)
        print(f'{nm} {per} : n {len(i)} (≈{ep} périodes) | 3 j {100*(w<=3).mean():.0f} %, 7 j {100*(w<=7).mean():.0f} %, 14 j {100*(w<=14).mean():.0f} %, 30 j {100*(w<=30).mean():.0f} % | médiane {np.median(w):.0f} j, 3 fois sur 4 en {np.percentile(w,75):.0f} j')
