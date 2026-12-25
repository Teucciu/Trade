import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
D=pd.read_pickle('./b2.pkl');D=D[D.t>=1577836800].reset_index(drop=True);t=D.t.values;yr=pd.to_datetime(t,unit='s').year.values;I=[np.flatnonzero(D.eth==e) for e in(0,1)];y24=np.nan_to_num(D.Y24.values)*100
def rk(v,w=8760):
    o=np.zeros(len(D));v=np.asarray(v)
    for i in I:o[i]=pd.Series(v[i]).rolling(w,1000).rank(pct=True).values
    return np.nan_to_num(o,nan=.5)
blk=t//(14*86400);ub,ib=np.unique(blk,return_inverse=True);rng=np.random.default_rng(0);BS=rng.integers(0,len(ub),(400,len(ub)))
def ev(m,nm,g='Y1',pr=True):
    ok=np.isin(D[g],(1,-1));y=(D[g]==1).values.astype(float);b=np.zeros(len(D))
    for i in I:
        for q in np.unique(yr):j=i[yr[i]==q];b[j]=y[j][ok[j]].mean()
    ey=np.where(ok,y-b,0);r=f'{nm:40s}'
    for lb,p in(('20-23',yr<2024),('24-26',yr>=2024),('tout',yr>0)):
        k=m&p&ok;n=np.bincount(ib[k],minlength=len(ub));s=np.bincount(ib[k],ey[k],minlength=len(ub));bs=s[BS].sum(1)/n[BS].sum(1);r+=f' | {lb} {100*y[k].mean():.0f} % ({100*ey[k].mean():+5.1f} ±{200*bs.std():.1f}, n {k.sum()})'
    if pr:print(r,'|',' '.join(f'{100*ey[m&ok&(yr==q)].mean():+.0f}' for q in range(2020,2027)),flush=True)
