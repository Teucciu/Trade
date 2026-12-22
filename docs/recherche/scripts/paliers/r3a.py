# Mêmes 56 variables pour 16 autres cryptos (lignes toutes les 5 h)
import numpy as np,pandas as pd,pickle,sys;import feat,t1,t2,t12;from t12 import *;from concurrent.futures import ProcessPoolExecutor
R15='../r15/data/';CO='BNB SOL XRP ADA DOGE LTC LINK AVAX DOT BCH ETC TRX ATOM UNI NEAR XLM'.split()
def one(s):
    d=pd.read_pickle(f'{R15}alt_{s}.pkl').reset_index(drop=True);d['tb']=d.pop('buy').astype(float);d['nt']=1.;feat.load=lambda q:d
    # trous : on garde seulement la plus longue suite sans trou > 24 h finale
    g=np.flatnonzero(np.diff(d.time.values)>86400);d=d.iloc[(g[-1]+1) if len(g) else 0:].reset_index(drop=True)
    d,F,D_=feat.build(s,O['BTC']['D'].close);O[s]=dict(d=d,F=F,D=D_);X=t1.feats.__wrapped__(s) if hasattr(t1.feats,'__wrapped__') else feats_(s);t2.FULL.clear() if False else None
    FULL.clear();FULL[s]=X[ST].shift(1).reset_index(drop=True);redef();Z=FULL[s];t=d.time.values;a=[d[k].values.astype(float) for k in('open','high','low','close')];ix=np.arange(5000,len(t),5);Y,R=touch(*a,ix,GR,G,72,6);T=None;A=[]
    for q,g_ in enumerate(GR): m=~np.isnan(Y[:,q]);x=depth(Z.iloc[ix][m],g_)[FS_].astype('float32');x['y']=Y[m,q].astype('int8');x['t']=t[ix[m]];A.append(x)
    A=pd.concat(A,ignore_index=True);A['sy']=s;return A
import types
def feats_(s):  # t1.feats traite toute crypto autre que BTC comme ETH ? on force les colonnes relatives au Bitcoin
    src=t1.feats;O_=t1.O;O_[s]=O[s];X=src(s);b=O['BTC']['d'];bc=pd.Series(b.close.astype(float).values,index=b.time);d=O[s]['d']
    for k in(1,4,24,72): X[f'btc{k}']=(bc.pct_change(k)*100).reindex(d.time).values
    X['rel72']=d.close.astype(float).pct_change(72).values*100-X.btc72;X['eth']=1.;return X
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(one,CO))
    A=pd.concat(R,ignore_index=True);A.to_pickle(R15+'alt_rows.pkl');print(A.shape,A.isna().mean().sort_values().tail(4).to_dict());print(A.groupby('sy').agg(n=('y','size'),y=('y','mean'),t=('t','min')))
