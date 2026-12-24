# moments du passé les plus ressemblants : forme du cours sur 24 h, 3 j, 7 j ; on regarde ce qui a suivi les 300 plus proches (toujours antérieurs)
import os,sys;os.environ['OMP_NUM_THREADS']='1';os.environ['OPENBLAS_NUM_THREADS']='1';os.chdir('../r21');sys.path.insert(0,'.');from lib import *;import pandas as pd,pickle
from concurrent.futures import ProcessPoolExecutor
HH={s:h1(s) for s in('BTC','ETH')}
def prep(s,N):
    H=HH[s];p=np.log(H['c']);sg=pd.Series(np.diff(p,prepend=p[0])).rolling(168).std().bfill().values;st=N//24;k=np.arange(24)*st;X=np.stack([np.roll(p,j+st) for j in k],1)-p[:,None];X/=(sg*N**.5)[:,None];X[:N+200]=np.nan
    n=len(p);hi=pd.Series(H['h'][::-1]).rolling(72,min_periods=72).max().values[::-1];lo=pd.Series(H['l'][::-1]).rolling(72,min_periods=72).min().values[::-1];hi=np.r_[hi[1:],np.nan];lo=np.r_[lo[1:],np.nan]
    return X.astype(np.float32),np.where(np.isfinite(hi),hi/H['c']>=G,np.nan),lo/H['c']-1,np.r_[p[72:],np.full(72,np.nan)]-p,H['t'],np.log(sg)
PR={(s,N):prep(s,N) for s in HH for N in(24,72,168)}
def job(a):
    s,N,b0,b1=a;X,_,_,_,T,ls=PR[s,N];q=np.flatnonzero((T>=b0)&(T<b1));o=[];Rf=[];Y=[]
    for s2 in HH:
        X2,w,l2,f2,T2,l_=PR[s2,N];k=np.flatnonzero((T2<b0-76*3600)&np.isfinite(X2[:,0])&np.isfinite(w))[::3];Rf.append(np.c_[X2[k],l_[k,None]*.5]);Y.append(np.c_[w[k],l2[k],f2[k]])
    Rf=np.vstack(Rf).astype(np.float32);Y=np.vstack(Y);Q=np.c_[X[q],ls[q,None]*.5].astype(np.float32);Q=np.nan_to_num(Q);out=np.full((len(q),8),np.nan)
    if len(Rf)<3000:return s,N,q,out
    r2=(Rf**2).sum(1);D=(Q**2).sum(1)[:,None]+r2[None]-2*Q@Rf.T
    for u,K in enumerate((50,300)):
        ii=np.argpartition(D,K,1)[:,:K];z=Y[ii];out[:,4*u]=z[:,:,0].mean(1);out[:,4*u+1]=z[:,:,1].mean(1);out[:,4*u+2]=z[:,:,2].mean(1);out[:,4*u+3]=np.take_along_axis(D,ii,1).mean(1)
    return s,N,q,out
if __name__=='__main__':
    B=np.arange(1506816000,1797600000,30*86400);O={s:{N:np.full((len(HH[s]['t']),8),np.nan) for N in(24,72,168)} for s in HH}
    with ProcessPoolExecutor(3) as e:
        for s,N,q,o in e.map(job,[(s,N,b,b+30*86400) for s in HH for N in(24,72,168) for b in B]):O[s][N][q]=o
    for s in HH:pickle.dump((HH[s]['t'],{'passé ressemblant 24 h':O[s][24],'passé ressemblant 3 j':O[s][72],'passé ressemblant 7 j':O[s][168],'passé ressemblant, tout':np.hstack([O[s][N] for N in(24,72,168)])}),open(f'../r25/b3-{s}.pkl','wb'))
    print('ok')
