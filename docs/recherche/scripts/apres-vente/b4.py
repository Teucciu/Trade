# largeur de la bande « garder l'ordre » (0 à 8 points, en haut et en bas) et choix entre BTC et ETH (écart brut, écart rapporté à l'agitation, zone la plus sûre), avec alertes et ordre après la vente
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9;from a9 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)]
@nb.njit
def s11(O,H,L,C,Z,ok,lk,day,sg,lo_,hi_,ch,pm,seed):
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;no=-1;xt=-1;lv=np.array([7,9]);mv=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:
                tot+=max(t,O[q,k])/f*F2-1;v+=1;q=-1;s0=-1
                if day[k]:xt=k+np.random.randint(1,12)
        if q<0:
            if lk[k] or k==xt:
                b=-1;bd=1e9
                for s in range(2):
                    z=Z[s,lv[s],k]
                    if ok[s,k] and z==z:
                        x=1-z/O[s,k]
                        if ch==1:x=x/sg[s,k]
                        elif ch==2:x=x/sg[s,k]**.5
                        elif ch==3:x=x*(1. if s==0 else .8)
                        elif ch==4:x=x*(.8 if s==0 else 1.)
                        if x<bd:bd=x;b=s
                keep=False
                if s0>=0 and ok[s0,k]:
                    a=lv[s0];lo=Z[s0,max(a-lo_,0),k];hi=Z[s0,min(a+hi_,18),k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Z[s0,a,k]
                if not keep:
                    if b!=s0 or (b>=0 and P!=Z[b,lv[b],k]):mv+=1
                    s0=b
                    if b>=0:P=Z[b,lv[b],k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:q=s0;f=min(P,O[s0,k]);kl=k
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,mv
def job(a):
    md,hs,al,lo,hi,ch=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    if 'sg' not in G:
        r=np.log(H/L)**2;c=np.cumsum(np.nan_to_num(r),1);w=2016;s=np.empty_like(c);s[:,:w]=np.nan;s[:,w:]=np.sqrt((c[:,w:]-c[:,:-w])/w);s=np.roll(s,1,1);s[:,:w+1]=np.nanmean(s[:,w+1:w+5000],1)[:,None];G['sg']=s*np.sqrt(288)
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1;xb,xe=(2,3) if al else (N,N)
    if ('q',al) not in G:G['q',al]=np.stack([np.searchsorted(lines(x/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') if x<99 else np.zeros(len(T5),int) for c,x in((0,xb),(1,xe))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q',al],s,.1,12,0.)[0];ZZ=G[md]*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s11(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],ZZ[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],G['sg'][:,i:j],lo,hi,ch,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(7,19),(8,20),(10,22),(8,)];VA=[(1,l,h,c) for l,h,c in((4,4,0),(0,0,0),(1,1,0),(2,2,0),(3,3,0),(6,6,0),(7,8,0),(2,4,0),(4,2,0),(4,8,0),(6,4,0),(4,4,1),(4,4,2),(4,4,3),(4,4,4))];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=len(BA)*3))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12
    for i,(al,l,h,c) in enumerate(VA):
        v=g[:,i];d=v-g[:,0];print(f'garder -{l}/+{h} choix {["écart","agitation","racine","pro ETH","pro BTC"][c]}'.ljust(34)+f'{v.mean():+.2f} | écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | gestes {X[:,i,...,2].mean():.0f}/an ventes {X[:,i,...,1].mean():.0f}')
