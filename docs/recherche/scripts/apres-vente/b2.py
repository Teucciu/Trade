# valeur de l'attente : à chaque heure, le niveau (74 à 92 %) qui maximise  chance d'être touché × (gain − coût d'un blocage)
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,warnings;from scipy.special import ndtr;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(0.,0.,0),(-.5,0.,1),(1.,.3,2)]
@nb.njit
def s9(O,H,L,C,Zt,Zl,Zh,sc,ok,lk,pm,seed):   # comme s6, mais la crypto est choisie par le score sc (nan : la plus proche)
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;no=-1;mx=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:tot+=max(t,O[q,k])/f*F2-1;v+=1;mx=max(mx,k-kl);q=-1;s0=-1
            else:st+=1
        if q<0:
            if lk[k]:
                b=-1;bd=-9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z:
                        x=sc[s,k] if sc[s,k]==sc[s,k] else -(1-z/O[s,k])
                        if x>bd:bd=x;b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:q=s0;f=min(P,O[s0,k]);kl=k
    if q>=0:mx=max(mx,n-kl)
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,mx/288
PP=np.arange(74,93)/100.
def vola():
    if 'sg' not in G:
        T5,O,H,L,C,Z,hr,ag,bu=n1.D;r=[]
        for q in(0,1):
            x=np.log(H[q]/L[q])**2/(4*np.log(2));x=np.where(np.isfinite(x),x,0);a=pd.Series(x);r.append(np.sqrt(np.maximum(.5*a.rolling(288,min_periods=50).mean()+.5*a.rolling(2016,min_periods=50).mean(),1e-9)*12).shift(1).bfill().values)
        G['sg']=np.stack(r)   # par heure
    return G['sg']
def job(a):
    md,K,T,dk,byscore=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    ZX=G[md];ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));sg=vola();n=len(T5);Zt=np.full((2,n),np.nan,np.float32);Zl=Zt.copy();Zh=Zt.copy();SC=np.full((2,n),np.nan)
    if K==0:
        for c,l in((0,7),(1,9)):Zt[c]=ZX[c,l];Zl[c]=ZX[c,l-4];Zh[c]=ZX[c,l+4]
    else:
        h=np.flatnonzero(T5%3600==0);rep=np.clip(np.searchsorted(h,np.arange(n),'right')-1,0,None);m=np.arange(len(h))
        for c in(0,1):
            Q=ZX[c][:,h];key=(md,c,T)
            if key not in G:G[key]=np.where(np.isfinite(Q),2*ndtr(-np.maximum(np.log(O[c][h][None]/Q),0)/(sg[c][h][None]*np.sqrt(T))),0).astype(np.float32)
            k=K+(dk if c else 0);gn=2-.12*PP-(1-PP)*k;s=np.where(np.isfinite(Q),G[key]*gn[:,None],-9.);i=s.argmax(0);b=s[i,m];g=b>0
            put=lambda x,y:x[c].__setitem__(slice(None),np.where(T5-T5[h][rep]<3600,y[rep],np.nan))
            put(Zt,np.where(g,Q[i,m],np.nan));put(Zl,np.where(g,Q[np.maximum(i-4,0),m],np.nan));put(Zh,np.where(g&(i+4<19),Q[np.minimum(i+4,18),m],np.nan));put(SC,np.where(g,b,np.nan) if byscore else np.full(len(h),np.nan))
    R=[]
    for o,p,s in RN:
        f=np.float32(1+o/100);lk=G['lk'][s];r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s9(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Zt[:,i:j]*f,Zl[:,i:j]*f,Zh[:,i:j]*f,SC[:,i:j],ok[:,i:j],lk[i:j],p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
CF=[(0,0,0,0)]+[(K,T,d,b) for K in(8,8.7,9.4,10,10.8) for T in(1.5,4,10) for d in(0,1.) for b in(0,1)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=8))).reshape(6,len(CF),3,len(WS),4)
    np.save('b2.npy',X);g=100*X[...,0].mean(2)/12;d=g-g[:,:1];A=WY<2023;print('règle',np.round(g[:,0].mean(1),2),'7 pires %+.2f'%np.mean([np.sort(x)[:7].mean() for x in g[:,0]]))
    o=np.argsort(-d.mean((0,2)))
    for i in o[:14].tolist()+o[-3:].tolist():
        c=CF[i];print(f'coût {c[0]:4.1f} ETH +{c[2]} horizon {c[1]:3d} h choix {"valeur" if c[3] else "proche"} : {d[:,i].mean():+.2f} | '+' '.join(f'{x:+.2f}' for x in d[:,i].mean(1))+f' | 20-22 {d[:,i][:,A].mean():+.2f} 23-25 {d[:,i][:,~A].mean():+.2f} | mieux {100*(d[:,i]>.01).mean():.0f} % | 7 pires {np.mean([np.sort(x)[:7].mean() for x in g[:,i]]):+.2f} | ventes {X[:,i,...,1].mean():.0f} placé {100*X[:,i,...,2].mean():.0f} %')
    a=d[:,1:][:,:,A].mean((0,2));b=d[:,1:][:,:,~A].mean((0,2));print('corrélation %.2f'%np.corrcoef(a,b)[0,1],'choisi 20-22 → 23-25 %+.2f'%b[a.argmax()],'choisi 23-25 → 20-22 %+.2f'%a[b.argmax()])
