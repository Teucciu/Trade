# pas d'achat trop près du plus haut des W derniers jours : le prix de l'ordre doit être au moins x % dessous (abaissé, ou ordre refusé)
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9,b4;from a9 import *
from b4 import s11,RN
from scipy.ndimage import maximum_filter1d
def job(a):
    md,hs,W,x,mo=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));ZZ=G[md]
    if W:
        if ('h',W) not in G:w=W*288;h=np.stack([maximum_filter1d(np.nan_to_num(H[c]),w,origin=(w-1)//2) for c in(0,1)]);G['h',W]=np.roll(h,1,1)
        cap=G['h',W]*(1-x/100)
        if mo<2:ZZ=np.minimum(ZZ,cap[:,None]) if mo==0 else np.where(ZZ<=cap[:,None],ZZ,np.nan)
        else:ZZ=np.where((ZZ<=cap[:,None])|(G['MA'][200]<=1)[:,None],ZZ,np.nan)
        ZZ=ZZ.astype(np.float32)
    R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q'],s,.1,12,0.)[0];Q=ZZ*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s11(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],O[:,i:j],4,4,0,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(8,20),(8,)];VA=[(0,0,0)]+[(W,x,mo) for W in(3,7,14,30) for x in(2,4,6,8,10) for mo in(0,1)]+[(W,x,2) for W in(7,14,30) for x in(4,6,8)];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=len(BA)*8))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12;B=np.sort(g,2)[...,:7].mean(2)
    o=np.argsort([-(g[:,i]-g[:,0]).mean() for i in range(len(VA))])
    print('règle',f'{g[:,0].mean():+.2f}','7 pires',f'{B[:,0].mean():+.2f}')
    for i in list(o[:16])+list(o[-6:]):
        W,x,mo=VA[i];v=g[:,i];d=v-g[:,0];print(f'{W} j, {x} % {["abaissé","refusé","refusé en hausse"][mo]}'.ljust(30)+f'écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | 7 pires {B[:,i].mean():+.2f} | ventes {X[:,i,...,1].mean():.0f}')
