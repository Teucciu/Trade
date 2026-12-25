# base : un départ par heure (minute variable), bougies 5 min 2020-2026 ; mesures du passé, prix des 6 heures suivantes
import numpy as np,pandas as pd
B='../';R=[12,36,72,288,864,2016,8640];M_=[1,3,6,12,36,72,144,288,864,2016]
def grid():
    o={}
    for s in('BTC','ETH'):
        v=np.fromfile(f'{B}r14/data/{s}USDT5m.bin').reshape(-1,8);v=v[np.unique(v[:,0],return_index=True)[1]];t=v[:,0].astype(np.int64);T=np.arange(t[0],t[-1]+1,300);d=pd.DataFrame(v[:,1:6],index=t,columns=list('ohlcv')).reindex(T);d.c=d.c.ffill()
        for k in 'ohl':d[k]=d[k].fillna(d.c)
        d.v=d.v.fillna(0);o[s]=d
    return o
def build():
    G=grid();A=[]
    c={s:np.log(G[s].c.values) for s in G};n=len(c['BTC']);T=G['BTC'].index.values
    for e,s in enumerate(('BTC','ETH')):
        g=G[s];x=c[s];r=np.r_[0,np.diff(x)];oth=c['ETH' if e==0 else 'BTC'];lr2=np.log(g.h.values/g.l.values)**2/(4*np.log(2));cs=np.r_[0,np.cumsum(lr2)];cr=np.r_[0,np.cumsum(r*r)];cv=np.r_[0,np.cumsum(g.v.values)]
        i=np.arange(8640*2,n-80,3);i=i+(np.arange(len(i))%3);D={'t':T[i]+300,'eth':np.full(len(i),e),'p':g.c.values[i]}   # i : dernière bougie terminée
        pk={w:(cs[i+1]-cs[i+1-w])/w for w in R};rv={w:(cr[i+1]-cr[i+1-w])/w for w in R}
        for w in R:D[f'pk{w}']=.5*np.log(pk[w]*12+1e-9);D[f'rv{w}']=.5*np.log(rv[w]*12+1e-9)
        # saison : agitation des 6 h à venir et des 24 h passées, par heure de la semaine (364 jours précédents, mis à jour chaque semaine)
        hr=pd.Series(lr2).groupby(np.arange(n)//12).mean().values;H0=T[0]//3600;rel=hr/pd.Series(hr).rolling(168,min_periods=24).mean().values;how=(np.arange(len(hr))+H0+72)%168;S=np.full((len(hr),168),np.nan);W=np.arange(0,len(hr),168);ph=np.ones(168)
        prof=np.ones((len(W),168))
        for k,w in enumerate(W):
            a=max(0,w-52*168);m=np.clip(np.nan_to_num(rel[a:w],nan=1),0,8)
            if len(m)>168*8:q=np.bincount(how[a:w],m,168)/np.bincount(how[a:w],minlength=168);q=(q+np.roll(q,1)+np.roll(q,-1))/3;prof[k]=q/q.mean()
        hi=(i+1)//12;pw=prof[np.minimum(hi//168,len(W)-1)];hh=(hi+H0+72)%168
        for j in range(6):D[f'se{j+1}']=.5*np.log(pw[np.arange(len(i)),(hh+j)%168])
        for w in(1,3,6,24):D[f'sp{w}']=.5*np.log(np.mean([pw[np.arange(len(i)),(hh-1-q)%168] for q in range(w)],0))
        sg=np.sqrt(pk[288]*12)
        for w in M_:D[f'm{w}']=np.clip((x[i]-x[i-w])/(sg*np.sqrt(w/12)),-6,6);D[f'o{w}']=np.clip((oth[i]-oth[i-w])/(sg*np.sqrt(w/12)),-6,6)
        for w in(12,72,288,2016):
            h=pd.Series(g.h.values).rolling(w).max().values[i];l=pd.Series(g.l.values).rolling(w).min().values[i];D[f'q{w}']=(g.c.values[i]-l)/np.maximum(h-l,1e-9)-.5
        for w in(1,3,12):D[f'v{w}']=np.log(((cv[i+1]-cv[i+1-w])/w+1e-9)/((cv[i+1]-cv[i-287])/288+1e-9)+.02)
        h=(D['t']//3600)%24;D['hs'],D['hc']=np.sin(h*np.pi/12),np.cos(h*np.pi/12);D['we']=(((D['t']//86400)+4)%7%6==0)*1.
        for j in(1,3,6):D[f'z{j}']=(x[i+12*j+1]-x[i+1])*100
        for j in range(1,7):D[f'y{j}']=(x[i+12*j]-x[i])*100
        for j in range(1,7):D[f'hi{j}']=np.log(np.max([g.h.values[i+1+k] for k in range(12*(j-1),12*j)],0)/g.c.values[i])*100;D[f'lo{j}']=np.log(np.min([g.l.values[i+1+k] for k in range(12*(j-1),12*j)],0)/g.c.values[i])*100
        D['sh']=0;A.append(pd.DataFrame(D))
        X=np.stack([(x[i]-x[i-12*k])/(sg*5) for k in range(1,25)],1).astype(np.float32);0
    return pd.concat(A,ignore_index=True)
if __name__=='__main__':
    d=build().drop(columns='sh');d.to_pickle('d2.pkl');print(d.shape,d.isna().sum().sum(),pd.to_datetime(d.t.iloc[[0,-1]],unit='s').tolist());print(d.groupby(pd.to_datetime(d.t,unit='s').dt.year)[['y1','y3','y6']].std().round(2))
