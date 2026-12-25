# d'où vient l'effet : la bougie rouge, la chute sur x heures, ou la tendance ? + années 2017-2020 jamais utilisées ; intervalle par tirage de semaines entières
from base import *
F2=.999**2
@nb.njit(parallel=True)
def hold(o,H,k):
    r=np.full(len(k),-1)
    for a in nb.prange(len(k)):
        t=o[k[a]]*1.02/F2
        for j in range(k[a]+1,len(H)):
            if H[j]>=t:r[a]=j-k[a];break
    return r
Q={}
for s in('BTC','ETH'):
    h=pd.DataFrame(json.load(open(H0+f'r13/data/data9/{s}USDT1h.json')));t=h.time.values;o,hi,c=h.open.values,h.high.values,h.close.values
    d=h.groupby(h.time//86400).close.last();ma=(d/d.rolling(200).mean()).shift(1);up=ma.reindex(t//86400).values
    up2=(d/d.rolling(100).mean()).shift(1).reindex(t//86400).values
    a=np.fromfile(H0+f'r35/pf-app-{s}.bin').reshape(-1,13);p=pd.Series(100*a[:,1],index=a[:,0].astype(int)).reindex(t).values
    k=np.arange(len(t)-1);w=np.append(hold(o,hi,k),-1)
    q=pd.DataFrame(dict(t=t,s=s,p=p,up=up,up2=up2,w=w,ok=((w>=0)&(w<=72))*1.,b30=1-((w>=0)&(w<=720))*1.,red=np.append(np.nan,c[:-1]/o[:-1]-1)))
    for n in(3,6,12,24,48,72):q[f'r{n}']=o/pd.Series(o).shift(n).values-1
    Q[s]=q[(np.arange(len(t))<len(t)-73)]
A=pd.concat(Q.values());A['y']=pd.to_datetime(A.t,unit='s').dt.year;A['per']=np.select([A.t<1593561600,A.y<2023],['2017-20','2020-22'],'2023-26');A['jour']=A.t//86400
def show(nm,k,rg=np.random.default_rng(0)):
    q=A[k&A.up.notna()].sort_values('t');q=q.groupby(['s','jour']).first().reset_index();o=[]
    for p in('2017-20','2020-22','2023-26'):
        x=q[q.per==p];base=A[(A.per==p)&A.up.notna()&A.s.isin(['BTC'])].ok.mean()*50+A[(A.per==p)&A.up.notna()&(A.s=='ETH')].ok.mean()*50
        if len(x)<8:o.append(f'n {len(x):3d}'.ljust(48));continue
        g=x.groupby(x.t//604800);u=g.ok.sum().values;v=g.ok.count().values;b=[(lambda i:u[i].sum()/v[i].sum())(rg.integers(0,len(u),len(u))) for _ in range(600)]
        o.append(f'n {len(x):3d} ({len(u):3d} sem.) {100*x.ok.mean():3.0f} % [{100*np.quantile(b,.05):.0f}-{100*np.quantile(b,.95):.0f}] hasard {base:.0f} app {x.p.mean():3.0f} +30j {100*x.b30.mean():2.0f}')
    print(f'{nm:38s}',' | '.join(o))
if __name__=='__main__':
    U=A.up>1
    for n in(6,12,24,48,72):
        for th in(.03,.05,.07,.10):
            if th==.03 and n>24:continue
            show(f'haussier, -{100*th:.0f} % en {n} h',U&(A[f"r{n}"]<=-th))
    print()
    for n in(12,24,48):
        for th in(.05,.07,.10):show(f'baissier, -{100*th:.0f} % en {n} h',~U&(A[f"r{n}"]<=-th))
    print();show('haussier, n\'importe quand',U);show('baissier, n\'importe quand',~U)
    print('\navec ou sans bougie rouge juste avant (haussier, -5 % en 24 h)')
    k=U&(A.r24<=-.05);show(' bougie 1 h rouge',k&(A.red<0));show(' rouge de 1 % et plus',k&(A.red<-.01));show(' bougie 1 h verte',k&(A.red>0));show(' verte de 1 % et plus',k&(A.red>.01))
