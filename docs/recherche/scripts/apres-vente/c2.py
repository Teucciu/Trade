# sortir d'un achat bloqué : après D jours, vendre au marché si la perte est de x % au plus (ou dès qu'elle repasse sous x %) ; ou stop fixe ; mode 2 : seulement si une autre zone est touchée
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9,b4;from a9 import *
from b4 import s11,RN
from scipy.ndimage import maximum_filter1d
@nb.njit
def s13(O,H,L,C,Z,ok,lk,day,D,x,mode,pm,seed):
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;no=-1;xt=-1;lv=np.array([7,9]);out=0;FT=.998*.998
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2;hit=H[q,k]>=t;x0=0.
            if hit:x0=max(t,O[q,k])/f*F2-1
            elif mode==1 and k-kl>=D*288 and lk[k] and C[q,k]/f*.998*.999-1>=-x/100:hit=True;x0=C[q,k]/f*.998*.999-1;out+=1
            elif mode==2 and L[q,k]<=f*(1-x/100):hit=True;x0=min(O[q,k],f*(1-x/100))/f*.998*.999-1;out+=1
            elif mode==3 and k-kl>=D*288 and lk[k]:
                o=1-q;z=Z[o,lv[o],k]
                if ok[o,k] and z==z and 1-z/O[o,k]<.01 and C[q,k]/f*.998*.999-1>=-x/100:hit=True;x0=C[q,k]/f*.998*.999-1;out+=1
            if hit:
                tot+=x0;v+=1;q=-1;s0=-1
                if day[k]:xt=k+np.random.randint(1,12)
        if q<0:
            if lk[k] or k==xt:
                b=-1;bd=1e9
                for s in range(2):
                    z=Z[s,lv[s],k]
                    if ok[s,k] and z==z:
                        y=1-z/O[s,k]
                        if y<bd:bd=y;b=s
                keep=False
                if s0>=0 and ok[s0,k]:
                    a=lv[s0];lo=Z[s0,a-4,k];hi=Z[s0,a+4,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Z[s0,a,k]
                if not keep:
                    s0=b
                    if b>=0:P=Z[b,lv[b],k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:q=s0;f=min(P,O[s0,k]);kl=k
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,out
def job(a):
    md,hs,D,x,mo=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));ZZ=G[md]
    R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q'],s,.1,12,0.)[0];Q=ZZ*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s13(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],D,float(x),mo,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(8,20),(8,)];VA=[(0,0,0)]+[(D,x,1) for D in(3,7,14,30,60) for x in(0,2,5,10,20,99)]+[(0,x,2) for x in(5,10,15,20,30)]+[(D,x,3) for D in(7,30) for x in(5,10,20,99)];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=len(BA)*8))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12;B=np.sort(g,2)[...,:7].mean(2)
    o=np.argsort([-(g[:,i]-g[:,0]).mean() for i in range(len(VA))])
    print('règle',f'{g[:,0].mean():+.2f}','7 pires',f'{B[:,0].mean():+.2f}')
    for i in list(o[:16])+list(o[-6:]):
        W,x,mo=VA[i];v=g[:,i];d=v-g[:,0];print(['règle',f'après {W} j si perte < {x} %',f'stop à -{x} %',f'après {W} j vers autre zone, < {x} %'][mo].ljust(40)+f'écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | 7 pires {B[:,i].mean():+.2f} | ventes {X[:,i,...,1].mean():.0f} dont à perte {X[:,i,...,2].mean():.1f}')
