# 15 familles jamais testées, calculées sur les bougies 1 h terminées (2017-2026)
import os,sys;s_=sys.argv[1];os.chdir('../r21');sys.path.insert(0,'.');from lib import *;import pandas as pd
H=h1(s_);T,o,h,l,c,v=[H[k] for k in 'tohlcv'];n=len(c);S=pd.Series;p=np.log(c);r=np.r_[0,np.diff(p)];P,Rr=S(p),S(r);sg=Rr.rolling(168).std().bfill();sig=sg.values
G={};R=lambda x,N:S(x).rolling(N)
F={}
for N in(168,720):
    v1=R(r,N).var()
    for k in(4,12,24,72):F[f'vr{k}_{N}']=P.diff(k).rolling(N).var()/(k*v1)
    F[f'hu{N}']=np.log(P.diff(16).abs().rolling(N).mean()/P.diff().abs().rolling(N).mean())/np.log(16);F[f'hr{N}']=np.log((R(h,N).max()/R(l,N).min()).apply(np.log)/(R(np.log(h/l),N).mean()))/np.log(N)
G['Hurst et fractales']=F
def words(x,m):
    w=np.zeros(n,int)
    for j in range(m):w=w*2+(np.roll(x,j)>0)
    return w
def pe(x):
    a,b,d=np.roll(x,2),np.roll(x,1),x;return (a<b)*1+(b<d)*2+(a<d)*4
def ent(w,N,K):
    e=np.zeros(n)
    for k in range(K):q=R((w==k)*1.,N).mean().values;e-=np.where(q>0,q*np.log(np.maximum(q,1e-12)),0)
    return e
F={}
for N in(48,168,720):F[f'mots{N}']=ent(words(r,3),N,8);F[f'perm{N}']=ent(pe(c),N,8);F[f'permv{N}']=ent(pe(v),N,8);q=np.abs(r);F[f'conc{N}']=(R(q**2,N).sum()/R(q,N).sum()**2)*N
G['entropie']=F
F={};j=np.arange(n)
for N in(336,1344):
    tot=R(r**2,N).sum();f24=f72=0
    for per in(12,24,48,84,168)+((336,672) if N>1000 else()):
        w=2*np.pi/per;C=(R(r*np.cos(w*j),N).sum()*2/N).values;D_=(R(r*np.sin(w*j),N).sum()*2/N).values;F[f'pui{per}_{N}']=(C**2+D_**2)*N/2/tot
        fc=lambda k:(C*(np.sin(w*(j+k))-np.sin(w*j))-D_*(np.cos(w*(j+k))-np.cos(w*j)))/w
        f24=f24+fc(24);f72=f72+fc(72)
    F[f'prev24_{N}']=f24/sig;F[f'prev72_{N}']=f72/sig
G['cycles de Fourier']=F
F={}
for N in(72,168,720):
    pl=P.shift(1);b=Rr.rolling(N).cov(pl)/pl.rolling(N).var();mu=P.rolling(N).mean()+0;a_=Rr.rolling(N).mean()-b*pl.rolling(N).mean();F[f'force{N}']=b*N;F[f'z{N}']=(P-mu)/P.rolling(N).std();F[f'deriv{N}']=((-a_/b-P)*(1-np.exp((b*72).clip(-20,2)))).clip(-1,1)/sg;F[f't{N}']=b/(Rr.rolling(N).std()/(P.rolling(N).std()*N**.5))
G['retour à la moyenne (Ornstein-Uhlenbeck)']=F
ew=lambda x,hl:S(x).ewm(halflife=hl).mean();z=r/np.r_[sig[0],sig[:-1]];F={}
for hl in(2,8,32,128):
    d,u=ew((z<-2)*1.,hl),ew((z>2)*1.,hl);F[f'bas{hl}']=d;F[f'haut{hl}']=u;F[f'solde{hl}']=d-u;F[f'mag{hl}']=ew(np.where(z<-1,z**2,0),hl)/(ew(z**2,hl)+1e-9)
F['hawkes']=ew((z<-2)*1.,2)-ew((z<-2)*1.,32);G['Hawkes (chutes en chaîne)']=F
@nb.njit
def kal(p,s,q):
    n=len(p);x=p[0];w=0.;P00,P01,P11=1.,0.,1.;A=np.zeros((n,3))
    for i in range(1,n):
        R_=s[i]**2*4;Q=q*s[i]**2;x+=w;P00+=2*P01+P11+Q;P01+=P11;P11+=Q*.01;e=p[i]-x;S_=P00+R_;k0,k1=P00/S_,P01/S_;x+=k0*e;w+=k1*e;P11-=k1*P01;P01*=1-k0;P00*=1-k0;A[i,0]=w/s[i];A[i,1]=e/S_**.5;A[i,2]=(p[i]-x)/s[i]
    return A
