# « J'achète maintenant ou j'attends la zone ? » : mesuré à chaque heure, BTC + ETH, bougies 5 min
import os,sys,pickle,numpy as np,pandas as pd
from numba import njit
from f import load
from p2 import A,t,TS
os.chdir('../r13');sys.path.insert(0,'.');from t4 import lev,X
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0]
D={s:(X[s]['t'],P[s][:,0]*100,lev((GR,P),s,.80)[0]) for s in('BTC','ETH')};os.chdir('../r14');g=1.02/.998001
@njit(cache=True)
def hit(O,H,L,ix,g):
    r=np.full((len(ix),2),-1.)
    for j in range(len(ix)):
        i=ix[j];T=O[i]*g;m=O[i]
        for k in range(i,len(O)):
            m=min(m,L[k])
            if H[k]>=T: r[j,0]=k-i;break
        r[j,1]=(m/O[i]-1)*100
    return r
@njit(cache=True)
def race(O,H,L,ix,z,g,N):
    r=np.zeros(len(ix))
    for j in range(len(ix)):
        i=ix[j]
        for k in range(i,min(len(O),i+N)):
            if L[k]<=z[j]: r[j]=1;break
            if H[k]>=O[i]*g: r[j]=2;break
    return r
@njit(cache=True)
def nxt(L,lv):
    n=len(L);r=np.full(n,np.inf);last=np.inf
    for i in range(n-1,-1,-1):
        if L[i]<=lv[i]: last=i
        r[i]=last-i
    return r

R=[];NX=[]
for q,s in enumerate(('BTC','ETH')):
    T,c,z=D[s];i=np.searchsorted(t,T);ok=(i<len(t))&np.isfinite(c);ok[ok]&=t[i[ok]]==T[ok];ix=i[ok];h=hit(A['o'][q],A['h'][q],A['l'][q],ix,g);rc=race(A['o'][q],A['h'][q],A['l'][q],ix,np.nan_to_num(z[ok],nan=-1.),g,864)
    k=(np.searchsorted(T,t,side='right')-1).clip(0);lv=np.where(t-T[k]<3600,np.nan_to_num(z[k],nan=-1.),-1.);NX.append(nxt(A['l'][q],lv))
    R.append(pd.DataFrame(dict(s=s,i=ix,t=T[ok],c=c[ok],z=z[ok],o=A['o'][q][ix],w=h[:,0]/288,low=h[:,1],hit=h[:,0]>=0,rc=rc)))
d=pd.concat(R);d['drop']=(1-d.z/d.o)*100;any_=np.minimum(NX[0],NX[1])/288;d['nx']=any_[d.i];d['age']=(len(t)-d.i)/288
def ok(x,n): y=x[x.age>n];return 100*((y.hit)&(y.w<=n)).mean() if len(y) else np.nan
for T0 in('2020-07-01','2024-01-01'):
    e=d[d.t>=TS(T0)];print('\nAcheter maintenant, selon la chance affichée, depuis',T0,len(e))
    for a,b in((40,55),(55,60),(60,65),(65,70),(70,75),(75,80),(80,85),(85,90),(90,100)):
        x=e[(e.c>=a)&(e.c<b)]
        if len(x)<50: print(a,b,len(x));continue
        J=x.t.floordiv(86400) if hasattr(x.t,'floordiv') else x.t//86400
        print(f'{a}-{b}% : {len(x):6d} h, {J.nunique():4d} jours | annoncé {x.c.mean():.0f} | +2% en 3 j {ok(x,3):.0f} 7 j {ok(x,7):.0f} 30 j {ok(x,30):.0f} 90 j {ok(x,90):.0f} | creux médian {x.low.median():.1f}% 1/10 {x.low.quantile(.1):.0f}%')
    y=e[(e.c<80)&e.z.notna()&(e.age>3)]
    print('hors zone, zone 80 % existante :',len(y),'h, distance médiane',round(y['drop'].median(),1))
    for a,b in((0,2),(2,4),(4,6),(6,8),(8,10.1)):
        x=y[(y['drop']>=a)&(y['drop']<b)];print(f'  zone à {a}-{b}% : en 3 j, zone touchée d’abord {100*(x.rc==1).mean():.0f}%, +2% d’abord (hausse loupée) {100*(x.rc==2).mean():.0f}%, ni l’un ni l’autre {100*(x.rc==0).mean():.0f}% ({len(x)})')
    m=e[(e.c<80)&(e.age>90)];print('prochaine entrée en zone (BTC ou ETH), jours :',{q:round(float(m.nx.quantile(q)),1) for q in(.25,.5,.75,.9)},'| après une hausse loupée',{q:round(float(y[(y.rc==2)&(y.age>90)].nx.quantile(q)),1) for q in(.5,.75,.9)})
d[['s','t','o','z','rc','c']].to_pickle('data/p7.pkl');d[(d.t>=TS('2020-07-01'))&(d.c<80)&d.z.notna()&(d.age>3)].iloc[::13][['s','t','o','z','rc']].to_json('data/p7.json',orient='values')
