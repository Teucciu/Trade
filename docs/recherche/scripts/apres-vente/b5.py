# après une vente, pendant D heures : racheter au prix du dernier achat (décalé de x %) s'il est au-dessus de la zone, ou zone plus sûre / moins sûre de e points, ou attendre
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9;from a9 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)]
@nb.njit
def s12(O,H,L,C,Z,ok,lk,day,D,dx,e,mode,pm,seed):   # mode 0 rien, 1 même prix, 2 seuil +e, 3 pause
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;no=-1;xt=-1;lv=np.array([7,9]);ls=-10**9;lf=0.;lc=-1;re=0;gr=0.
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:
                tot+=max(t,O[q,k])/f*F2-1;v+=1;lf=f;lc=q;ls=k;q=-1;s0=-1
                if day[k]:xt=k+np.random.randint(1,12)
        if q<0:
            hot=mode>0 and k-ls<D*12
            if (lk[k] or k==xt or (k-ls==D*12 and mode==3)):
                b=-1;bd=1e9;pb=0.
                for s in range(2):
                    a=lv[s]+(e if hot and mode==2 else 0);z=Z[s,a,k]
                    if hot and mode==3:continue
                    if ok[s,k]:
                        if hot and mode==1 and s==lc:
                            w=lf*(1+dx/100)
                            if w<O[s,k] and (z!=z or w>z):z=w
                        if z==z:
                            x=1-z/O[s,k]
                            if x<bd:bd=x;b=s;pb=z
                keep=False
                if s0>=0 and ok[s0,k] and not hot:
                    a=lv[s0];lo=Z[s0,a-4,k];hi=Z[s0,a+4,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Z[s0,a,k]
                if not keep:
                    s0=b
                    if b>=0:P=pb
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:
                    q=s0;f=min(P,O[s0,k]);kl=k
                    if k-ls<D*12:re+=1
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,re
def job(a):
    md,hs,al,D,dx,e,mo=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1;xb,xe=(2,3) if al else (N,N)
    if ('q',al) not in G:G['q',al]=np.stack([np.searchsorted(lines(x/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') if x<99 else np.zeros(len(T5),int) for c,x in((0,xb),(1,xe))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q',al],s,.1,12,0.)[0];ZZ=G[md]*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s12(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],ZZ[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],D,dx,e,mo,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(7,19),(8,20),(10,22),(8,)];VA=[(1,24,0.,0,0)]+[(1,D,x,0,1) for D in(12,24,72,168) for x in(0.,-.5,-1.)]+[(1,D,0.,e,2) for D in(12,24,72) for e in(-2,-1,1,2)]+[(1,D,0.,0,3) for D in(3,12,24)];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=len(BA)*3))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12
    for i,(al,D,x,c,mo) in enumerate(VA):
        v=g[:,i];d=v-g[:,0];print((f'{D} h '+['règle',f'même prix {x:+.1f} %',f'seuil {c:+d}','pause'][mo]).ljust(26)+f'{v.mean():+.2f} | écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | rachats {X[:,i,...,2].mean():.0f}/an ventes {X[:,i,...,1].mean():.0f}')
