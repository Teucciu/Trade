import numpy as np,pandas as pd
from p2 import *
def run(w,g,TX=2016,sh=True,comp=False,T0='2020-07-01',T1=None,C=5500.,step=288):
    a=np.searchsorted(t,TS(T0));b=len(t) if T1 is None else np.searchsorted(t,TS(T1));o=np.zeros(((b-a)//step+1,3))
    n,k=acct(A['o'],A['h'],A['l'],LVA[.77],a,b,np.array(w),.02,g,TX,sh,o,step,C,comp);return o[:k],n
P3=(1/3,)*3;ONE=(1.,);C4=[('3 paliers +2 %',P3,.02),('3 paliers +4 %',P3,.04)]+[(f'tout +{int(100*g)} %',ONE,g) for g in(.02,.03,.04,.05,.06,.07,.08,.10)]
print('Un compte de 5 500 € partagé BTC+ETH, départ à zéro : gain par année, 6 derniers mois, décembre')
Y=[(f'{y}-01-01',f'{y+1}-01-01') for y in range(2021,2026)]+[('2026-01-01',None),('2026-06-22',None),('2026-12-01',None)]
print(' '*16,*[f'{x[0][2:7] if i>5 else x[0][:4]:>7}' for i,x in enumerate(Y)])
for nm,w,g in C4: print(f'{nm:16s}',*[f'{run(w,g,T0=a,T1=b)[0][-1,0]:+7.0f}' for a,b in Y])
print('ventes 6 derniers mois (3 paliers)',run(P3,.02,T0='2026-06-22')[1])
# différence appariée tout d'un coup − 3 paliers, par blocs de 6 mois sans recouvrement
v={nm:run(w,g)[0][:,0] for nm,w,g in C4};rg=np.random.default_rng(2);d0=np.diff(v['3 paliers +2 %'])
for nm,_,_ in C4[1:]:
    d=np.diff(v[nm])-d0;L=60;m=len(d)//L;B=d[:m*L].reshape(m,L).sum(1);s=np.array([rg.choice(B,m).sum() for _ in range(5000)])/(m*L)*182;print(f'{nm:16s} écart / 3 paliers sur 6 mois {B.sum()/(m*L)*182:+5.0f} €, intervalle 90 % [{np.quantile(s,.05):+.0f}, {np.quantile(s,.95):+.0f}]')
print('\nAchat unique dans la zone : arrive-t-on à +x % net, et avant quelle baisse ?')
for T0 in('2020-07-01','2024-01-01'):
    E=[];a=np.searchsorted(t,TS(T0))
    for s in(0,1):
        i=a
        while i<len(t)-8640:
            if A['l'][s,i]<=LVA[.77][s,i]: E.append((s,i,min(A['o'][s,i],LVA[.77][s,i])));i+=2016
            else: i+=1
    print(T0,len(E),'achats (au plus un par semaine et par crypto)')
    for g in(.02,.03,.04,.05,.06,.07,.08,.10):
        r=[]
        for TX in(2016,8640):
            h=[];R=[];W=[]
            for s,i,e in E:
                T=e*(1+g)/.998001;q=np.flatnonzero(A['h'][s,i+1:i+TX]>=T);k=q[0]+1 if len(q) else TX;h.append(len(q)>0);R.append((g if len(q) else A['o'][s,i+TX]/e*.998001-1)*5500);W.append(A['l'][s,i:i+k+1].min()/e-1)
            R=np.array(R);h=np.array(h);r.append(f"{TX//288:2d} j : atteint {100*h.mean():3.0f} %, moyenne {R.mean():+4.0f} €, si raté {R[~h].mean():+5.0f} €, creux médian {100*np.median(W):.1f} %")
        print(f'  +{100*g:.0f} %  '+' | '.join(r))
print('\nCapital qui grossit (gains réinvestis, compte unique)')
for C in(5500.,15000.):
    for T0 in('2024-01-01','2025-01-01','2026-01-01'):
        for nm,w,g in(C4[0],C4[2],C4[4]):
            x=C+run(w,g,comp=True,T0=T0,C=C)[0][:,0];print(f'{C:.0f} € {T0[:4]} {nm:15s} → {x[-1]:6.0f} €, chute max {100*(1-x/np.maximum.accumulate(x)).max():.0f} %, plus long creux {int(max(np.diff(np.flatnonzero(np.r_[True,x>=np.maximum.accumulate(x),True]))))} j')
