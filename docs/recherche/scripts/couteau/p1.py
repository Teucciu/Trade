# seuil selon l'état du marché : 4 états, choisi sur une moitié, jugé sur l'autre (5 regards par jour, un ordre, retards)
import n1,n2;from n2 import *
import itertools
TT=[72,75,77,78,79,80,81,82,83,84,85,86,88]
def initz():
    init();T5=n1.D[0];Z={}
    A=[np.fromfile(f'../r29/zz-{s}.bin').reshape(-1,14) for s in('BTC','ETH')]
    for j,t in enumerate(TT):
        o=[]
        for a in A:i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,len(a)-1);o.append(np.where(T5-a[i,0]<3600,a[i,j+1],np.nan))
        Z[t]=np.array(o)
    n1.ZZ=Z
    # état : bull (moyenne 200 j) ; choc : baisse > 10 % entre le plus haut et le plus bas des 14 derniers jours, plus bas après le plus haut
    O,H,L=n1.D[1:4];ch=[]
    for q in(0,1):
        w=14*288;h=pd.Series(H[q]).rolling(w,1).max().shift(1).values;l=pd.Series(L[q]).rolling(5*288,1).min().shift(1).values;ch.append(l/h<.90)
    n1.S_=np.array(ch)
YR=None
def cv(c,sds=range(4)):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH['8h 12h 16h 20h 24h']]=1;ZZ=n1.ZZ;ch=n1.S_
    st=np.where(bu,np.where(ch,1,0),np.where(ch,3,2));z=np.full(O.shape,np.nan)
    for k in range(4):
        if c[k]:z=np.where(st==k,ZZ[c[k]],z)
    ok=ag|(st==9) if c[4]==2 else (ag|bu) if c[4] else np.ones_like(ag)
    return np.mean([sim(0,len(T5),O,H,L,C,z,ok,looks(T5,hr,hs,sd,.15),0.,0,1,.02,True)[3]*5000 for sd in sds],0)
def job3(c):
    v=cv(c);n=len(v);y=pd.date_range('2020-07-01',periods=n).year.values;p=np.diff(v,prepend=0);mid=n//2;q=p[:n//182*182].reshape(-1,182).sum(1);return c,p[:mid].sum()/(mid/365),p[mid:].sum()/((n-mid)/365),q.min(),[p[y==k].sum() for k in ys]
if __name__=='__main__':
    V=[0,75,78,80,82,84,86];cf=[(a,b,c,d,1) for a in V for b in V for c in V for d in V[1:]] if len(sys.argv)<2 else None
    cf=[x for x in cf if sum(t==0 for t in x[:4])<=1];print(len(cf))
    with ProcessPoolExecutor(3,initializer=initz) as e:R=list(e.map(job3,cf,chunksize=16))
    import pickle;pickle.dump(R,open('p1.pkl','wb'))
