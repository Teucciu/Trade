# Chronos-2 : ses prévisions dirigent-elles ? puis ses 28 mesures en correction de l'app (banc commun ev.py) ; témoin : les mêmes, décalées de 60 jours
import sys,os,pickle,json,numpy as np,pandas as pd
sys.path.insert(0,'../r25')
z=np.load('../r33/ch-0.npz');T,o=z['t'],z['o'];k=[json.load(open(f'../r13/data/data9/{s}USDT1h.json')) for s in('BTC','ETH')]
HZ=[6,24,48,72];from scipy.stats import spearmanr
for q,s in enumerate(('BTC','ETH')):
    c=pd.Series({x['time']:np.log(x['close'])*100 for x in k[q]});hi=pd.Series({x['time']:np.log(x['high'])*100 for x in k[q]});lo=pd.Series({x['time']:np.log(x['low'])*100 for x in k[q]})
    for j,h in enumerate(HZ):
        c0=c.reindex(T-3600).values;c1=c.reindex(T-3600+h*3600).values;r=c1-c0;ok=np.isfinite(r)&(o[:,q,j,6]!=0);x=o[:,q,j];y=pd.to_datetime(T,unit='s').year.values
        cov=np.mean((r>x[:,1])[ok])-np.mean((r>x[:,5])[ok]);ic=[spearmanr(x[ok&m,3],r[ok&m])[0] for m in((y<2021),(y>=2021)&(y<2024),y>=2024)];sp=spearmanr((x[:,5]-x[:,1])[ok],abs(r)[ok])[0]
        print(s,f'{h} h : dans la fourchette 10-90 % : {100*cov:.0f} % ; sens prévu contre réel (0 = hasard) 2019-20 {ic[0]:+.3f}, 2021-23 {ic[1]:+.3f}, 2024-26 {ic[2]:+.3f} ; ampleur prévue contre réelle {sp:+.2f}')
def pk(sh,tag):
    for q,s in enumerate(('BTC','ETH')):
        n=len(T);x=o[:,q].reshape(n,-1);x=np.roll(x,sh,0);g=np.arange(T[0],T[-1]+4*3600,3600);i=np.searchsorted(T,g,'right')-1;f=x[i].copy();f[(g-T[i]>=4*3600)|(np.abs(f).sum(1)==0)]=np.nan
        pickle.dump((g-3600,{tag:f,tag+' fourchettes':f[:,[2+7*3,3+7*3,4+7*3,1+7,3+7,5+7]]}),open(f'../r25/{tag.replace(" ","_")}-{s}.pkl','wb'))
pk(0,'chronos');pk(360,'chronos décalé')