F={}
for q in(1.,.05,.002):
    A=kal(p,sig,q)
    for i,k in enumerate(('pente','surprise','ecart')):F[f'{k}{q}']=A[:,i]
G['filtre de Kalman']=F
cs=lambda x:np.r_[0,np.cumsum(x)];F={};V=cs(v)[1:]
for N in(24,72,168):
    p0=np.roll(p,N);s=sig*N**.5;v0=np.roll(V,N);tv=V-v0+1e-9;m1=R(p,N).mean().values-p0;F[f'aire{N}']=m1/s;F[f'aire2_{N}']=(R(p**2,N).mean().values-2*p0*R(p,N).mean().values+p0**2)/s**2
    tp=R(p*j,N).sum().values/N-(j-N)*R(p,N).mean().values-p0*(N+1)/2;F[f'tp{N}']=tp/N/s;F[f'vdp{N}']=(R(V*r,N).sum().values-v0*(p-p0))/tv/s;F[f'levy{N}']=F[f'vdp{N}']-.5*(p-p0)/s;F[f'dv{N}']=(R(V,N).mean().values-v0)/tv
G['signature de chemin']=F
dd=(T-1230940800)/86400;B=h1('BTC');bp=S(np.log10(B['c']),index=B['t']).reindex(T).ffill().values;hv=np.array([1468022400,1589155200,1713571200]);i=np.searchsorted(hv,T)-1;ph=np.where(i>=0,(T-hv[np.maximum(i,0)])/86400/1400,(T-1354060800)/86400/1400);ath=np.maximum.accumulate(h);la=np.maximum.accumulate(np.where(h>=ath,j,0))
F=dict(loi=bp-(5.8451*np.log10(dd)-17.0119),halv=ph,hs=np.sin(2*np.pi*ph),hc=np.cos(2*np.pi*ph),ath=c/ath-1,jath=np.log1p((j-la)/24),mayer=P-np.log(R(c,4800).mean()),an=P.diff(8760));G['loi de puissance et halving']=F
def dts(x):return pd.Timestamp(x,tz='UTC').timestamp()
ME='2017-04-09 2017-05-03 2017-08-12 2017-09-05 2017-12-03 2017-12-22 2018-03-22 2018-04-15 2018-07-26 2018-08-18 2018-11-16 2018-12-06 2019-03-05 2019-03-28 2019-07-07 2019-07-31 2019-10-31 2019-11-20 2020-02-16 2020-03-09 2020-06-17 2020-07-12 2020-10-13 2020-11-03 2021-01-30 2021-02-20 2021-05-29 2021-06-22 2021-09-27 2021-10-18 2022-01-14 2022-02-03 2022-05-10 2022-06-02 2022-09-09 2022-10-02 2022-12-29 2023-01-18 2023-04-21 2023-05-14 2023-08-23 2023-09-15 2023-12-13 2024-01-01 2024-04-01 2024-04-25 2024-08-05 2024-08-28 2024-11-25 2024-12-15 2025-03-15 2025-04-07 2025-07-18 2025-08-11 2025-11-09 2025-11-29 2026-02-26 2026-03-20 2026-06-29 2026-07-23 2026-10-24 2026-11-13'.split();me=np.array([dts(x) for x in ME])
mo=((T-947182440)/86400/29.530588853)%1;dtm=pd.to_datetime(T,unit='s');yd=dtm.dayofyear.values/365.25;dm=dtm.day.values;G['lune, Mercure, saisons']=dict(ls=np.sin(2*np.pi*mo),lc=np.cos(2*np.pi*mo),pleine=np.abs(mo-.5),merc=(np.searchsorted(me,T)%2)*1.,ss=np.sin(2*np.pi*yd),sc=np.cos(2*np.pi*yd),jour=dm*1.,fin=np.minimum(dm-1,dtm.days_in_month.values-dm)*1.,v13=((dtm.dayofweek.values==4)&(dm==13))*1.)
@nb.njit
def td(c,k):
    n=len(c);a=np.zeros(n);b=np.zeros(n)
    for i in range(4*k,n):
        a[i]=a[i-k]+1 if c[i]<c[i-4*k] else 0;b[i]=b[i-k]+1 if c[i]>c[i-4*k] else 0
    return a,b
