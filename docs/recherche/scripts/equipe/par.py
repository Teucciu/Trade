# parité : desk.js contre l'étude (d6.py, N=365)
import d6,json,subprocess,random;from d6 import *
out={}
for s in('BTC','ETH'):
    d=load(s);f=feats(d);m=dayf(d,365,.4)&((f['r24']>=.8)&(f['r48']>=.8)&(f['v3']>0)).values
    idx=np.flatnonzero(d.index>=1609459200);random.seed(4);on=[int(i) for i in idx if m[i]];pick=random.sample(on,min(250,len(on)))+random.sample([int(i) for i in idx],250)
    g=d.index//86400;D_=d.groupby(g).agg(open=('open','first'),high=('high','max'),low=('low','min'),close=('close','last'),volume=('volume','sum'))
    out[s]=dict(h1=[[int(t),*map(float,r)] for t,r in zip(d.index,d[['open','high','low','close','volume']].values)],d=[[int(t)*86400,*map(float,r)] for t,r in zip(D_.index,D_.values)],c=[[i,bool(m[i]),float(f['r24'].iloc[i]),float(f['r48'].iloc[i]),float(f['v3'].iloc[i])] for i in pick])
json.dump(out,open('par.json','w'))
