# regards matin et soir + alerte de prix (OKX) quand le prix a bougé de x % depuis le dernier regard ; et seuil selon la rareté des regards
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,n2,warnings;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2)]
@nb.njit
def lookx(hr,hs,C,up,dn,h0,h1,seed,skip):
    np.random.seed(seed);n=len(hr);o=np.zeros(n,np.bool_);nx=-1;al=-1;r0=C[0,0];r1=C[1,0];na=0
    for k in range(1,n):
        if hr[k]!=hr[k-1] and hs[hr[k]] and np.random.random()>skip:nx=k+np.random.randint(0,9)
        if al<0 and h0<=hr[k]<h1:
            a=C[0,k-1]/r0-1;b=C[1,k-1]/r1-1
            if a>=up or b>=up or a<=-dn or b<=-dn:al=k+np.random.randint(1,9)   # vue entre 5 et 45 min après
        if k==nx or k==al:
            o[k]=True;na+=k==al and k!=nx;r0=C[0,k-1];r1=C[1,k-1];al=-1
    return o,na
def job(a):
    md,hs,up,dn,db=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    m=np.zeros(24,np.bool_);m[list(hs)]=1;k=G['ZX'],G['lk'];y=[lookx(G['loc'],m,C,up/100,dn/100,7,24,s,.1) for s in range(3)];G['ZX']=G[md];G['lk']=[x[0] for x in y]
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));r=run(ok,runs=RN,tb=81+db,te=83+db);G['ZX'],G['lk']=k;return r,np.mean([x[1] for x in y])/(len(T5)/288)
N=999
CF=[((8,21),N,N,0),((8,),N,N,0),((8,14,20),N,N,0),(tuple(range(7,24)),N,N,0),(tuple(range(24)),N,N,0)]+[(h,x,x,0) for h in((8,21),(8,)) for x in(1,1.5,2,2.5,3,4,5)]+[((8,21),x,N,0) for x in(1.5,2,3,4)]+[((8,21),N,x,0) for x in(1.5,2,3,4)]+[((8,21),N,N,d) for d in(-2,-1,1,2)]+[((8,),N,N,d) for d in(-2,-1,1,2)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=6))
    X=np.array([q[0] for q in Q]).reshape(6,len(CF),3,len(WS),4);na=np.array([q[1] for q in Q]).reshape(6,-1)[0];np.save('a5.npy',X);g=100*X[...,0].mean(2)/12;A=WY<2023
    for i,c in enumerate(CF):
        v=g[:,i];print(f'{len(c[0]):2d} regards'+(f' + alerte +{c[1]}/-{c[2]} %'.replace('+999','aucune').replace('-999','aucune') if min(c[1:3])<N else '')+(f' seuil {c[3]:+d}' if c[3] else ''),f'| alertes par jour {na[i]:.2f} | {v.mean():+.2f} | par modèle',' '.join(f'{x:+.2f}' for x in v.mean(1)),f'| 20-22 {v[:,A].mean():+.2f} 23-25 {v[:,~A].mean():+.2f} | 7 pires {np.mean([np.sort(x)[:7].mean() for x in v]):+.2f} | mieux que 2 regards {100*(v>g[:,0]+.01).mean():.0f} %')
