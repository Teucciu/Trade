# apprendre plusieurs objectifs à la fois : contrôle sur d'autres heures et un autre tirage, partie par partie du modèle
import sys;import k1;from k1 import *
OFF=int(sys.argv[2]);SD=int(sys.argv[3])
def rowsG(t,X,o,h,l,ti,eth,step,g,T,only=False):
    s=t//3600%step==OFF;t,X=t[s],X[s];ix=np.searchsorted(ti,t).astype(np.int64);Y=touch(o,h,l,ix,GR,1+g/100+.0024,T,6);R=[]
    for q,d in enumerate(GR):
        m=np.isfinite(Y[:,q]);z=depth(X[m],d);sg=np.exp(z[:,FV])*np.sqrt(T);z[:,ZT]=(g+.2)/sg;z[:,DZ]=d/sg;R.append(np.c_[t[m],np.full(m.sum(),q),np.full(m.sum(),eth),Y[m,q],z])
    return np.vstack(R)
k1.rowsG=rowsG
VV={'app':[(2,72)],'objectifs 1 à 4 %':V['objectifs 1 à 4 %'],'objectifs et durées':[(2,72),(1,72),(1.5,72),(3,72),(4,72),(2,36),(2,144)]}
def parts(M,Z):X=np.nan_to_num(Z[:,4:]).astype(np.float32);return np.c_[M[0].predict_proba(prep(X))[:,1],M[1].predict(X),M[2].predict_proba(X)[:,1]]
def job(a):
    yv,nm=a;c0,c1=[pd.Timestamp(f'{k}-01-01').timestamp() if k!=2020 else pd.Timestamp('2020-07-01').timestamp() for k in(yv,yv+1)];N=TR[(2,72)];te=(N[:,0]>=c0)&(N[:,0]<c1)&(N[:,1]<=7);cut=lambda x,T:x[x[:,0]<c0-(T+8)*3600]
    P_=[cut(TR[k],k[1]) for k in VV[nm]];n=len(P_);w=np.concatenate([np.full(len(x),1. if i==0 else 1/(n-1)) for i,x in enumerate(P_)]);return yv,nm,np.flatnonzero(te),parts(fitw(np.vstack(P_),w,SD),N[te])
if __name__=='__main__':
    t0=time.time();gs=VV['objectifs et durées']
    with ProcessPoolExecutor(4) as e:r=list(e.map(ld,[(i,s,g,T,int(sys.argv[1])) for g,T in gs for i,s in enumerate(('BTC','ETH'))]))
    for i,g in enumerate(gs):TR[g]=np.vstack(r[2*i:2*i+2])
    N=TR[(2,72)];P={n:np.full((len(N),3),np.nan) for n in VV}
    with mp.get_context('fork').Pool(4) as ex:
        for yv,nm,ix,p in ex.imap_unordered(job,[(y,n) for n in reversed(list(VV)) for y in range(2026,2019,-1)]):P[nm][ix]=p
    pickle.dump((N[:,:4],P),open(B+f'r35/k2-{OFF}.pkl','wb'));print('durée',round(time.time()-t0),flush=True)
