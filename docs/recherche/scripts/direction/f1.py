# mesures connues à la fin de chaque heure (BTC, ETH) + 16 autres cryptos + contrats à terme ; cibles : variation future à 8 horizons
import json,glob,os,numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
WS=[1,2,3,4,6,8,12,24,48,72,120,168,336,720,1440,2160,4320];HZ=[1,4,12,24,72,168,336,720]
def rd(s):
    d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json')));d=d.drop_duplicates('time').set_index('time');ix=np.arange(d.index[0],d.index[-1]+1,3600);d=d.reindex(ix);d['close']=d.close.ffill()
    for c in('open','high','low'):d[c]=d[c].fillna(d.close)
    return d.fillna({'volume':0,'tb':0,'nt':0})
def own(d,p=''):
    lc=np.log(d.close);r=lc.diff();pk=np.log(d.high/d.low)**2/(4*np.log(2));sd=lambda w:np.sqrt(pk.rolling(w).mean());s0=sd(168);F={}
    for w in WS:
        F[f'r{w}']=(lc-lc.shift(w))/(s0*np.sqrt(w))
        if w>=3:hi,lo=d.high.rolling(w).max(),d.low.rolling(w).min();F[f'pos{w}']=(d.close-lo)/(hi-lo)
        if w>=2:F[f'buy{w}']=d.tb.rolling(w).sum()/d.volume.rolling(w).sum()-.5
        if w in(3,6,24,72,720,2160):F[f'v{w}']=np.log(sd(w)/s0);F[f'vol{w}']=np.log(d.volume.rolling(w).mean()/d.volume.rolling(168).mean())
        if w in(12,24,72,168,720):F[f'eff{w}']=(lc-lc.shift(w))/r.abs().rolling(w).sum();F[f'sk{w}']=(np.sign(r)*r*r).rolling(w).sum()/(r*r).rolling(w).sum();F[f'ac{w}']=(r*r.shift(1)).rolling(w).sum()/(r*r).rolling(w).sum();F[f'vwr{w}']=np.log(d.close/((d.close*d.volume).rolling(w).sum()/d.volume.rolling(w).sum()))/(s0*np.sqrt(w))
    up=r.clip(lower=0);dn=-r.clip(upper=0)
    for w in(14,56,336):a=up.ewm(alpha=1/w).mean();b=dn.ewm(alpha=1/w).mean();F[f'rsi{w}']=a/(a+b)
    F['s0']=np.log(s0);F['ts']=np.log((d.volume/d.nt.replace(0,np.nan)).rolling(24).mean()/(d.volume/d.nt.replace(0,np.nan)).rolling(720).mean());F['wick']=((d.close-d.low)-(d.high-d.close))/(d.high-d.low);F['jump']=r/s0
    return pd.DataFrame(F).add_prefix(p),s0
D={s:rd(s) for s in('BTC','ETH')};O={s:own(D[s]) for s in D}
al={}
for f in sorted(glob.glob('../r15/data/alt_*.pkl')):
    n=os.path.basename(f)[4:-4]
    if n=='rows':continue
    a=pd.read_pickle(f).drop_duplicates('time').set_index('time');al[n]=a
ix=D['BTC'].index;AC=pd.DataFrame({n:np.log(a.close).reindex(ix) for n,a in al.items()});AB=pd.DataFrame({n:(a.buy.rolling(6).sum()/a.volume.rolling(6).sum()).reindex(ix)-.5 for n,a in al.items()});print('autres cryptos',AC.shape,int(AC.notna().sum(1).iloc[-1]))
fut=pd.read_pickle('../r15/data/fut.pkl');print('contrats',list(fut['BTC'].columns)[:40],fut['BTC'].index[:2].tolist() if hasattr(fut['BTC'],'index') else '')
for s,q in(('BTC','ETH'),('ETH','BTC')):
    d=D[s];X,s0=O[s];oth,_=O[q];keep=[f'{k}{w}' for k in('r','buy','pos') for w in(3,6,24,72,168,720) ]+['r1','r2'];X=X.join(oth[keep].add_prefix('x_'))
    for w in(1,3,6,24,72,168):
        z=(AC-AC.shift(w));m=z.mean(axis=1);X[f'alt{w}']=(m/(s0.reindex(ix)*np.sqrt(w)));X[f'altb{w}']=(z>0).where(z.notna()).mean(axis=1);X[f'altd{w}']=X[f'alt{w}']-X[f'r{w}']
    X['altbuy']=AB.mean(axis=1)
    f=fut[s].copy();f=f.set_index('t') if 't' in f else f
    if f.index[0]>1e12:f.index=f.index//1000
    f=f[~f.index.duplicated()].select_dtypes('number').add_prefix('f_');X=X.join(f)
    t=X.index.values;h=(t//3600+1)%24;wd=(t//86400+3)%7;X['hs'],X['hc'],X['ds'],X['dc']=np.sin(h*np.pi/12),np.cos(h*np.pi/12),np.sin(wd*2*np.pi/7),np.cos(wd*2*np.pi/7);X['h']=h;X['wd']=wd;X['dom']=pd.to_datetime(t,unit='s').day
    op=d.open.shift(-1);Y=pd.DataFrame({f'y{H}':np.log(d.close.shift(-H)/op) for H in HZ})
    ok=(t>=1519862400);X=X[ok].astype(np.float32).replace([np.inf,-np.inf],np.nan);Y=Y[ok].astype(np.float32);X.to_pickle(f'X-{s}.pkl');Y.to_pickle(f'Y-{s}.pkl');print(s,X.shape,pd.to_datetime(X.index[[0,-1]],unit='s').tolist(),'manquants',round(float(X.isna().mean().mean()),3))
