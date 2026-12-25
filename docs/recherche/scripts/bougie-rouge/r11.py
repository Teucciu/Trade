# compte ALL IN : dans une forte chute (prix ≤ (1-th) × prix d'il y a n heures), accepter une zone à x % au lieu de 81/83 ; ordre limite posable à l'avance
import sys;sys.path.insert(0,'../r35')
from g0 import *;import g0
from itertools import product
import r8
MD=['actuel','app','s2','s3','s4','multi'];NN=(2,4,6,9,12);TT=(.05,.06,.07,.08,.10);XX=(75,77,79)
CF=[None]+[(n,t,x,'toujours','calme exigé') for n in NN for t in TT for x in XX]
RUNS=[(0.,.3,0),(-.5,0.,0),(1.,.3,2)]
def job6(a):
    md,c=a
    if ('Z',md) not in G:G['Z',md]=G['ZX'] if md=='actuel' else r8.zx(md)
    k=G['ZX'];G['ZX']=G['Z',md];r=job(c);G['ZX']=k;return r
def job(c):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;ok=G['base'];ZX=G['ZX']
    if c is None:return run(ok,runs=RUNS)
    n,th,x,rg,cm=c;k=('P',n)
    if k not in G:G[k]=np.concatenate([np.full((2,n*12),np.nan),O[:,:-n*12]],1)
    lim=G[k]*(1-th);zz=np.fmin(np.stack([ZX[0,x-74],ZX[1,x-74]]),lim);zz[np.isnan(lim)|np.isnan(np.stack([ZX[0,x-74],ZX[1,x-74]]))]=np.nan
    if rg=='haussier':zz=np.where(bu,zz,np.nan)
    if cm=='sans calme':ok=ok|(~np.isnan(zz)&~(np.stack([ZX[0,7],ZX[1,9]])>zz))
    R=[]
    for o,p,s in RUNS:
        f=np.float32(1+o/100);z8m=np.where(G['base'],np.stack([ZX[0,7],ZX[1,9]]),np.nan);a=np.fmax(z8m,np.where(ok,zz,np.nan))*f;b=np.fmax(np.stack([ZX[0,3],ZX[1,5]]),zz)*f;h=np.stack([ZX[0,11],ZX[1,13]])*f;z8=z8m;h=np.where(~np.isnan(zz)&(np.isnan(z8)|(zz>z8)),zz*f*.985,h);r=[]
        for w in WS:
            i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s6(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],a[:,i:j].astype(np.float32),b[:,i:j].astype(np.float32),h[:,i:j].astype(np.float32),ok[:,i:j],G['lk'][s][i:j],G['zero'][i:j],p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job6,[(m,c) for m in MD for c in CF],chunksize=10))).reshape(6,len(CF),len(RUNS),len(WS),4)
    np.save('r11.npy',X);g=100*X[...,0].mean(2)/12;d=g-g[:,:1];i=1
    print('règle actuelle, par modèle',' '.join(f'{x:+.2f}' for x in g[:,0].mean(1)))
    for n in NN:
        for t in TT:
            print(f'-{100*t:.0f} % en {n:2d} h',' || '.join(f'dès {x} : {d[:,i+q].mean():+.2f} ('+' '.join(f'{v:+.2f}' for v in d[:,i+q].mean(1))+f') mieux {100*(d[:,i+q]>.01).mean():2.0f} moins {100*(d[:,i+q]<-.01).mean():2.0f}' for q,x in enumerate(XX)));i+=3
    b=d[:,1:].reshape(6,len(NN),len(TT),3,-1)
    for q,x in enumerate(XX):print(f'dès {x} %, -7 % et plus, par année de départ :',' '.join(f'{b[:,:,2:,q][...,WY==y].mean():+.2f}' for y in range(2020,2026)))
