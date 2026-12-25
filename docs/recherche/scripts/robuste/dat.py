# séries publiques du jour → mesures, avec un délai de publication prudent (jour D utilisable à D+2 0 h pour la blockchain, D+1 14 h pour la bourse)
import json,numpy as np,pandas as pd
B='../r35/'
def cm(a):
    d=pd.DataFrame(json.load(open(f'{B}cm/{a}.json'))['data']);d['t']=pd.to_datetime(d.time.str[:10]);d=d.set_index('t');d=d[[c for c in d.columns if '-status' not in c and c not in('asset','time')]].apply(pd.to_numeric,errors='coerce');return d.asfreq('D')
def fr(s):d=pd.read_csv(f'{B}fred/{s}.csv',na_values='.');d.columns=['t','v'];d.t=pd.to_datetime(d.t);return d.set_index('t').v.dropna().asfreq('D').ffill()
z=lambda x,n:(x-x.rolling(n).mean())/x.rolling(n).std()
def onchain(a,part=None):
    d=cm(a);L=np.log(d.clip(lower=1e-9));net=(d.FlowInExNtv-d.FlowOutExNtv)/d.SplyCur*1e4;f={}
    f['val']=dict(mv=d.CapMVRVCur,mvz=z(d.CapMVRVCur,365),mv7=L.CapMVRVCur.diff(7),mv30=L.CapMVRVCur.diff(30),rc30=(L.CapMrktCurUSD-L.CapMVRVCur).diff(30),rc7=(L.CapMrktCurUSD-L.CapMVRVCur).diff(7),nvt=z((L.CapMrktCurUSD-L.volume_reported_spot_usd_1d.rolling(7).mean()),180))
    f['flux']=dict(n1=net,n3=net.rolling(3).mean(),n7=net.rolling(7).mean(),n30=net.rolling(30).mean(),nz=z(net.rolling(3).mean(),90),i7=z(L.FlowInExNtv.rolling(3).mean(),60),s30=L.SplyExNtv.diff(30),s7=L.SplyExNtv.diff(7),big=L.FlowInExNtv-L.FlowInExNtv.rolling(30).mean())
    f['act']=dict(a7=L.AdrActCnt.rolling(7).mean().diff(7),a30=L.AdrActCnt.rolling(7).mean().diff(30),az=z(L.AdrActCnt,60),b30=L.AdrBalCnt.diff(30),b7=L.AdrBalCnt.diff(7),x7=z(L.TxTfrCnt.rolling(7).mean(),90),fz=z(L.FeeTotNtv,60),f7=L.FeeTotNtv.rolling(3).mean().diff(7))
    if a=='btc':f['act']|=dict(h30=L.HashRate.rolling(7).mean().diff(30),h14=L.HashRate.rolling(7).mean().diff(14))
    return {k:pd.DataFrame(v) for k,v in f.items()}
def stable():
    a,b=np.log(cm('usdt').SplyCur),np.log(cm('usdc').SplyCur.clip(lower=1));s=np.log(np.exp(a)+np.exp(b));return pd.DataFrame(dict(u1=a.diff(1),u3=a.diff(3),u7=a.diff(7),u30=a.diff(30),s7=s.diff(7),s30=s.diff(30),uz=z(a.diff(7),90)))
def macro():
    v,sp,nq,dg,dx,yc,re_,ff=[fr(s) for s in('VIXCLS','SP500','NASDAQ100','DGS10','DTWEXBGS','T10Y2Y','DFII10','DFF')];l=np.log
    m=pd.DataFrame(dict(vix=v,v5=l(v).diff(7),v1=l(v).diff(1),vz=z(v,90),sp1=l(sp).diff(1),sp5=l(sp).diff(7),sp20=l(sp).diff(28),nq1=l(nq).diff(1),nq5=l(nq).diff(7),nq20=l(nq).diff(28),nqh=nq/nq.rolling(90).max()-1,nq200=nq/nq.rolling(290).mean()-1))
    r=pd.DataFrame(dict(dg7=dg.diff(7),dg30=dg.diff(30),dx7=l(dx).diff(7),dx30=l(dx).diff(30),re30=re_.diff(30),re=re_,yc=yc,yc30=yc.diff(30),ff90=ff.diff(90)));return m,r
def at(df,t,lag):   # lag en heures après 0 h du jour D
    i=np.searchsorted(df.index.values.astype('datetime64[s]').astype(np.int64)+lag*3600,t,'right')-1;x=df.values[np.maximum(i,0)].astype(float);x[i<0]=np.nan;return x
