# signatures complètes (niveau 3, 4 dimensions, 6 durées) + correction linéaire pénalisée de l'app
from ev import *
@nb.njit
def sigs(c,v,s,ix_,Ns):
    d=4;K=d+d*d+d**3;out=np.full((len(ix_),len(Ns)*K),np.nan);x=np.zeros(d)
    for q in range(len(ix_)):
        i=ix_[q]
        if i<Ns[-1]+170:continue
        for w in range(len(Ns)):
            N=Ns[w];S1=np.zeros(d);S2=np.zeros((d,d));S3=np.zeros((d,d,d));sc=s[i]*N**.5;V=0.;Q=0.
            for j in range(i-N+1,i+1):V+=v[j]
            for j in range(i-N+1,i+1):
                r=np.log(c[j]/c[j-1]);x[0]=1./N;x[1]=r/sc;x[2]=v[j]/V;x[3]=r*r/(s[i]**2*N)
                for a in range(d):
                    for b in range(d):
                        for e in range(d):S3[a,b,e]+=S2[a,b]*x[e]+S1[a]*x[b]*x[e]/2+x[a]*x[b]*x[e]/6
                for a in range(d):
                    for b in range(d):S2[a,b]+=S1[a]*x[b]+x[a]*x[b]/2
                for a in range(d):S1[a]+=x[a]
            z=w*K;out[q,z:z+d]=S1;out[q,z+d:z+d+d*d]=S2.reshape(-1)[:];out[q,z+d+d*d:z+K]=S3.reshape(-1)[:]
    return out
Ns=np.array([12,24,48,72,168,336]);X=np.full((len(t),6*84),np.nan)
for c,m in(('BTC',~eth),('ETH',eth)):
    H=h1(c);s=pd.Series(np.log(H['c'])).diff().rolling(168).std().values;u,inv=np.unique(t[m],return_inverse=True);i=np.searchsorted(H['t'],u)-1;X[m]=sigs(H['c'],np.maximum(H['v'],1e-9),s,i,Ns)[inv]
base_=A[:,[ix[k] for k in FS]].copy()
def ridge(X,lam,off=lo_):
    R=np.full(len(t),np.nan)
    for q in range(1,len(E)-1):
        tr=np.isfinite(app)&(t<E[q]-80*3600);te=np.isfinite(app)&(t>=E[q])&(t<E[q+1]);lo,hi=np.nanquantile(X[tr],[.005,.995],0);f=lambda Z:np.clip(np.nan_to_num(Z,nan=0),lo,hi);a=f(X[tr]);mu,sd=a.mean(0),a.std(0)+1e-9;a=np.c_[(a-mu)/sd,np.ones(tr.sum())*30]
        p=1/(1+np.exp(-off[tr]));W=p*(1-p);be=np.zeros(a.shape[1])
        for _ in range(2):
            p=1/(1+np.exp(-(off[tr]+a@be)));W=p*(1-p);g=a.T@(y[tr]-p)-lam*len(p)*be;H_=(a*W[:,None]).T@a+lam*len(p)*np.eye(a.shape[1]);be+=np.linalg.solve(H_,g)
        R[te]=np.c_[(f(X[te])-mu)/sd,np.ones(te.sum())*30]@be
    return R
if __name__=='__main__':
    dx=np.c_[X,ctx[:,:2]];rn=np.random.default_rng(3);_,iv=np.unique(t,return_inverse=True);W_=rn.normal(size=(iv.max()+1,504))[iv]
    Q={}
    for lam in(.003,.03,.3):Q[f'signature complète λ {lam}']=ridge(dx,lam);Q[f'témoin 504 colonnes λ {lam}']=ridge(W_,lam);Q[f'61 mesures de l app λ {lam}']=ridge(base_,lam)
    np.savez('../r25/b6.npz',**{f'r{i}':v for i,v in enumerate(Q.values())},noms=np.array(list(Q)))
    report(Q,1.);print('fin')
