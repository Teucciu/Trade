# solidité : deux périodes, et le même calcul décalé de quelques jours ou de quelques heures (faux rendez-vous)
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;import pandas as pd
def last_fri(y,m):
    d=pd.Timestamp(y,m,1)+pd.offsets.MonthEnd(0);return d-pd.Timedelta(days=(d.dayofweek-4)%7)
X={}
for s in('BTC','ETH'):
    H=h1(s);T=np.asarray(H['t'] if not hasattr(H,'t') else H.t);o=np.asarray(H['o'] if not hasattr(H,'o') else H.o);P=pd.Series(o,index=T);X[s]=P[~P.index.duplicated()]
L=[last_fri(y,m)+pd.Timedelta(hours=8) for y in range(2018,2027) for m in range(1,13)];L=[f for f in L if f<pd.Timestamp('2026-12-01')]
def r(s,f,a,b):g=lambda h:X[s].get(int((f+pd.Timedelta(hours=h)).timestamp()),np.nan);return 100*(g(b)/g(a)-1)
for s in X:
    print(s)
    for n,(a,b) in {'8 h avant':(-8,0),'24 h après':(0,24),'3 j après':(0,72)}.items():
        v=np.array([r(s,f,a,b) for f in L]);y=np.array([f.year for f in L]);ok=np.isfinite(v)
        pl=[]
        for d in range(-12,13):
            if abs(d)<2 or d%7==0:continue
            w=np.array([r(s,f+pd.Timedelta(days=d),a,b) for f in L]);w=w[np.isfinite(w)];pl.append(100*(w>0).mean())
        print(f'  {n:11s} monte {100*(v[ok]>0).mean():3.0f} % (moy. {v[ok].mean():+.2f} %) | 2018-21 {100*(v[ok&(y<2022)]>0).mean():3.0f} %, 2022-26 {100*(v[ok&(y>=2022)]>0).mean():3.0f} % | 24 derniers mois {100*(v[ok&(y>=2025)]>0).mean():3.0f} % | même heure, {len(pl)} autres jours : de {min(pl):.0f} à {max(pl):.0f} %, moyenne {np.mean(pl):.0f} %')
    print('  heure par heure, part de hausses autour de 8 h UTC :',' '.join(f'{h:+d}h {100*np.nanmean(np.array([r(s,f,h,h+4) for f in L])>0):.0f}' for h in range(-16,28,4)))
