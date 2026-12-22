# Qui reste bloqué ? Achat après une baisse (2 % sous le plus haut 24 h au moins, 1 fois par jour), 18 cryptos ; part non revendue à +2 % net après 30 j, par quintile de variables lentes
from w0 import *;from concurrent.futures import ProcessPoolExecutor
def raw(s):
    if s in('BTC','ETH'): d=O[s]['d'];return pd.DataFrame({k:d[k].astype(float).values for k in('time','open','high','low','close','volume')})
    d=pd.read_pickle(f'{R15}alt_{s}.pkl').reset_index(drop=True);g=np.flatnonzero(np.diff(d.time.values)>86400);return d.iloc[(g[-1]+1) if len(g) else 0:].reset_index(drop=True).astype(float)
B=raw('BTC');bc=pd.Series(B.close.values,index=B.time.values)
def one(s):
    d=raw(s);c,h,l,o=d.close,d.high,d.low,d.open;t=d.time.values;F=pd.DataFrame({'t':t});lc=np.log(c);v=np.sqrt((lc.diff()**2).rolling(720).mean()*24)*100
    F['tr50']=(c/c.rolling(1200).mean()-1)*100;F['tr200']=(c/c.rolling(4800).mean()-1)*100;F['tr20']=(c/c.rolling(480).mean()-1)*100;F['dd90']=(c/h.rolling(2160).max()-1)*100;F['dd365']=(c/h.rolling(8760,min_periods=5000).max()-1)*100;F['up90']=(c/l.rolling(2160).min()-1)*100;F['up365']=(c/l.rolling(8760,min_periods=5000).min()-1)*100
    F['roc30']=(c/c.shift(720)-1)*100;F['roc90']=(c/c.shift(2160)-1)*100;F['v30']=v;F['vtr']=v/v.rolling(4320).mean();F['z200']=F.tr200/v;F['z20']=F.tr20/v;F['vol']=d.volume.rolling(168).mean()/d.volume.rolling(4320).mean()
    F['dd24']=(c/h.rolling(24).max()-1)*100;F['dd7']=(c/h.rolling(168).max()-1)*100
    b=bc.reindex(t).ffill().values;b=pd.Series(b);F['b200']=(b/b.rolling(4800).mean()-1)*100;F['b50']=(b/b.rolling(1200).mean()-1)*100;F['bdd']=(b/b.rolling(8760,min_periods=5000).max()-1)*100;F['rel90']=F.roc90-(b/b.shift(2160)-1)*100
    ix=np.flatnonzero((F.dd24<-3).values&(np.arange(len(t))>5000)&(np.arange(len(t))<len(t)-1500));ix=ix[np.r_[True,np.diff(t[ix]//86400)>0]] if len(ix) else ix;n=[]
    hv=h.values
    for i in ix: j=np.flatnonzero(hv[i+1:i+1441]>=c.values[i]*1.0220);n.append(j[0]+1 if len(j) else 9999)
    F=F.iloc[ix].reset_index(drop=True);F['w']=n;F['s']=s;return F
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: D=pd.concat(ex.map(one,['BTC','ETH']+AL),ignore_index=True)
    D.to_pickle(R16+'stuck.pkl');G=[('BTC/ETH 20-23',D.s.isin(['BTC','ETH'])&(D.t<1.704e9)&(D.t>1.5778e9)),('BTC/ETH 24+',D.s.isin(['BTC','ETH'])&(D.t>=1.704e9)),('16 alts 20-23',~D.s.isin(['BTC','ETH'])&(D.t<1.704e9)&(D.t>1.5778e9)),('16 alts 24+',~D.s.isin(['BTC','ETH'])&(D.t>=1.704e9))]
    print('% bloqué > 30 j, du quintile le plus bas au plus haut');print('ensemble',{n:(int(m.sum()),round(100*(D.w[m]>720).mean(),1)) for n,m in G})
    for f in [c for c in D if c not in('t','w','s')]:
        r=f'{f:6s}'
        for n,m in G: x=D[m&D[f].notna()];q=pd.qcut(x[f],5,labels=False,duplicates='drop');r+=' | '+' '.join(f'{100*(x.w[q==k]>720).mean():3.0f}' for k in range(5))
        print(r)
