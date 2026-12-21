import pickle,numpy as np,pandas as pd,numba as nb,warnings; warnings.filterwarnings('ignore')
from scipy.stats import norm
O=pickle.load(open('data/all.pkl','rb')); FEE=.001; TOTAL=5500.
@nb.njit(cache=True)
def sim(o,h,l,c,hi,ok,s1,s2,gain,size,k0,k1):
    # ok[i] : nouveau cycle permis ; s1/s2 : écart P1 / suivants (%) ; size : part de la mise (0-1) au démarrage du cycle
    part=TOTAL/3; ent=np.zeros(3);amt=np.zeros(3);idx=np.zeros(3,nb.int64);n=0;real=0.;worst=0.;full=0;inm=0;sells=0;run=0;mb=0;cs=1.;ls=-1;gg=np.zeros(3);starts=0
    for i in range(k0,k1):
        j=n-1
        while j>=0:
            if idx[j]<i and h[i]>=ent[j]*(1+gg[j]/100)/(1-FEE)**2:
                real+=amt[j]*gg[j]/100; sells+=1;ls=i
                for q in range(j,n-1): ent[q]=ent[q+1];gg[q]=gg[q+1];amt[q]=amt[q+1];idx[q]=idx[q+1]
                n-=1
            j-=1
        if n==0 and ls<i:
            lv=hi[i]*(1-s1[i]/100)
            if l[i]<=lv and ok[i]:
                cs=size[i]; ent[0]=min(o[i],lv);gg[0]=gain[i];amt[0]=part*cs;idx[0]=i;n=1;starts+=1
        while 0<n<3:
            m=ent[0]
            for q in range(1,n): m=min(m,ent[q])
            lv=m*(1-s2[i]/100)
            if l[i]>lv: break
            ent[n]=min(o[i],lv);gg[n]=gain[i];amt[n]=part*cs;idx[n]=i;n+=1
        if n==3: full+=1;run+=1;mb=max(mb,run)
        else: run=0
        if n>0: inm+=1
        lat=0.
        for q in range(n): lat+=amt[q]*(1-FEE)*c[i]/ent[q]*(1-FEE)-amt[q]
        worst=min(worst,lat)
    lat=0.
    for q in range(n): lat+=amt[q]*(1-FEE)*c[k1-1]/ent[q]*(1-FEE)-amt[q]
    return real+lat,worst,full/(k1-k0),sells,mb/24,starts
UP=(1.02/.999**2-1)*100; L=norm.cdf
def zf(F):
    r=(2*(1-L(UP/(.85*F.vol24*np.sqrt(168))))).clip(.001,.999); return np.log(r/(1-r))
WF=[(1719792000,[.8047,.4357,-.4767,.1154,.0812]),(1735560000,[.6457,.5726,-.4792,.014,.1017]),(1751328000,[.7897,.3586,-.3851,.0525,.0694]),(1767096000,[.6082,.3732,-.4494,.1558,.1106]),(1782864000,[.4128,.3093,-.2494,.2788,.0692]),(1798632000,[.3029,.2904,-.2093,.3546,.064])]
X={}
for s in O:
    d,F=O[s]['d'],O[s]['F'].shift(1); t=d.time.values; Z=np.c_[np.ones(len(F)),zf(F),F.tr200/100,np.log(F.vold.clip(lower=.1)),F.btc50/100]
    p=np.full(len(F),np.nan)
    for f,w in WF: m=t>=f; p[m]=100/(1+np.exp(-(Z[m]@np.array(w))))
    X[s]=dict(d=d,F=F,Z=Z,t=t,app=p,**{k:d[k].values.astype(float) for k in('open','high','low','close')},hi=F.index.to_series().mul(0).values+O[s]['F'].hi24p.values)
W=24*182
def run(s,ok=None,hi=None,s1=2.,s2=2.,g=2.,size=1.,T0='2020-01-01',step=72,W=W):
    x=X[s];n=len(x['t']); f=lambda v:np.broadcast_to(np.asarray(v,float),(n,)).copy()
    ok=np.ones(n,bool) if ok is None else np.asarray(ok,bool); a=(x['open'],x['high'],x['low'],x['close'],x['hi'] if hi is None else hi,ok,f(s1),f(s2),f(g),f(size))
    k=np.searchsorted(x['t'],pd.Timestamp(T0).timestamp()); ks=np.arange(k,n-W+1,step); r=np.array([sim(*a,q,q+W) for q in ks]); return x['t'][ks],r,sim(*a,k,n)
def table(V,base,T0='2020-01-01',cuts=('2020','2022','2023','2025','2027')):
    res={}
    for nm,f in V.items(): res[nm]={s:run(s,T0=T0,**f(X[s])) for s in X}
    T=np.concatenate([res[base][s][0] for s in X]); C=[pd.Timestamp(c+'-01-01').timestamp() for c in cuts if c>=T0[:4]]
    if len(C)<2: C=[0,9e18]
    b=np.concatenate([res[base][s][1][:,0] for s in X])
    print('périodes',len(b),'| Δ par année de départ :',' '.join(cuts)); print(f"{'variante':52s} moy  méd  <0  pire5% latP  plein bloc ventes | bat% Δmoy | "+'Δ périodes'.ljust(26)+' | ΔBTC ΔETH | continu')
    for nm in V:
        A=np.vstack([res[nm][s][1] for s in X]); r=A[:,0]; dl=r-b; q=[dl[(T>=C[i])&(T<C[i+1])].mean() if ((T>=C[i])&(T<C[i+1])).any() else 0 for i in range(len(C)-1)]
        print(f"{nm[:52]:52s}{r.mean():+5.0f}{np.median(r):+5.0f} {100*(r<0).mean():3.0f}% {np.quantile(r,.05):+6.0f}{A[:,1].mean():+6.0f} {100*A[:,2].mean():3.0f}% {A[:,4].mean():4.0f}j {A[:,3].mean():4.0f} | {100*(dl>.5).mean():3.0f}% {dl.mean():+5.0f} | "+' '.join(f'{x:+5.0f}' for x in q).ljust(26)+f" | {(res[nm]['BTC'][1][:,0]-res[base]['BTC'][1][:,0]).mean():+5.0f}{(res[nm]['ETH'][1][:,0]-res[base]['ETH'][1][:,0]).mean():+5.0f} | {sum(res[nm][s][2][0] for s in X):+7.0f}")
    return res
