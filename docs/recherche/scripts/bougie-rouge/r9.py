# chute AVEC liquidations (positions ouvertes qui fondent) ou SANS : laquelle rebondit le mieux ? réel contre annoncé par l'app
from r1 import *
import warnings;warnings.filterwarnings('ignore')
rg=np.random.default_rng(0);AL=[]
for s,nm in enumerate(('BTC','ETH')):
    m=pd.read_pickle(H0+f'r15/data/{nm}USDTmet.pkl');tt=pd.to_datetime(m.create_time,utc=True).astype('int64').values;tt=tt//(10**9 if tt[0]>1e17 else 10**6 if tt[0]>1e14 else 10**3 if tt[0]>1e11 else 1);oi=pd.Series(m.sum_open_interest.astype(float).values,index=tt);oi=oi[~oi.index.duplicated()].sort_index()
    e=np.arange(2016,N-1,3);j=np.searchsorted(oi.index.values,T[e],'right')-1;x=pd.Series(oi.values[np.clip(j,0,None)],index=e);x[(T[e]-oi.index.values[np.clip(j,0,None)]>900)|(j<0)]=np.nan
    w=hold(O[s],H[s],e);q=pd.DataFrame(dict(s=s,e=e,t=T[e],w=w,ok=((w>=0)&(w<=864))*100.,b30=((w<0)|(w>8640))*100.,p=P[s,e]*100))
    for n in(4,24):q[f'r{n}']=O[s,e]/O[s,e-12*n]-1;q[f'o{n}']=x/x.shift(4*n).values-1 if False else (x.values/np.append(np.full(4*n,np.nan),x.values[:-4*n])-1)
    AL.append(q[N-e>864])
A=pd.concat(AL);A['y']=pd.to_datetime(A.t,unit='s').dt.year;print('cas avec positions ouvertes :',A.o24.notna().sum())
for n,ths,cuts in((4,(-.02,-.04),((-1,-.06),(-.06,-.02),(-.02,.0),(0,1))),(24,(-.03,-.06),((-1,-.10),(-.10,-.04),(-.04,0),(0,1)))):
    for th in ths:
        print(f'\nprix {100*th:.0f} % ou pire en {n} h, selon la variation des positions ouvertes')
        for a,b in cuts:
            o=[]
            for nm,k in(('20-22',A.y<2023),('23-26',A.y>=2023)):
                q=A[k&(A[f'r{n}']<=th)&(A[f'o{n}']>=a)&(A[f'o{n}']<b)].copy();q['j']=q.t//86400;q=q.sort_values('t').groupby(['s','j']).first().reset_index()
                if len(q)<12:o.append(f'{nm} n {len(q)}'.ljust(60));continue
                g=q.groupby(q.t//604800);u,v=(q.ok-q.p).groupby(q.t//604800).sum().values,g.ok.count().values;z=[(lambda i:u[i].sum()/v[i].sum())(rg.integers(0,len(u),len(u))) for _ in range(500)]
                o.append(f'{nm} n {len(q):3d} réel {q.ok.mean():3.0f} annoncé {q.p.mean():3.0f} écart {np.mean(q.ok-q.p):+3.0f} [{np.quantile(z,.05):+.0f} à {np.quantile(z,.95):+.0f}] +30 j {q.b30.mean():2.0f}')
            print(f'  positions {100*a:+4.0f} à {100*b:+4.0f} % :',' | '.join(o))
