from bench import *
import sys
Rr=pickle.load(open('data/r.pkl','rb')); S9=pickle.load(open('data/s9.pkl','rb'))
for s in X:
    x=X[s]; x['s9'],x['s9q']=S9[s]; F=x['F']; D=O[s]['D']; day=O[s]['d'].time//86400
    # version app : plus haut/bas des 20 derniers jours clôturés + aujourd'hui (heure par heure), médiane des 365 valeurs jour
    r=D.high.rolling(20).max()/D.low.rolling(20).min()-1; med=r.rolling(365,min_periods=120).median().shift(1).reindex(day.values).values
    h,l=pd.Series(x['high']),pd.Series(x['low']); H=np.maximum(D.high.rolling(20).max().shift(1).reindex(day.values).values,h.groupby(day.values).cummax().shift(1).values); L_=np.minimum(D.low.rolling(20).min().shift(1).reindex(day.values).values,l.groupby(day.values).cummin().shift(1).values)
    x['ra']=(H/L_-1)/med; x['rh']=((h.rolling(480).max()/l.rolling(480).min()-1)/((h.rolling(480).max()/l.rolling(480).min()-1).rolling(8760,min_periods=1000).median())).shift(1).values
    x['rmean']=np.nanmean([x['ra'],Rr[s]['r14'],Rr[s]['r20']],axis=0)
    x['pts']=(x['ra']>=1.15)*1+(F.rsid>50).values*1+F.stM.isin([1,2]).values*1+(F.clv7>0.02).values*1
    pickle.dump({k:x[k] for k in('ra','rh','rmean','pts')},open(f'data/x{s}.pkl','wb'))
A80=lambda x:~(x['app']<80); R=lambda x,t=1.15,k='ra':~(x[k]<t)
rsi=lambda x,t=50:(x['F'].rsid>t).values; st=lambda x:x['F'].stM.isin([1,2]).values
C={
'range (app) ≥1':lambda x:R(x,1.),'range (app) ≥1,15':lambda x:R(x),'range (app) ≥1,3':lambda x:R(x,1.3),'range moyen(3) ≥1,1':lambda x:R(x,1.1,'rmean'),'range moyen(3) ≥1,2':lambda x:R(x,1.2,'rmean'),
'range + RSI1D>50':lambda x:R(x)&rsi(x),'range + RSI1D>45':lambda x:R(x)&rsi(x,45),'range + Stage 1-2 (50j)':lambda x:R(x)&st(x),
'points ≥1':lambda x:x['pts']>=1,'points ≥2':lambda x:x['pts']>=2,'points ≥3':lambda x:x['pts']>=3,
}
V={'classique':lambda x:{}}
for k,f in C.items(): V[k]=lambda x,f=f:dict(ok=f(x))
V['score9 ≥80']=lambda x:dict(ok=x['s9']>=80)
for k,f in C.items(): V['score9≥80 + '+k]=lambda x,f=f:dict(ok=f(x)&(x['s9']>=80))
V['score9≥80 OU range≥1,15']=lambda x:dict(ok=R(x)|(x['s9']>=80))
V['classique, ½ mise si range serré']=lambda x:dict(size=np.where(R(x),1.,.5))
V['score9≥80 ; ½ mise si range serré']=lambda x:dict(ok=x['s9']>=80,size=np.where(R(x),1.,.5))
table(V,'classique'); print()
V={'app ≥80':lambda x:dict(ok=A80(x))}
for k,f in C.items(): V['80 + '+k]=lambda x,f=f:dict(ok=f(x)&A80(x))
V['80 OU range≥1,15']=lambda x:dict(ok=R(x)|A80(x))
V['80 ; ½ mise si range serré']=lambda x:dict(ok=A80(x),size=np.where(R(x),1.,.5))
table(V,'app ≥80',T0='2024-07-01',cuts=('2024','2025','2026','2027'))
for s in X: x=X[s]; print(s,'maintenant : ra',round(x['ra'][-1],2),'rh',round(x['rh'][-1],2),'app',round(x['app'][-1],1),'RSI1D',round(x['F'].rsid.iloc[-1],1),'stages L/M/S',x['F'].stL.iloc[-1],x['F'].stM.iloc[-1],x['F'].stS.iloc[-1],'clv7',round(x['F'].clv7.iloc[-1],3))
