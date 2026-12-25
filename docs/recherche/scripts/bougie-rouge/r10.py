# compte ALL IN : dans une forte chute (prix ≤ (1-th) × prix d'il y a n heures), accepter une zone à x % au lieu de 81/83 ; ordre limite posable à l'avance
import sys;sys.path.insert(0,'../r35')
from g0 import *;import g0
from itertools import product
CF=[None]+list(product((2,4,6),(.03,.04,.05,.07),(74,77),('toujours',),('calme exigé','sans calme')))
def job(c):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;ok=G['base'];ZX=G['ZX']
    if c is None:return run(ok)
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
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,CF)))
    table(['règle actuelle']+[f'-{100*c[1]:.0f} % en {c[0]} h : dès {c[2]} %, {c[4]}' for c in CF[1:]],X,top=26)
