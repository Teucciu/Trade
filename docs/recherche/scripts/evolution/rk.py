# MiniRocket : 84 formes de 9 bougies à plusieurs échelles, sur 5 séries horaires ; proportion de fois où la forme dépasse un seuil ; puis correction linéaire de l'app
import os,sys,itertools;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
KN=np.array(list(itertools.combinations(range(9),3)))
@nb.njit(parallel=True,fastmath=True)
def feats(S,idx,KN,DI,Q,W):   # S : séries (canaux, temps) ; pour chaque instant, fenêtre de W bougies terminées
    nc=S.shape[0];nk=len(KN);nd=len(DI);nq=Q.shape[-1];F=np.zeros((len(idx),nk*nd*nq),np.float32)
    for r in nb.prange(len(idx)):
        e=idx[r];x=np.empty(W)
        for d in range(nd):
            ch=DI[d,0];di=DI[d,1];a=e-W+1;m=0.;v=0.
            for i in range(W):m+=S[ch,a+i]
            m/=W
            for i in range(W):v+=(S[ch,a+i]-m)**2
            v=np.sqrt(v/W)+1e-9
            for i in range(W):x[i]=(S[ch,a+i]-m)/v
            n=W-8*di
            for k in range(nk):
                c=np.zeros(nq)
                for i in range(n):
                    s=0.
                    for j in range(9):s-=x[i+j*di]
                    s+=3*(x[i+KN[k,0]*di]+x[i+KN[k,1]*di]+x[i+KN[k,2]*di])
                    for q in range(nq):c[q]+=s>Q[k,d,q]
                for q in range(nq):F[r,(k*nd+d)*nq+q]=c[q]/n
    return F
def series(s):
    H=h1(s);k=json.load(open(f'../r13/data/data9/{s}USDT1h.json'))[0];T=H['t'];o,h,l,c,v=[H[z] for z in 'ohlcv'];lc=np.log(c);r=np.r_[0,np.diff(lc)]
    return T,np.array([lc,r,np.log(v+1),np.log(h/l),(c-l)/(h-l+1e-9)*2-1])
def build(W,DI,tag):
    out=[]
    for s,m in(('BTC',~eth),('ETH',eth)):
        T,S=series(s);u,inv=np.unique(t[m],return_inverse=True);i=np.searchsorted(T,u-3600);i=np.minimum(i,len(T)-1);ok=(T[i]==u-3600)&(i>=W);ii=np.where(ok,i,W);out.append((ii,ok,inv,S,m))
    rng=np.random.default_rng(0);S=out[0][3];Q=np.zeros((84,len(DI),2))   # seuils : quantiles 30 et 70 % sur 2018-20 BTC
    g=rng.choice(out[0][0][:len(out[0][0])//4],400);
    for d,di in enumerate(DI):
        x=np.array([S[di[0],e-W+1:e+1] for e in g]);x=(x-x.mean(1,keepdims=True))/(x.std(1,keepdims=True)+1e-9);n=W-8*di[1];w=np.stack([x[:,j*di[1]:j*di[1]+n] for j in range(9)])
        for k in range(84):z=-w.sum(0)+3*w[KN[k]].sum(0);Q[k,d]=np.quantile(z,[.3,.7])
    G=None
    for ii,ok,inv,S,m in out:
        F=feats(S,ii,KN,np.array(DI),Q,W);F[~ok]=np.nan
        if G is None:G=np.full((len(t),F.shape[1]),np.nan,np.float32)
        G[m]=F[inv]
    return G

def nstep(X,lams):   # un pas de Newton pénalisé, cumulé semestre par semestre
    e0=80*3600;ok=np.isfinite(app)&np.isfinite(X[:,0]);first=ok&(t<E[1]-e0);X=np.nan_to_num(X);mu=X[first].mean(0);sd=X[first].std(0)+1e-6;K=X.shape[1]+3
    def Z(m):return np.c_[np.clip((X[m]-mu)/sd,-4,4),(D[m]-2)/1.4,eth[m]*2-1,np.ones(m.sum())*30].astype(np.float32)
    H_=np.zeros((K,K));g=np.zeros(K);n=0;R={l:np.full(len(t),np.nan) for l in lams};a=-9e18
    for q in range(1,len(E)-1):
        m=ok&(t>=a)&(t<E[q]-e0);a=E[q]-e0;z=Z(m);p=app[m];w=(p*(1-p)).astype(np.float32);H_+=(z*w[:,None]).T@z;g+=z.T@(y[m]-p);n+=m.sum();te=ok&(t>=E[q])&(t<E[q+1]);zt=Z(te)
        for l in lams:R[l][te]=zt@np.linalg.solve(H_+l*n*np.eye(K),g)
    return R
def decale(G,j):   # témoin : mesures prises j jours plus tôt
    o=np.full(len(t),-1)
    for m in(~eth,eth):
        u,f=np.unique(t[m],return_index=True);w=np.flatnonzero(m)[f];i=np.searchsorted(u,t[m]-j*86400);i=np.minimum(i,len(u)-1);o[m]=w[i]
    return G[o]
if __name__=='__main__':
    import time;t0=time.time();W,dl,tag=(96,(1,4,11),'4 jours') if sys.argv[1]=='c' else (504,(6,20,60),'3 semaines')
    G=build(W,[(c,d) for c in range(5) for d in dl],tag);print(tag,G.shape,round(time.time()-t0),'s',flush=True);R={}
    for l,v in nstep(G,(10.,30.,100.,300.)).items():R[f'MiniRocket {tag}, λ {l}']=v
    for l,v in nstep(decale(G,120),(30.,100.)).items():R[f'témoin : formes d il y a 120 j, λ {l}']=v
    R={k:np.nan_to_num(v) for k,v in R.items()};report(R,1.);np.savez(f'../r27/rk-{sys.argv[1]}.npz',**{str(i):v for i,v in enumerate(R.values())});print('fin',round(time.time()-t0))
