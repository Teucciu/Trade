from b9 import *
from q5 import GRID
L15=pickle.load(open('data/loc15.pkl','rb'))[2]; L20=pickle.load(open('data/loc20.pkl','rb'))[2]
def lev(x,Pm,th):
    ok=Pm>=th; a=ok.any(1); return np.where(a,x['open']*(1-GRID[ok.argmax(1)]/100),np.nan)
def mk(cur,Lz=None,th=.8,both='union',g=2.):
    def f(x):
        s='BTC' if x is X['BTC'] else 'ETH'; H=x['hi']; A=H*.98; ok=cur(x) if cur else np.zeros(len(H),bool); lv=np.where(ok,A,np.nan)
        if Lz is not None:
            z=lev(x,Lz[s],th)
            if both=='union': lv=np.fmax(lv,z)
            elif both=='zone': lv=z
            elif both=='and': lv=np.where(ok,np.fmin(A,z),np.nan)
        s1=(1-lv/H)*100; return dict(ok=~np.isnan(s1),s1=np.nan_to_num(s1,nan=99.),g=g)
    return f
@nb.njit(cache=True)
def tf(c,sig,k0,k1):
    v=5500.;pos=False
    for i in range(k0,k1):
        if sig[i]!=pos: v*=.999;pos=sig[i]
        if pos and i+1<k1: v*=c[i+1]/c[i]
    return v-5500
def trend(T0):
    r=[]
    for s in X:
        c=X[s]['close'];d=pd.Series(c);day=(X[s]['t']%86400==82800); sg=(d>d.shift(1200)).where(day).ffill().fillna(False).astype(bool).values; k=np.searchsorted(X[s]['t'],pd.Timestamp(T0).timestamp())
        for q in range(k,len(c)-W+1,168): r.append((tf(c,sg,q,q+W),5500*(c[q+W-1]/c[q]-1)))
    a=np.array(r); return ' | '.join(f'{n}: moy {a[:,i].mean():+.0f} méd {np.median(a[:,i]):+.0f} <0 {100*(a[:,i]<0).mean():.0f}% pire5% {np.quantile(a[:,i],.05):+.0f}' for i,n in enumerate(('tendance 50 j','conserver')))
if __name__=='__main__':
    for T0,cuts,G,n in(('2020-07-01',('2020','2022','2023','2025','2027'),N9,'score9'),('2024-07-01',('2024','2025','2026','2027'),A80,'app')):
        cur=lambda x,G=G:(P(x)>=2)&G(x)
        V={'règle actuelle (score 80 + 2 conf.)':mk(cur),'score seul':mk(G),'classique':mk(lambda x:np.ones(len(x['t']),bool))}
        for nm,Z in(('1,5%/48h',L15),('2%/72h',L20)):
            for th in(.75,.8,.85): V[f'zone {nm} p≥{th} seule']=mk(None,Z,th,'zone'); V[f'actuelle OU zone {nm} p≥{th}']=mk(cur,Z,th)
        V['actuelle ET zone 1,5% p≥.75']=mk(cur,L15,.75,'and'); V['score 80 OU zone 1,5% ≥.85']=mk(G,L15,.85)
        V['actuelle, gain 1,5%']=mk(cur,g=1.5); V['actuelle, gain 2,5%']=mk(cur,g=2.5); V['actuelle, gain 3%']=mk(cur,g=3.)
        table(V,'règle actuelle (score 80 + 2 conf.)',T0=T0,cuts=cuts); print(trend(T0),'\n')
