from bench import *
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score as auc
def dtight(s,w=20,b=365):
    D=O[s]['D']; r=D.high.rolling(w).max()/D.low.rolling(w).min()-1; q=r/r.rolling(b,min_periods=120).median()
    day=O[s]['d'].time//86400; return q.shift(1).reindex(day.values).values
rows=[]
for s in X:
    x=X[s]; x['r20']=dtight(s); x['r14']=dtight(s,14,180); F=x['F']
    x['Q']=np.c_[x['Z'][:,1:],np.log(np.clip(x['r20'],.1,10)),F.clv7.values,(F.rsid.values-50)/10,F.roc720.values/20,(F.stM==2)*1.,(F.stM==3)*1.,(F.stM==1)*1.,F.br50.values]
    B=O[s]['B']; k=np.flatnonzero(B.win7.notna().values&(np.arange(len(B))%3==0)&(np.arange(len(B))>5600)); d=pd.DataFrame(np.nan_to_num(x['Q'][k])); d['w']=B.win7.values[k];d['b']=B.blk.values[k];d['p']=B.pnl30.values[k];d['t']=x['t'][k];d['s']=s; rows.append(d)
D=pd.concat(rows).sort_values('t')
cuts=[pd.Timestamp(f'{y}-{m:02d}-01').timestamp() for y in range(2020,2027) for m in (1,7)]
MS={'old':[0,1,2,3],'old+range':[0,1,2,3,4],'refl+range':[0,4],'old+range+clv':[0,1,2,3,4,5],'range+clv+rsi+refl':[0,4,5,6],'old+range+stage':[0,1,2,3,4,8,9,10],'tout':list(range(12))}
for nm,f in MS.items():
  for tg in 'wb':
    p=np.full(len(D),np.nan)
    for s in X: X[s][nm+tg]=np.full(len(X[s]['t']),np.nan)
    for q,t0 in enumerate(cuts):
        t1=cuts[q+1] if q+1<len(cuts) else 9e18; tr=D[D.t<t0-31*86400]; mu,sd=tr[f].mean(),tr[f].std()
        m=LogisticRegression(C=.02,max_iter=500).fit((tr[f]-mu)/sd,tr[tg]); sg=1 if tg=='w' else -1; pt=np.sort(sg*m.decision_function((tr[f]-mu)/sd))
        k=((D.t>=t0)&(D.t<t1)).values; p[k]=m.decision_function((D.loc[k,f]-mu)/sd)
        for s in X:
            x=X[s]; k=(x['t']>=t0)&(x['t']<t1); x[nm+tg][k]=np.searchsorted(pt,sg*m.decision_function((np.nan_to_num(x['Q'][k][:,f])-mu.values)/sd.values))/len(pt)*100
    k=~np.isnan(p); print(f"{nm:22s}{tg} AUC w {auc(D.w[k],p[k])*(1) if tg=='w' else 1-auc(D.w[k],p[k]):.3f} blk {1-auc(D.b[k],p[k]) if tg=='w' else auc(D.b[k],p[k]):.3f} | coef",m.coef_.round(2)[0])
V={'classique':lambda x:{},'R20/365 j ≥1,15 (bougies jour)':lambda x:dict(ok=~(x['r20']<1.15)),'R20/365 j ≥1,0':lambda x:dict(ok=~(x['r20']<1.)),'R20/365 j ≥1,3':lambda x:dict(ok=~(x['r20']<1.3)),'R14/180 j ≥1,15':lambda x:dict(ok=~(x['r14']<1.15))}
for nm in MS:
    for tg in 'wb':
        for q in (40,50,60): V[f'{nm} [{tg}] rang ≥ {q}']=lambda x,nm=nm,tg=tg,q=q:dict(ok=x[nm+tg]>=q)
table(V,'classique')
A80=lambda x:~(x['app']<80)
V={'app ≥80':lambda x:dict(ok=A80(x)),**{k:v for k,v in V.items() if k in('classique',) or k.startswith('R') or 'rang ≥ 50' in k or 'rang ≥ 60' in k}}
for th in (1.,1.1,1.15,1.2,1.3): V[f'app ≥80 + R20/365 ≥ {th}']=lambda x,th=th:dict(ok=A80(x)&~(x['r20']<th))
print();table(V,'app ≥80',T0='2024-07-01',cuts=('2024','2025','2026','2027'))
pickle.dump({s:{k:X[s][k] for k in ('r20','r14')} for s in X},open('data/r.pkl','wb'))
