# Modèle « en direct », calculable dans l'app avec les bougies 1 h : P(toucher +u % / −d % en T h) et P(+u avant −d en 72 h)
import os;os.environ['OMP_NUM_THREADS']='1'
import numpy as np,pandas as pd,json,sys,pickle;from f import load;from h1 import bars;from numba import njit,prange
from sklearn.linear_model import LogisticRegression;from sklearn.metrics import roc_auc_score as auc,brier_score_loss as bs;from concurrent.futures import ProcessPoolExecutor
LV=np.array([.15,.3,.5,.75,1,1.5,2,2.5,3,4,5,6,8,10.]);TS=np.array([3,6,12,24,48,72,120,168]);YR=lambda y:pd.Timestamp(f'{y}-01-01').timestamp()
@njit(cache=True)
def hit(o,h,l,ix,lv,T):
    m=len(ix);k=len(lv);U=np.full((m,k),99999,np.int32);D=np.full((m,k),99999,np.int32);n=len(o)
    for a in range(m):
        i=ix[a];p=o[i];u=0;d=0
        for j in range(i,min(n,i+T)):
            while u<k and h[j]>=p*(1+lv[u]/100): U[a,u]=j-i;u+=1
            while d<k and l[j]<=p*(1-lv[d]/100): D[a,d]=j-i;d+=1
            if u==k and d==k: break
    return U,D
def state(b,eth):   # à l'ouverture de l'heure i : bougies terminées + prix = ouverture
    o,h,l,c,v=[b[k] for k in('o','h','l','c','v')];pk=(np.log(h/l)**2/(4*np.log(2)));pv=lambda w:np.sqrt(pk.rolling(w).mean()).shift(1)*100;s=pv(24).clip(lower=.05);F={'ls':np.log(s)}
    for w in(3,6,72,168,720): F[f'v{w}']=np.log(pv(w).clip(lower=.02)/s)
    for w in(1,4,24,72,168): F[f'r{w}']=(np.log(o/c.shift(w+1))*100/(s*w**.5)).clip(-5,5)
    F['vr']=np.log((v.rolling(24).mean()/v.rolling(720).mean()).shift(1).clip(lower=.05))
    for w in(168,720): H=h.rolling(w).max().shift(1);L=l.rolling(w).min().shift(1);F[f'p{w}']=((o-L)/(H-L)).clip(-.5,1.5)
    hr=(b.t//3600)%24;F['hs']=np.sin(hr*np.pi/12);F['hc']=np.cos(hr*np.pi/12);F['we']=((b.t//86400+4)%7).isin([0,6])*1.;F['eth']=eth;return pd.DataFrame(F)
ST=['ls','v3','v6','v72','v168','v720','r1','r4','r24','r72','r168','vr','p168','p720','hs','hc','we','eth']
def design(F,x,T,y=None):   # variables : distance z, temps, état, et leurs croisements avec z
    s=np.exp(F[:,0]);z=x/(s*np.sqrt(T));lz=np.log(z);lt=np.log(T/24);A=[lz,z,z*z,lz*lz,lt,lt*lz,lt*z,lt*lt]
    if y is not None: w=y/(s*np.sqrt(T));lw=np.log(w);A+=[lw,w,w*w,lw*lw,np.log(y/x),lz*lw,z*w,y/(x+y)]
    return np.column_stack(A+[F]+[F[:,k]*lz for k in(0,1,3,4,5,14,15,16)])
def data(seed=1):
    g=np.random.default_rng(seed);R={k:[] for k in('up','dn','race')}
    for s in('BTC','ETH'):
        d=load(s);b=bars(d,12);F=state(b,1.*(s=='ETH'));i5=np.searchsorted(d['t'],b.t.values);ok=np.where((np.arange(len(b))>760)&(i5+2016<len(d['t'])))[0][::2];U,D=hit(d['o'],d['h'],d['l'],i5[ok],LV,2016);X=F.values[ok];t=b.t.values[ok];n=len(ok);k=np.arange(n)
        for rep in range(2):
            a=g.integers(0,len(LV),n);T=TS[g.integers(0,len(TS),n)]
            for nm,M in(('up',U),('dn',D)): R[nm].append((X,LV[a],T,None,(M[k,a]<T*12)*1,t))
            a=g.integers(0,len(LV),n);e=g.integers(1,len(LV),n);R['race'].append((X,LV[a],np.full(n,72),LV[e],((U[k,a]<D[k,e])&(U[k,a]<864))*1,t))
    return {k:[np.concatenate([r[j] for r in v]) if v[0][j] is not None else None for j in range(6)] for k,v in R.items()}
def fit(A,y):
    m,s=A.mean(0),A.std(0)+1e-9;g=LogisticRegression(C=.02,max_iter=300).fit((A-m)/s,y);k=g.coef_[0]/s;return np.r_[g.intercept_[0]-(k*m).sum(),k]
sg=lambda w,A:1/(1+np.exp(-(w[0]+A@w[1:])))
def job(a):
    k,y=a;X,x,T,e,Y,t=pickle.load(open("data/m1d.pkl","rb"))[k];tr=t<YR(y)-170*3600 if y<2027 else t>0;w=fit(design(X[tr],x[tr],T[tr],None if e is None else e[tr]),Y[tr])
    if y==2027: return k,y,w,None
    te=(t>=YR(y))&(t<YR(y+1));return k,y,w,pd.DataFrame(dict(p=sg(w,design(X[te],x[te],T[te],None if e is None else e[te])),y=Y[te],t=t[te],T=T[te],x=x[te]))
if __name__=='__main__':
    pickle.dump(data(),open("data/m1d.pkl","wb"))
    with ProcessPoolExecutor(3) as ex: O=list(ex.map(job,[(k,y) for k in('up','dn','race') for y in range(2021,2028)]))
    pickle.dump({(k,y):w for k,y,w,_ in O},open('data/m1.pkl','wb'))
    for k in('up','dn','race'):
        Q=pd.concat([q for kk,_,_,q in O if kk==k and q is not None])
        for nm,z in(('2021-23',Q.t<YR(2024)),('2024-26',Q.t>=YR(2024))): q=Q[z];print(k,nm,f'AUC {auc(q.y,q.p):.3f} brier {bs(q.y,q.p):.4f} |',' '.join(f'{100*g.p.mean():.0f}→{100*g.y.mean():.0f}' for _,g in q.groupby((q.p*10).astype(int).clip(0,9))))
        if k!='race': q=Q[Q.t>=YR(2024)];print('   par durée :',' '.join(f'{T}h {100*g.p.mean():.0f}→{100*g.y.mean():.0f}' for T,g in q.groupby('T')),'| moitié haute par durée :',' '.join(f'{T}h {100*g.p.mean():.0f}→{100*g.y.mean():.0f}' for T,g in q[(q.p>.6)&(q.p<.9)].groupby('T')))
