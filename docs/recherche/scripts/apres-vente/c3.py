# seuils BTC et ETH rejugés avec les alertes et l'ordre posé juste après la vente
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9,b4;from a9 import *
from b4 import s11,RN
from scipy.ndimage import maximum_filter1d
@nb.njit
def s14(O,H,L,C,Z,ok,lk,day,sg,la,lb,pm,seed):
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;no=-1;xt=-1;lv=np.array([la,lb]);lo_=4;hi_=4;ch=0;mv=0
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
    md,hs,la,lb=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));ZZ=G[md]
    R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q'],s,.1,12,0.)[0];Q=ZZ*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s14(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],O[:,i:j],la,lb,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(8,20),(8,)];VA=[(7,9)]+[(a,b) for a in(4,5,6,7,8,9,10) for b in(6,7,8,9,10,11,12) if (a,b)!=(7,9)];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    A=WY<2023
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=len(BA)*8))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean((2,3))/12;B=np.sort(g,2)[...,:7].mean(2)
    o=np.argsort([-(g[:,i]-g[:,0]).mean() for i in range(len(VA))])
    print('règle',f'{g[:,0].mean():+.2f}','7 pires',f'{B[:,0].mean():+.2f}')
    for i in list(o[:14])+list(o[-3:]):
        la,lb=VA[i];v=g[:,i];d=v-g[:,0];print(f'BTC {74+la} ETH {74+lb}  {v.mean():+.2f} '+f'écart {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % moins {100*(d<-.01).mean():.0f} % | 7 pires {B[:,i].mean():+.2f} | ventes {X[:,i,...,1].mean():.0f}')
    d=g-g[:,:1];a=d[:,:,A].mean((0,2));b=d[:,:,~A].mean((0,2));n=lambda i:f'BTC {74+VA[i][0]} ETH {74+VA[i][1]}'
    print('choisi 20-22 :',n(a.argmax()),'→ 23-25 %+.2f'%b[a.argmax()],'| choisi 23-25 :',n(b.argmax()),'→ 20-22 %+.2f'%a[b.argmax()],'| corrélation %.2f'%np.corrcoef(a,b)[0,1])
    M=g.mean((0,2))
    print('     '+' '.join(f'E{80+k}  ' for k in range(7)))
    for a in(4,5,6,7,8,9,10):print(f'B{74+a}',' '.join(f'{M[VA.index((a,b))]:+.2f}' for b in(6,7,8,9,10,11,12)))
