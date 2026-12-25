# le vote est-il réel ? voisins, chaque membre seul, marge par blocs de 2 semaines, témoins décalés
import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
D=pd.read_pickle('a1.pkl');D=D[D.t>=1577836800].reset_index(drop=True);t=D.t.values;yr=pd.to_datetime(t,unit='s').year.values;F=['scanner','news','graphique','contrats','marché'];ok=np.isin(D.Y1,(1,-1));y=(D.Y1==1).values.astype(float);y24=np.nan_to_num(D.Y24.values)*100
I=[np.flatnonzero(D.eth==e) for e in(0,1)]
def rk(c,g='Y1',w=8760):
    o=np.zeros(len(D))
    for i in I:o[i]=pd.Series(D[f'{c}|{g}'].values[i]).rolling(w,1000).rank(pct=True).values
    return np.nan_to_num(o,nan=.5)
R={f:rk(f) for f in F+['tout']};blk=t//(14*86400);ub,ib=np.unique(blk,return_inverse=True);rng=np.random.default_rng(0);BS=rng.integers(0,len(ub),(400,len(ub)))
def base():   # base par crypto et par année
    b=np.zeros(len(D));b2=np.zeros(len(D))
    for i in I:
        for q in np.unique(yr):j=i[yr[i]==q];b[j]=y[j][ok[j]].mean();b2[j]=y24[j].mean()
    return b,b2
B,B2=base();ey=np.where(ok,y-B,0);e24=y24-B2
def ev(m,nm):
    r=f'{nm:44s}'
    for lb,p in(('20-23',yr<2024),('24-26',yr>=2024),('tout',yr>0)):
        k=m&p&ok;n=np.bincount(ib[k],minlength=len(ub));s=np.bincount(ib[k],ey[k],minlength=len(ub));bs=s[BS].sum(1)/n[BS].sum(1);r+=f' | {lb} {100*ey[k].mean():+5.1f} pts (marge {200*bs.std():.1f}, n {k.sum()}, 24 h {e24[m&p].mean():+.2f})'
    a=[100*ey[m&ok&(yr==q)].mean() for q in range(2020,2027)];print(r,'|',' '.join(f'{x:+.0f}' for x in a))
    return 100*ey[m&ok].mean()
V=lambda q:sum((R[f]>=1-q).astype(int)-(R[f]<=q).astype(int) for f in F)
for q in(.2,.3,.4):
    S=V(q)
    for k in(3,4):ev(S>=k,f'vote hausse ≥{k}, chacun dans ses {100*q:.0f} % hauts')
    for k in(3,4):ev(S<=-k,f'vote baisse ≥{k}')
S=V(.3);n=(S>=4).mean()
for f in F+['tout']:ev(R[f]>=1-n,f'{f} seul, même nombre d\'heures')
M=np.mean([R[f] for f in F],0);ev(M>=np.quantile(M,1-n),'moyenne des 5 rangs, même nombre');ev(M<=np.quantile(M,n),'moyenne des 5 rangs, les plus bas')
for f in F:
    S4=sum((R[g]>=.7).astype(int)-(R[g]<=.3).astype(int) for g in F if g!=f);ev(S4>=3,f'sans {f} : ≥3 sur 4')
sh=[]
for k in range(40):
    d=int(rng.integers(20*24,len(I[0])-20*24));m=np.zeros(len(D),bool)
    for i in I:m[i]=np.roll((S>=4)[i],d)
    sh.append(100*ey[m&ok].mean())
r=100*ey[(S>=4)&ok].mean();print('témoins décalés : ',np.round(np.quantile(sh,[0,.05,.5,.95,1]),1),'vrai',round(r,1),'rang',1+sum(x>r for x in sh),'/41')
