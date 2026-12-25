# mesures calculables dans l'app : 24 h de bougies 5 min + 30 jours de bougies 1 h terminées ; cibles : clôture et agitation de 1 à 6 h
import numpy as np,pandas as pd
from d1 import grid
S_=[3,6,12,36,72,144,288];L_=[72,168,720];M_=[1,3,6,12,36,72,144,288]
def build(step=3):
    G=grid();A=[];c={s:np.log(G[s].c.values) for s in G};n=len(c['BTC']);T=G['BTC'].index.values;PR={}
    for e,s in enumerate(('BTC','ETH')):
        g=G[s];x=c[s];oth=c['ETH' if e==0 else 'BTC'];r=np.r_[0,np.diff(x)];lr=np.log(g.h.values/g.l.values)**2/(4*np.log(2));cs=np.r_[0,np.cumsum(lr)];cr=np.r_[0,np.cumsum(r*r)];cv=np.r_[0,np.cumsum(g.v.values)]
        N=n//12;hh=g.h.values[:N*12].reshape(-1,12).max(1);hl=g.l.values[:N*12].reshape(-1,12).min(1);hc=x[11:N*12:12];hp=np.log(hh/hl)**2/(4*np.log(2));ch=np.r_[0,np.cumsum(hp)]
        i=np.arange(8640*2,n-73,step);i=i+np.arange(len(i))%step if step==3 else i+(np.arange(len(i))*7%12);H=(i+1)//12   # H : nombre d'heures terminées
        D={'t':T[i]+300,'eth':np.full(len(i),e,float),'p':np.exp(x[i])}
        for w in S_:D[f'pk{w}']=.5*np.log((cs[i+1]-cs[i+1-w])/w*12+1e-9);D[f'rv{w}']=.5*np.log((cr[i+1]-cr[i+1-w])/w*12+1e-9)
        for w in L_:D[f'ph{w}']=.5*np.log((ch[H]-ch[H-w])/w+1e-9)
        # profil de la semaine : part de l'agitation par heure, 52 semaines précédentes, refait chaque semaine
        hr=pd.Series(lr[:N*12]).groupby(np.arange(N*12)//12).mean().values;H0=T[0]//3600;rel=hr/pd.Series(hr).rolling(168,min_periods=24).mean().values;how=(np.arange(N)+H0+72)%168;W=np.arange(0,N+168,168);prof=np.ones((len(W),168))
        for k,w in enumerate(W):
            a=max(0,w-52*168);m=np.clip(np.nan_to_num(rel[a:w],nan=1),0,8)
            if len(m)>168*8:q=np.bincount(how[a:a+len(m)],m,168)/np.maximum(1,np.bincount(how[a:a+len(m)],minlength=168));q=(q+np.roll(q,1)+np.roll(q,-1))/3;prof[k]=q/q.mean()
        PR[s]=prof;pw=prof[H//168];now=(H+H0+72)%168;f=((i+1)%12)/12.;a=np.arange(len(i))   # heure en cours, part écoulée
        cu=np.zeros((len(i),7))
        for j in range(1,7):cu[:,j]=cu[:,j-1]+(1-f)*pw[a,(now+j-1)%168]+f*pw[a,(now+j)%168]
        for j in range(1,7):D[f'se{j}']=.5*np.log(cu[:,j]/j)
        for w in(1,3,6,24):D[f'sp{w}']=.5*np.log(np.mean([pw[a,(now-1-q)%168] for q in range(w)],0)*(1-f/w)+f/w*pw[a,now])
        sg=np.sqrt((cs[i+1]-cs[i+1-288])/288*12)
        for w in M_:D[f'm{w}']=np.clip((x[i]-x[i-w])/(sg*np.sqrt(w/12)),-6,6);D[f'o{w}']=np.clip((oth[i]-oth[i-w])/(sg*np.sqrt(w/12)),-6,6)
        for w in L_:D[f'm{w*12}']=np.clip((x[i]-hc[H-1-w])/(sg*np.sqrt(w)),-6,6)
        for w in(12,72,288):
            h=pd.Series(g.h.values).rolling(w).max().values[i];l=pd.Series(g.l.values).rolling(w).min().values[i];D[f'q{w}']=(g.c.values[i]-l)/np.maximum(h-l,1e-9)-.5
        for w in(168,720):
            h=np.maximum(pd.Series(hh).rolling(w).max().values[H-1],g.h.values[i]);l=np.minimum(pd.Series(hl).rolling(w).min().values[H-1],g.l.values[i]);D[f'q{w*12}']=np.clip((g.c.values[i]-l)/np.maximum(h-l,1e-9)-.5,-.7,.7)
        for w in(1,3,12):D[f'v{w}']=np.log(((cv[i+1]-cv[i+1-w])/w+1e-9)/((cv[i+1]-cv[i-287])/288+1e-9)+.02)
        h=(D['t']//3600)%24;D['hs'],D['hc']=np.sin(h*np.pi/12),np.cos(h*np.pi/12);D['we']=(((D['t']//86400)+4)%7%6==0)*1.
        for j in range(1,7):D[f'y{j}']=(x[i+12*j]-x[i])*100;D[f'r{j}']=.5*np.log((cs[i+1+12*j]-cs[i+1])/j+1e-9)
        A.append(pd.DataFrame(D))
    return pd.concat(A,ignore_index=True),PR
if __name__=='__main__':
    d,PR=build();d.to_pickle('d3.pkl');pd.to_pickle(PR,'prof.pkl');print(d.shape,d.isna().sum().sum())
    b,_=build(12);b.to_pickle('d3h.pkl');print(b.shape,b.isna().sum().sum(),pd.to_datetime(b.t.iloc[[0,-1]],unit='s').tolist())
