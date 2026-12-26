# alertes : BTC seul, ETH seul, les deux ; réaction lente ; réveil la nuit ; un seul côté selon l'ordre ; plus de tirages
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,warnings;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(o,p,s) for (o,p) in((0.,0.),(-.5,0.),(.5,.3),(1.,0.)) for s in(0,1,2)]
@nb.njit
def lookx(hr,hs,C,xb,xe,h0,h1,dl,seed,skip):
    np.random.seed(seed);n=len(hr);o=np.zeros(n,np.bool_);nx=-1;al=-1;r0=C[0,0];r1=C[1,0];na=0
    for k in range(1,n):
        if hr[k]!=hr[k-1] and hs[hr[k]] and np.random.random()>skip:nx=k+np.random.randint(0,9)
        if al<0 and h0<=hr[k]<h1 and (abs(C[0,k-1]/r0-1)>=xb or abs(C[1,k-1]/r1-1)>=xe):al=k+np.random.randint(1,dl)
        if k==nx or k==al:o[k]=True;na+=k==al and k!=nx;r0=C[0,k-1];r1=C[1,k-1];al=-1
    return o,na
def job(a):
    md,hs,xb,xe,h0,h1,dl=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    m=np.zeros(24,np.bool_);m[list(hs)]=1;k=G['ZX'],G['lk'];y=[lookx(G['loc'],m,C,xb/100,xe/100,h0,h1,dl,s,.1) for s in range(3)];G['ZX']=G[md];G['lk']=[x[0] for x in y]
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));r=run(ok,runs=RN);G['ZX'],G['lk']=k;return r,np.mean([x[1] for x in y])/(len(T5)/288)
N=999;D=(8,21)
CF=[(D,N,N,7,24,9),(tuple(range(7,24)),N,N,7,24,9),(tuple(range(24)),N,N,7,24,9)]+[(D,x,y,7,24,9) for x,y in((1,1),(1.5,1.5),(2,2),(2.5,2.5),(3,3),(3.5,3.5),(4,4),(5,5),(2,N),(3,N),(4,N),(N,2),(N,3),(N,4),(2,3),(3,4),(3,5),(4,6))]+[(D,x,x,7,24,36) for x in(2,3)]+[(D,x,x,0,24,9) for x in(2,3)]+[((9,),x,x,7,24,9) for x in(2,3)]+[((8,22),N,N,7,24,9),((8,22),3,3,7,24,9),((10,20),N,N,7,24,9),((10,20),3,3,7,24,9),((7,19),N,N,7,24,9),((7,19),3,3,7,24,9),((12,23),N,N,7,24,9),((12,23),3,3,7,24,9)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=6))
    X=np.array([q[0] for q in Q]).reshape(6,len(CF),len(RN),len(WS),4);na=np.array([q[1] for q in Q]).reshape(6,-1)[0];np.save('a6.npy',X);g=100*X[...,0].mean(2)/12;A=WY<2023
    for i,c in enumerate(CF):
        v=g[:,i];b=g[:,0];print(f'{str(c[0]) if len(c[0])<4 else len(c[0])} BTC ±{c[1]} ETH ±{c[2]} {c[3]}-{c[4]} h délai {5*c[5]} min'.replace('±999','non'),f'| alertes {na[i]:.2f} | {v.mean():+.2f} | par modèle',' '.join(f'{x:+.2f}' for x in v.mean(1)),f'| 20-22 {v[:,A].mean():+.2f} 23-25 {v[:,~A].mean():+.2f} | 7 pires {np.mean([np.sort(x)[:7].mean() for x in v]):+.2f} | > 2 regards {100*(v>b+.01).mean():.0f} % | par an '+' '.join(f'{(v-b)[:,WY==y].mean():+.2f}' for y in range(2020,2026)))