F={}
for k in(1,4,24):
    a,b=td(c,k);F[f'td{k}']=np.minimum(a,20)-np.minimum(b,20);F[f'neuf{k}']=((a>=9)&(a<=10))*1.-((b>=9)&(b<=10))*1.
G['TD Sequential']=F;F={}
for k in(1,4,24):
    mid=lambda N:(R(h,N*k).max()+R(l,N*k).min())/2;a,b,d=mid(9),mid(26),mid(52);sa,sb=((a+b)/2).shift(26*k),d.shift(26*k);e=sg*k**.5
    F[f'ten{k}']=np.log(c/a)/e;F[f'kij{k}']=np.log(c/b)/e;F[f'nua{k}']=np.log(c/np.maximum(sa,sb))/e;F[f'nub{k}']=np.log(c/np.minimum(sa,sb))/e;F[f'cr{k}']=np.log(a/b)/e;F[f'ch{k}']=(P-P.shift(26*k))/e
G['Ichimoku']=F
@nb.njit
def zig(h,l,c,th):
    n=len(c);A=np.zeros((n,5));d=1;ex=h[0];st=l[0];ie=0;L=np.ones(4)*th;cnt=np.zeros(n)
    for i in range(1,n):
        if d>0:
            if h[i]>ex:ex=h[i];ie=i
            elif l[i]<ex*(1-th):L[1:]=L[:-1].copy();L[0]=np.log(ex/st);st=ex;ex=l[i];ie=i;d=-1;cnt[i]=1
        else:
            if l[i]<ex:ex=l[i];ie=i
            elif h[i]>ex*(1+th):L[1:]=L[:-1].copy();L[0]=np.log(st/ex);st=ex;ex=h[i];ie=i;d=1;cnt[i]=1
        A[i,0]=d;A[i,1]=np.log(c[i]/st)*d/max(L[0],1e-6);A[i,2]=L[0]/max(L[1],1e-6);A[i,3]=L[1]/max(L[2],1e-6);A[i,4]=i-ie
    return A,cnt
F={}
for th in(.02,.05,.1):
    A,cn=zig(h,l,c,th)
    for i,k in enumerate(('sens','rap','v1','v2','age')):F[f'{k}{th}']=np.minimum(A[:,i],500)
    F[f'nb{th}']=R(cn,720).sum()
G['vagues (Elliott, zigzag)']=F;F={}
for k in(4,24):
    O=np.roll(o,k-1);Hk,Lk=R(h,k).max().values,R(l,k).min().values
    for q in range(3):
        x=lambda y:np.roll(y,q*k);e=sig*k**.5;O_,C_,Hh,Ll=x(O),x(c),x(Hk),x(Lk);F[f'corps{k}_{q}']=np.log(C_/O_)/e;F[f'haut{k}_{q}']=np.log(Hh/np.maximum(O_,C_))/e;F[f'bas{k}_{q}']=np.log(np.minimum(O_,C_)/Ll)/e
G['chandeliers japonais']=F
hr=(T//3600%24).astype(int);F={}
for nm,(a,b) in dict(asie=(0,8),eur=(8,14),us=(14,21)).items():
    m=(hr>=a)&(hr<b);q=S(r*m)
    for d in(1,5,20):F[f'{nm}{d}']=q.rolling(24*d).sum()/sg/(24*d)**.5
    F[f'v{nm}']=np.log(R(v*m,24).sum()/R(v*m,720).sum()*30+1e-3)
G['séances Asie, Europe, États-Unis']=F
rng=np.random.default_rng(11+(s_=='ETH'))
G['témoin rapide']={i:rng.normal(size=n) for i in range(12)}
G['témoin lent']={i:S(rng.normal(size=n)).ewm(halflife=x).mean().values*x**.5 for i,x in enumerate((24,24,72,72,168,168,720,720,2160,2160,4000,4000))}
O={k:np.column_stack([np.asarray(x,float) for x in f.values()]) for k,f in G.items()}
for k in O:x=O[k];x[~np.isfinite(x)]=np.nan
import pickle;pickle.dump((T,O),open(f'../r25/b1-{s_}.pkl','wb'));print(s_,{k:x.shape[1] for k,x in O.items()})
