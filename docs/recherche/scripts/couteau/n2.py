# carte : horaires x seuil x filtre, un seul ordre ALL IN à la fois, regards oubliés au hasard (15 %), heures décalées ; 24 tirages
import n1;from n1 import *
n1.SCH.update({'8h 13h 19h 23h':[8,13,19,23],'8h 23h':[8,23],'toutes les 4 h, nuit aussi':[0,4,8,12,16,20]})
@nb.njit
def looks(T5,hr,hs,seed,skip):
    np.random.seed(seed);n=len(T5);o=np.zeros(n,np.bool_);nx=-1
    for k in range(1,n):
        if hr[k]!=hr[k-1] and hs[hr[k]] and np.random.random()>skip:nx=k+np.random.randint(0,9)   # 0 à 40 min de retard
        if k==nx:o[k]=True
    return o
ys=np.arange(2020,2027)
def job2(c):
    sc,th,filt,pick,mg=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH[sc]]=1;ok=(ag|bu) if filt==1 else bu if filt==2 else np.ones_like(ag);z=Z[th]*(1-mg/100);A=[];Y=[]
    for sd in range(16):
        lk=looks(T5,hr,hs,sd,.15);A.append([sim(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,z,ok,lk,0.,0,pick,.02,False)[:3] for w in W[sd%2::2]]);cv=sim(0,len(T5),O,H,L,C,z,ok,lk,0.,0,pick,.02,True)[3]*5000;y=pd.date_range('2020-07-01',periods=len(cv)).year.values;p=np.diff(cv,prepend=0);Y.append([p[y==q].sum() for q in ys])
    a=np.array(A);X=np.full((len(W),2),np.nan);X[0::2,0]=a[0::2].mean(0)[:,0];X[1::2,0]=a[1::2].mean(0)[:,0];x=5000*X[:,0];Y=np.array(Y);return c,np.array([x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),a[:,:,1].mean(),100*a[:,:,2].mean()]),Y.mean(0),(Y.sum(1)/6.45).std()/4
def go2(cf):
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(job2,cf,chunksize=2))
    for c,r,y,s in R:print(f"{c[0]:26s} {c[1]:.0f} % {['      ','filtre','mm200 '][c[2]]}{' 1 ordre' if c[3] else ' 2 ordres'}{f' -{c[4]} %' if c[4] else ''}".ljust(54),f'{r[0]:+6.0f} || {r[1]:+6.0f} | 7 pires {r[2]:+6.0f} | ventes {r[3]:3.0f} | bloqué {r[4]:2.0f} % | '+' '.join(f'{v:+6.0f}' for v in y)+f' = {y.sum()/6.45:+.0f}/an (±{2*s:.0f})',flush=True)
    return R
if __name__=='__main__':
    p=sys.argv[1]
    if p=='a':go2([(s,t,f,1,0) for s in('chaque heure','8h-24h toutes les 2 h','8h 12h 16h 20h 24h','8h 23h') for f in(0,1) for t in(80.,82.,84.,86.,88.)])
    if p=='b':go2([('8h 12h 16h 20h 24h',80.,1,1,m) for m in(.5,1,1.5,2,3)]+[('8h 12h 16h 20h 24h',84.,1,1,m) for m in(.5,1)]+[(s,t,1,1,0) for s in('8h 13h 19h 23h','toutes les 4 h, nuit aussi') for t in(80.,82.,84.,86.,88.)]+[('8h 12h 16h 20h 24h',84.,2,1,0)])
