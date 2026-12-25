import sys;exec(open('d1.py').read().split("def fit(a)")[0])
import itertools
D=D[D.t>=1577836800-0*86400].reset_index(drop=True);t=D.t.values;yr=pd.to_datetime(t,unit='s').dt.year.values if hasattr(pd.to_datetime(t,unit='s'),'dt') else pd.to_datetime(t,unit='s').year.values
ok=np.isin(D.Y1,(1,-1));y=(D.Y1==1).values.astype(float);I=[np.flatnonzero(D.eth==e) for e in(0,1)]
base=np.zeros(len(D))
for i in I:
    for q in np.unique(yr):j=i[yr[i]==q];base[j]=y[j][ok[j]].mean()
ey=np.where(ok,y-base,0);blk=t//(14*86400);ub,ib=np.unique(blk,return_inverse=True);rng=np.random.default_rng(0);BS=rng.integers(0,len(ub),(400,len(ub)))
def ev(m,nm):
    r=f'{nm:58s}'
    for lb,p in(('20-23',yr<2024),('24-26',yr>=2024)):
        k=m&p&ok;n=np.bincount(ib[k],minlength=len(ub));s=np.bincount(ib[k],ey[k],minlength=len(ub));bs=s[BS].sum(1)/np.maximum(1,n[BS].sum(1));r+=f' | {lb} {100*y[k].mean():.0f} % ({100*ey[k].mean():+5.1f} ±{200*bs.std():.1f}, n {k.sum()})'
    print(r,'|',' '.join(f'{100*ey[m&ok&(yr==q)].mean():+.0f}' if (m&ok&(yr==q)).sum()>30 else '.' for q in range(2020,2027)),flush=True)
g=lambda c:D[c].values
s0y=np.zeros(len(D))
for i in I:s0y[i]=pd.Series(g('s0')[i]).rolling(8760,1000).rank(pct=True).values
C={'haut du mois':g('pos720')>=.75,'élan 48 h':g('r48')>=.8,'élan 24 h':g('r24')>=.8,'élan 7 j':g('r168')>=.8,'volume 3 j':g('vol72')>0,'calme':s0y<=.4,'volume du jour':g('a_v24')>0}
for k,v in C.items():ev(v,k)
print();R=[]
for n in(2,3,4,5):
    for c in itertools.combinations(C,n):
        m=np.all([C[x] for x in c],0);a=m&ok&(yr<2024);
        if a.sum()>1500:R.append((ey[a].mean(),c,m))
R.sort(key=lambda x:-x[0])
for e,c,m in R[:10]:ev(m,' + '.join(c))
V=np.sum([C[k] for k in C],0)
print();[ev(V==k,f'{k} voix sur 7') for k in range(8)]
