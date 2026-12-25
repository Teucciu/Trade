# topologie : persistance des creux et des sommets (H0) et boucles de la trajectoire (H1, plongement de Takens) sur 3 durées
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
@nb.njit
def pers(x):   # persistance H0 des sous-niveaux : liste des (naissance, mort)
    n=len(x);o=np.argsort(x);p=-np.ones(n,np.int64);b=np.empty(n);r=np.empty(n);m=0
    def find(i,p):
        while p[i]!=i:i=p[i]
        return i
    for i in o:
        p[i]=i;b[i]=x[i]
        for j in(i-1,i+1):
            if 0<=j<n and p[j]>=0:
                a=find(j,p);c=find(i,p)
                if a!=c:
                    if b[a]<b[c]:a,c=c,a
                    if x[i]-b[a]>1e-12:r[m]=x[i]-b[a];m+=1
                    p[a]=c
    return r[:m]
@nb.njit(parallel=True)
def h0(lc,s,ix_,Ns):
    F=np.full((len(ix_),len(Ns)*14),np.nan)
    for q in nb.prange(len(ix_)):
        i=ix_[q]
        if i<1000:continue
        for w in range(len(Ns)):
            x=lc[i-Ns[w]+1:i+1]/(s[i]*Ns[w]**.5)
            for g in range(2):
                r=pers(x if g==0 else -x);k=w*14+g*7
                if len(r)==0:r=np.zeros(1)
                z=np.sort(r)[::-1];T=z.sum()+1e-9;F[q,k]=T;F[q,k+1]=z[0];F[q,k+2]=z[1] if len(z)>1 else 0;F[q,k+3]=z[2] if len(z)>2 else 0;F[q,k+4]=-(z/T*np.log(z/T+1e-12)).sum();F[q,k+5]=(z>.15).sum();F[q,k+6]=(z**2).sum()
    return F
def h1f(a):
    from ripser import ripser
    X_,d=a;o=np.zeros((len(X_),4))
    for i,x in enumerate(X_):
        n=len(x)-2*d;p=np.c_[x[:n],x[d:n+d],x[2*d:]][::max(1,n//45)];p=(p-p.mean(0))/(p.std()+1e-9);g=ripser(p.astype(np.float32),maxdim=1)['dgms'][1];l=g[:,1]-g[:,0] if len(g) else np.zeros(1);l=np.sort(l)[::-1];o[i]=(l[0],l.sum(),(l**2).sum(),len(l))
    return o
if __name__=='__main__':
    import time;t0=time.time();Ns=np.array([48,168,504]);X0=np.full((len(t),42),np.nan);X1=np.full((len(t),8),np.nan)
    with ProcessPoolExecutor(4) as e:
        for c,m in(('BTC',~eth),('ETH',eth)):
            H=h1(c);lc=np.log(H['c']);s=pd.Series(lc).diff().rolling(168).std().values;u,inv=np.unique(t[m],return_inverse=True);i=np.searchsorted(H['t'],u)-1;X0[m]=h0(lc,s,i,Ns)[inv]
            U_=np.unique(i//4*4);U_=U_[U_>600]   # boucles : recalculées toutes les 4 h
            for z,(N,d) in enumerate(((72,6),(336,24))):
                W=np.stack([lc[j-N+1:j+1] for j in U_]);r=np.vstack(list(e.map(h1f,[(W[k:k+700],d) for k in range(0,len(W),700)])));J=np.searchsorted(U_,i,'right')-1;v=np.where((J>=0)[:,None],r[np.maximum(J,0)],np.nan);X1[np.flatnonzero(m)[:,None],np.arange(z*4,z*4+4)]=v[inv]
    np.savez('../r27/tpX.npz',X0=X0,X1=X1);print('mesuré',round(time.time()-t0),'s',flush=True);sys.exit()
    GR2['topologie : creux et sommets']=X0;GR2['topologie : boucles']=X1;GR2['topologie, tout']=np.c_[X0,X1];rn=np.random.default_rng(5);_,iv=np.unique(t,return_inverse=True);GR2['témoin au hasard']=rn.normal(size=(iv.max()+1,20)).cumsum(0)[iv]
    R=run(list(GR2),4);report(R);np.savez('../r27/tpR.npz',**{str(i):v for i,v in enumerate(R.values())});print('fin',round(time.time()-t0))
