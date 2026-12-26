# ordre suivant posé juste après la vente (OKX prévient) ; ordre du soir plus prudent ; avec et sans alertes à prix ronds
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9;from a9 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)]
@nb.njit
def s10(O,H,L,C,Z,ok,lk,day,aft,eve,hr,te,pm,seed):   # Z : (2, 19) ; aft : regard après la vente ; eve : points de plus au regard du soir
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;no=-1;xt=-1;lv=np.array([7,9]);same=0;last=-1
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:
                tot+=max(t,O[q,k])/f*F2-1;v+=1;q=-1;s0=-1;last=k
                if aft and day[k]:xt=k+np.random.randint(1,12)
            else:st+=1
        if q<0:
            if lk[k] or k==xt:
                b=-1;bd=9.;a=eve if hr[k]>=te or hr[k]<6 else 0
                for s in range(2):
                    z=Z[s,lv[s]+a,k]
                    if ok[s,k] and z==z:
                        x=1-z/O[s,k]
                        if x<bd:bd=x;b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Z[s0,lv[s0]+a-4,k];hi=Z[s0,lv[s0]+a+4,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Z[s0,lv[s0]+a,k]
                if not keep:
                    s0=b
                    if b>=0:P=Z[b,lv[b]+a,k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:
                    q=s0;f=min(P,O[s0,k]);kl=k
                    if last>=0 and k-last<144:same+=1
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,same
def job(a):
    md,hs,al,aft,eve=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1;xb,xe=(2,3) if al else (N,N)
    if ('q',al) not in G:G['q',al]=np.stack([np.searchsorted(lines(x/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') if x<99 else np.zeros(len(T5),int) for c,x in((0,xb),(1,xe))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q',al],s,.1,12,0.)[0];ZZ=G[md]*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s10(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],ZZ[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],aft,eve,loc[i:j],19,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(7,19),(8,20),(9,21),(10,22),(8,),(20,)];VA=[(al,aft,ev) for al in(0,1) for aft,ev in((0,0),(1,0),(0,1),(0,2),(0,3),(0,-1),(1,1))];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=7))).reshape(6,len(VA),len(BA),len(RN),len(WS),4)
    g=100*X[...,0].mean(3)/12
    for nm,s in(('2 REGARDS',slice(0,4)),('1 REGARD',slice(4,6))):
        q=g[:,:,s].mean(2);print(nm)
        for i,(al,aft,ev) in enumerate(VA):
            v=q[:,i];d=v-q[:,0 if not al else len(VA)//2];print(f'  {"alertes" if al else "sans   "} {"ordre après la vente" if aft else ""} {f"soir {ev:+d}" if ev else ""}'.ljust(44)+f'{v.mean():+.2f} | écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | rachats en moins de 12 h {X[:,i][:,s][...,3].mean():.1f}/an')
