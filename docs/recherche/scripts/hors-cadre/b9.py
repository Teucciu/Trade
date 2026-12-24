import json,numpy as np,pandas as pd,pickle
f=json.load(open('fng.json'));s=pd.Series({int(k):v for k,v in f.items()}).sort_index().astype(float);F=pd.DataFrame(dict(v=s,d1=s.diff(),d3=s.diff(3),e7=s-s.rolling(7).mean(),e30=s-s.rolling(30).mean(),mn7=s.rolling(7).min(),mx30=s.rolling(30).max()))
T=np.arange(1501545600,1797897600,3600);i=np.searchsorted(s.index.values,T,'right')-1;X=np.where(i[:,None]>=0,F.values[np.maximum(i,0)],np.nan);X[(T-s.index.values[np.maximum(i,0)])>3*86400]=np.nan
for c in('BTC','ETH'):pickle.dump((T,{'indice Peur et Avidité':X}),open(f'b9-{c}.pkl','wb'))
