from bench import *
S9=pickle.load(open('data/s9.pkl','rb'))
for s in X: X[s]['s9'],X[s]['s9q']=S9[s]
F=lambda x:x['F']
c={
'pas range serré (<0,7)':lambda x:~(F(x).tight20<.7),
'pas range serré (<0,85)':lambda x:~(F(x).tight20<.85),
'pas range serré (<1,0)':lambda x:~(F(x).tight20<1.0),
'CLV7 > 0':lambda x:F(x).clv7>0,
'CLV7 > −0,05':lambda x:F(x).clv7>-.05,
'CLV7 > 0,05':lambda x:F(x).clv7>.05,
'pas Stage 4 (30 sem.)':lambda x:F(x).stL!=4,
'pas Stage 4 (50 j)':lambda x:F(x).stM!=4,
'pas Stage 3 (50 j)':lambda x:F(x).stM!=3,
'Stage 2 (50 j)':lambda x:F(x).stM==2,
'Stage 2 (30 sem.)':lambda x:F(x).stL==2,
'Stage 1-2 (50 j)':lambda x:F(x).stM.isin([1,2]),
'Stage 1-2 (30 sem.)':lambda x:F(x).stL.isin([1,2]),
'Stage 2 (50j ou 30 sem.)':lambda x:(F(x).stM==2)|(F(x).stL==2),
'momentum 30 j > 0':lambda x:F(x).roc720>0,
'RSI 1D > 45':lambda x:F(x).rsid>45,
'RSI 1D > 50':lambda x:F(x).rsid>50,
'balayage/spring 7 j < 48 h':lambda x:F(x).since7<48,
'AMD bas repris < 6 h':lambda x:F(x).amdL.rolling(6).max()>0,
'MACD4h monte':lambda x:F(x).macd4d>0,
}
V={'classique':lambda x:{}}
for k,f in c.items(): V[k]=lambda x,f=f:dict(ok=f(x).values)
table(V,'classique')
print('\n+ score app ≥ 80, depuis juil. 2024'); A=lambda x:~(x['app']<80)
V={'app ≥80':lambda x:dict(ok=A(x))}
for k,f in c.items(): V['80 + '+k]=lambda x,f=f:dict(ok=A(x)&f(x).values)
table(V,'app ≥80',T0='2024-07-01',cuts=('2024','2025','2026','2027'))
