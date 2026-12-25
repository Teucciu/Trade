# une crypto de plus, avec la règle actuelle (84 %, filtre de chute par crypto) : jamais testé. Bougies 1 h, 5 regards par jour, 15 % oubliés, un seul ordre sur la zone la plus proche, jamais à perte
import numpy as np,numba as nb,pandas as pd,sys
from concurrent.futures import ProcessPoolExecutor
D='./';F2=.999**2;N0='BTC ETH SOL XRP BNB ADA DOGE LINK LTC AVAX DOT TRX UNI ETC ATOM BCH NEAR XLM'.split()
T=np.arange(1593561600,1797000000,3600);T=T[T<=max(np.fromfile(D+f'z1-{n}.bin').reshape(-1,8)[-1,0] for n in('BTC','ETH'))]
def load(n):
    a=np.fromfile(D+f'z1-{n}.bin').reshape(-1,8);M=np.full((8,len(T)),np.nan);j=((a[:,0]-T[0])//3600).astype(int);g=(j>=0)&(j<len(T));M[:,j[g]]=a[g].T
    if n in('BTC','ETH'):d=pd.read_pickle(D+f'cb-{n}.pkl');c=pd.Series(d.c.values,index=d.t.values+86400)
    else:
        h=np.fromfile(D+f'alt-{n}.bin').reshape(-1,6);s=pd.Series(h[:,4],index=(h[:,0]//86400).astype(int));c=s.groupby(level=0).last();c.index=(c.index+1)*86400
    x=(c>c.rolling(200).mean()).astype(float);k=np.searchsorted(x.index.values,T,'right')-1;up=np.where(k>=0,x.values[np.maximum(k,0)],0)>0
    L=pd.Series(M[3]);r=L.shift(1).rolling(120,min_periods=60);age=119-r.apply(lambda v:np.nanargmin(v[::-1])*-1+119 if 0 else (len(v)-1-np.nanargmin(v))*-1+119,raw=True)
    return M[1:],up|(age.values>=30)
@nb.njit
def sim(O,H,L,C,Z,ok,lk,own):
    n=O.shape[1];cv=np.zeros(n);q=-1;f=0.;kl=0;G=0.;v=0;st=0;P=0.;s0=-1;last=0.;vs=np.zeros(O.shape[0]);bs=np.zeros(O.shape[0])
    for k in range(n):
        if q>=0:
            if C[q,k]==C[q,k]:
                last=C[q,k];t=f*1.02/F2
                if k>kl and H[q,k]>=t:G+=max(t,O[q,k])/f*F2-1;v+=1;vs[q]+=1;q=-1;s0=-1
            if q>=0:st+=1;bs[q]+=1
        if q<0:
            if lk[k]:
                s0=-1;bd=9.
                for s in range(O.shape[0]):
                    z=Z[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];s0=s;P=z
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k;last=C[s0,k]
        cv[k]=G+(last/f*F2-1 if q>=0 else 0.)
    return cv,v,st/n,vs,bs/n
X=None
def ini():
    global X,HR;X={n:load(n) for n in N0};HR=np.array(pd.to_datetime(T,unit='s',utc=True).tz_convert('Europe/Paris').hour)
def job(c):
    ns,zi,fl=c;A=[X[n] for n in ns];O,H,L,C,Z=[np.stack([a[0][i] for a in A]) for i in(0,1,2,3,zi)];ok=np.stack([a[1] if fl else np.ones(len(T),bool) for a in A]);R=[]
    for sd in range(8):lk=np.isin(HR,[8,12,16,20,0])&(np.random.default_rng(sd).random(len(T))>.15);R.append(sim(O,H,L,C,Z,ok,lk,0))
    return np.mean([r[0] for r in R],0),np.mean([r[1] for r in R]),np.mean([r[2] for r in R]),np.mean([r[3] for r in R],0),np.mean([r[4] for r in R],0)
if __name__=='__main__':
    B=['BTC','ETH'];CF=[(B,6,1),(B,5,1)]+[(B+[n],6,1) for n in N0[2:]]+[(B+['SOL','XRP'],6,1),(B+['SOL','XRP','BNB'],6,1),(N0,6,1),(['SOL'],6,1),(['XRP'],6,1),(['BNB'],6,1)]
    with ProcessPoolExecutor(3,initializer=ini) as e:R=list(e.map(job,CF))
    y=pd.to_datetime(T,unit='s').year.values;m=len(T)/730.5
    for c,r in zip(CF,R):
        p=np.diff(r[0],prepend=0);print(f"{('+'.join(c[0]) if len(c[0])<7 else 'les 18'):26s} {[0,0,0,0,75,80,84][c[1]]} % | {100*r[0][-1]/m:+5.2f} %/mois | "+' '.join(f'{100*p[y==q].sum()/(np.sum(y==q)/730.5):+5.1f}' for q in range(2020,2027))+f" | ventes/mois {r[1]/m:.1f} | placé {100*r[2]:2.0f} % | pire creux {100*np.min(r[0]-np.maximum.accumulate(r[0])):.0f} %"+(f" | {c[0][-1]} : {r[3][-1]/m:.1f} vente/mois, {100*r[4][-1]:.0f} % du temps" if len(c[0])==3 else ''),flush=True)
