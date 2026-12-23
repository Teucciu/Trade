import json,numpy as np,pandas as pd
GR=np.array(json.loads(__import__('subprocess').check_output(['node','-p','JSON.stringify(require("/home/user/Trade/model.js").gr)'])));G=1.02/.998001;D={}
for s in('BTC','ETH'):
    R=[r for p in(0,1) for r in json.load(open(f'e-{s}-{p}.json'))];a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);T=a[:,0]/(1e3 if a[0,0]>1e12 else 1);hi,lo=a[:,2],a[:,3]
    fm=pd.Series(hi[::-1]).rolling(864,min_periods=1).max().values[::-1]
    D[s]=dict(t=np.array([r[0] for r in R]),o=np.array([r[1] for r in R]),c=np.array([r[2] for r in R]),P=np.array([r[3] for r in R]).reshape(len(R),len(GR),3),x=[r[5] for r in R],T=T,hi=hi,lo=lo,fm=fm)
Y=[('2020-23',0,1704067200),('2024-26',1704067200,9e9)]
def se(e,t): # écart type par semaine
    w=(np.asarray(t)//604800).astype(int);x=e-e.mean();s=np.bincount(w-w.min(),x);return np.sqrt((s**2).sum())/len(x)
if __name__=='__main__':
  print('1. Note refaite au moment où la zone est touchée')
  E={'80':[], '75':[]}
  for s in D:
    d=D[s]
    for t,x in zip(d['t'],d['x']):
        if not x: continue
        for k,(m,px,g,c) in x.items():
            if g is None: continue
            j=np.searchsorted(d['T'],t+m);E[k].append((t,s,g,c,float(d['fm'][j+1]>=px*G)))
  for k in E:
    q=pd.DataFrame(E[k],columns=['t','s','g','c','y'])
    for n,a,b in Y:
        z=q[(q.t>=a)&(q.t<b)];print(f'zone {k} {n} touches {len(z)} reussite {100*z.y.mean():.1f} annonce {z.c.mean():.1f} note au toucher {z.g.mean():.1f}')
        for lo_,hi_ in((0,int(k)-3),(int(k)-3,int(k)-1),(int(k)-1,int(k)+1),(int(k)+1,int(k)+3),(int(k)+3,101)):
            v=z[(z.g>=lo_)&(z.g<hi_)]
            if len(v)>20: print(f'    note au toucher {lo_}-{hi_}: n {len(v)} reussite {100*v.y.mean():.1f} (+-{100*se(v.y.values,v.t.values):.1f})')
