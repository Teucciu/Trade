# Lignes de base : chaque heure (pas de 3 h) × profondeur, chance v24 (apprise sur le passé), résultats 72 h / 7 j / 30 j / 90 j ; variables futures
import numpy as np,pandas as pd,pickle;import t12;from t12 import *;import t2;from numba import njit
R15='../r15/'
def fut(s,t):
    # tout est connu à l'ouverture de l'heure t : données horodatées < t
    F=pd.DataFrame(index=t);f=pd.read_pickle(f'{R15}data/{s}USDTfund.pkl');ft=(f.t//1000).values;r=pd.Series(f.r.values*1e4,index=ft).sort_index()
    at=lambda x:x[~x.index.duplicated()].sort_index().reindex(t,method='ffill',limit=None).values
    F['fund']=at(r);F['fund3']=at(r.rolling(9).mean());F['fund30']=at(r.rolling(90).mean());F['fundz']=at((r-r.rolling(270).mean())/r.rolling(270).std())
    p=pd.read_pickle(f'{R15}data/{s}USDTpremiumIndexKlines.pkl').iloc[:,:5].astype(float);P=pd.DataFrame(p.values[:,1:]*1e4,index=(p[0].values//1000).astype(int)+3600,columns=list('ohlc'));P=P[~P.index.duplicated()].sort_index()
    F['prem']=at(P.c);F['prem6']=at(P.c.rolling(6).mean());F['prem24']=at(P.c.rolling(24).mean());F['premlo']=at(P.l.rolling(24).min());F['premz']=at((P.c.rolling(24).mean()-P.c.rolling(720).mean())/P.c.rolling(720).std())
    k=pd.read_pickle(f'{R15}data/{s}USDTklines.pkl').astype(float);K=pd.DataFrame(dict(v=k[5].values,b=k[9].values,q=k[7].values),index=(k[0].values//1000).astype(int)+3600);K=K[~K.index.duplicated()].sort_index()
    for w in(6,24,168): F[f'pdel{w}']=at((2*K.b-K.v).rolling(w).sum()/K.v.rolling(w).sum()*100)
    d=O[s]['d'];sv=pd.Series(d.volume.astype(float).values,index=d.time.values+3600);F['ps']=np.log(at(K.v.rolling(24).sum())/at(sv.rolling(24).sum()));F['psd']=F.ps-pd.Series(F.ps).rolling(720).mean()
    m=pd.read_pickle(f'{R15}data/{s}USDTmet.pkl');m['t']=pd.to_datetime(m.create_time).values.astype('datetime64[s]').astype(int);m=m.drop_duplicates('t').set_index('t').sort_index();m=m.groupby(m.index//3600*3600+3600).last()
    oi=m.sum_open_interest.where(m.sum_open_interest>0);ov=m.sum_open_interest_value
    for w in(6,24,72,168): F[f'oi{w}']=at((oi/oi.shift(w)-1)*100)
    F['oim']=at((oi/oi.rolling(720).mean()-1)*100);F['oidd']=at((oi/oi.rolling(168).max()-1)*100)
    for n,c in(('tt','count_toptrader_long_short_ratio'),('tp','sum_toptrader_long_short_ratio'),('ls','count_long_short_ratio')):
        x=np.log(m[c].where(m[c]>0));F[n]=at(x);F[n+'d']=at(x-x.shift(24));F[n+'m']=at(x-x.rolling(720).mean())
    x=np.log(m.sum_taker_long_short_vol_ratio.where(m.sum_taker_long_short_vol_ratio>0));F['tk24']=at(x.rolling(24).mean())
    F[t<ft.min()]=np.nan;F.loc[t<m.index.min()+720*3600,[c for c in F if c[:2] in('oi','tt','tp','ls','tk')]]=np.nan
    return F.replace([np.inf,-np.inf],np.nan)
@njit(cache=True)
def wait(o,h,l,idx,gr,W,g):
    m=len(idx);k=len(gr);T=np.full((m,k),np.nan);DD=np.full((m,k),np.nan);n=len(o);U=(1+g)/(1-.001)**2
    for a in range(m):
        i=idx[a]
        for q in range(k):
            L=o[i]*(1-gr[q]/100);j=i
            while j<min(n,i+W) and l[j]>L: j+=1
            if j>=min(n,i+W): continue
            lo=l[j];z=j+1
            while z<n and h[z]<L*U: lo=min(lo,l[z]);z+=1
            T[a,q]=z-j if z<n else 1e9;DD[a,q]=lo/L-1
    return T,DD
if __name__=='__main__':
    init();redef();P=pickle.load(open('data/v24P.pkl','rb'))[0];A=[]
    for s in('BTC','ETH'):
        d=O[s]['d'];a=[d[k].values.astype(float) for k in('open','high','low','close')];t=d.time.values;ix=np.arange(np.searchsorted(t,1577836800),len(t),3);T,DD=wait(a[0],a[1],a[2],ix,GR,6,.02);F=fut(s,t);fx=F.iloc[ix].reset_index(drop=True);Z=FULL[s].iloc[ix].reset_index(drop=True)
        for q,g_ in enumerate(GR):
            m=~np.isnan(T[:,q])&~np.isnan(P[s][ix,q]);x=depth(Z[m],g_);x=pd.concat([x,fx[m]],axis=1);x['w']=T[m,q];x['dd']=DD[m,q];x['p']=P[s][ix[m],q];x['t']=t[ix[m]];x['sy']=s;x['left']=(t[-1]-x.t)/3600;A.append(x)
    A=pd.concat(A,ignore_index=True).astype({c:'float32' for c in Z.columns});A.to_pickle(R15+'data/A.pkl');pickle.dump({s:fut(s,O[s]['d'].time.values) for s in FULL},open(R15+'data/fut.pkl','wb'))
    print(A.shape,pd.Timestamp(A.t.min(),unit='s'));print(A[list(F.columns)].describe().T[['count','mean','std','min','max']].round(2).to_string())
