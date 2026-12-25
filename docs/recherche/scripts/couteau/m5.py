# réalisme : filtre lu toutes les 5 min, chaque heure, ou seulement toutes les 4 / 8 / 12 h ; et prix de l'ordre figé pendant ce temps
from m2 import *
def mk(c):
    T5,O,H,L,C,Z,F=s2.D;z=Z[80.].copy();on=c['on']
    if c['how']=='5min':
        ok=np.zeros(O.shape,bool)
        for q in(0,1):
            v=np.lib.stride_tricks.sliding_window_view(L[q],1440);ok[q,1440:]=np.argmin(v[:,::-1],1)[:-1]>=360
    else:ok=s2.A[120]>=30
    ok=ok|F['mm200'] if on else np.ones_like(ok)
    if c.get('lat'):
        st=c['lat']*12;i=(np.arange(len(T5))//st)*st;ok=ok[:,i]
        if c.get('zfix'):z=z[:,i]
    return z,ok
def j5(c):
    T5,O,H,L,C=s2.D[:5];z,ok=mk(c);v=np.array([simf(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,z,ok,.02,8,.25,False)[0].mean(0) for w in W]);x=5000*v[:,0];r,cv=simf(0,len(T5),O,H,L,C,z,ok,.02,16,.25,True);y=pd.date_range('2020-07-01',periods=len(cv)).year.values;p=np.diff(cv*5000,prepend=0);return c,(x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),v[:,2].mean(),100*v[:,3].mean(),0),[p[y==q].sum() for q in range(2020,2027)]
if __name__=='__main__':
    cf=[dict(on=o,how='1h',lat=l,zfix=z) for l,z in((0,0),(4,1),(8,1),(12,1)) for o in(0,1)]+[dict(on=1,how='5min'),dict(on=1,how='1h',lat=8),dict(on=1,how='5min',lat=8,zfix=1)]
    with ProcessPoolExecutor(4,initializer=init3) as e:
        for c,r,y in e.map(j5,cf):print(f"{'filtre' if c['on'] else 'app   '} {c['how']:4s} "+(f"lu toutes les {c['lat']:2d} h{' prix figé' if c.get('zfix') else ''}" if c.get('lat') else '').ljust(28),f(r,y))
