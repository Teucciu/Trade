# le scanner : volume anormal (× la même heure des 30 derniers jours), et la suite
import json,numpy as np,pandas as pd
for s in('BTC','ETH'):
    d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time');hh=(d.index//3600)%24;m=d.volume.groupby(hh).transform(lambda q:q.rolling(30,10).median().shift(1));a=d.volume/m;r=np.log(d.close/d.open);sd=r.rolling(168).std().shift(1);o=d.open.shift(-1);yr=pd.to_datetime(d.index,unit='s').year
    fu={h:np.log(d.close.shift(-h)/o)*100 for h in(4,24,72)};hi=d.high[::-1].rolling(72).max()[::-1].shift(-1);suc=(hi>=o*1.022)[:-73];lo=d.low[::-1].rolling(24).min()[::-1].shift(-1);rg=np.log(d.high[::-1].rolling(24).max()[::-1].shift(-1)/lo)*100
    print(s,'heures par an ×4 :',round((a>4).mean()*8760))
    for lb,p in(('20-23',(yr>=2020)&(yr<2024)),('24-26',yr>=2024)):
        for nm,c in(('toutes',a>0),('×4 bougie verte',(a>4)&(r>0)),('×4 bougie rouge',(a>4)&(r<0)),('×4 prix immobile',(a>4)&(r.abs()<.5*sd)),('×8',a>8),('×4 et −2 %',(a>4)&(r<-.02)),('×4 et +2 %',(a>4)&(r>.02))):
            k=p&c.values;print(f'  {lb} {nm:18s} n {k.sum():5d} | '+' '.join(f'{h} h {fu[h][k].mean():+.2f} ({100*(fu[h][k]>0).mean():.0f} % en hausse)' for h in fu)+f' | +2 % en 3 j {100*suc[k[:len(suc)]].mean():.0f} % | amplitude 24 h {rg[k].median():.1f} %')
