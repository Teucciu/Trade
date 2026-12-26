# refuser l'ordre selon la place du prix d'achat : par rapport au plus bas récent, raideur de la courbe des chances, stabilité de la zone, distance de l'autre crypto ; seuils appris sur 2020-22 ; témoin : même masque décalé dans le temps
import sys;sys.path[:0]=['../r39','../r38','../r35','../r37']
import a9,b4;from a9 import *
from b4 import s11,RN
from scipy.ndimage import minimum_filter1d
FE=['P / bas 5 j','P / bas 7 j','P / bas 14 j','P / bas 30 j','raideur dessous','raideur dessus','zone bouge 24 h','zone bouge 72 h','zone / il y a 24 h','zone / il y a 72 h','distance de l autre','écart des distances']
def lo(L,d):
    w=d*288;return np.roll(np.stack([minimum_filter1d(np.nan_to_num(L[c],nan=9e9),w,origin=(w-1)//2) for c in(0,1)]),1,1)
def sh(x,k):y=np.roll(x,k,1);y[:,:k]=np.nan;return y
def feats(md):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;Q=G[md];P=np.stack([Q[0,7],Q[1,9]]);r=[]
    for d in(5,7,14,30):
        if ('lo',d) not in G:G['lo',d]=lo(L,d)
        r.append(P/G['lo',d]-1)
    U=np.stack([Q[0,2],Q[1,4]]);D=np.stack([Q[0,12],Q[1,14]]);r+=[1-D/P,U/P-1]
    lp=np.log(P);r+=[np.nanmax([sh(lp,k) for k in range(0,j*288,j*24)],0)-np.nanmin([sh(lp,k) for k in range(0,j*288,j*24)],0) for j in(1,3)];r+=[lp-sh(lp,288),lp-sh(lp,864)]
    x=1-P/O;r+=[x[::-1],x[::-1]-x];return r
def job(a):
    md,hs,f,q,shf=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));ZZ=G[md]
    if q:
        if G.get('fm')!=md:G['f']=feats(md);G['fm']=md
        x=G['f'][f];tr=ok&np.isfinite(x)&(T5<1672531200);bad=np.zeros_like(ok)
        for c in(0,1):th=np.quantile(x[c][tr[c]],q if q>0 else 1+q);bad[c]=(x[c]<th) if q>0 else (x[c]>th)
        if shf:bad=np.roll(bad,shf*288,1)
        ok=ok&~bad
    R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q'],s,.1,12,0.)[0];Q=ZZ*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s11(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],O[:,i:j],4,4,0,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(8,20)]
def go(VA,name,top=99):
    CF=[(b,)+v for v in VA for b in BA]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=max(1,len(CF)//3)))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12;B=np.sort(g,2)[...,:7].mean(2);o=np.argsort([-(g[:,i]-g[:,0]).mean() for i in range(len(VA))]);print('règle',f'{g[:,0].mean():+.2f}','7 pires',f'{B[:,0].mean():+.2f}')
    for i in o[:top]:
        v=g[:,i];d=v-g[:,0];print(name(VA[i]).ljust(46)+f'écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | 7 pires {B[:,i].mean():+.2f} | ventes {X[:,i,...,1].mean():.0f}')
    return X
nm=lambda v:'règle' if not v[1] else f'{FE[v[0]]}, sans les {100*abs(v[1]):.0f} % {"bas" if v[1]>0 else "hauts"}'+(f' (décalé {v[2]} j)' if v[2] else '')
if __name__=='__main__':
    go([(0,0,0)]+[(f,q,0) for f in range(len(FE)) for q in(.15,.3,-.15,-.3)],nm)
