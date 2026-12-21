from bench import *
# modèle 4 variables réentraîné sur 9 ans (walk-forward) appliqué à toutes les heures
D,P=pickle.load(open('data/ml.pkl','rb'))
from sklearn.linear_model import LogisticRegression
cuts=[pd.Timestamp(f'{y}-{m:02d}-01').timestamp() for y in range(2020,2027) for m in (1,7)]
OLD=['refl','tr200','lvold','btc50']
for s in X: X[s]['s9']=np.full(len(X[s]['t']),np.nan); X[s]['s9q']=np.full(len(X[s]['t']),np.nan)
for q,t0 in enumerate(cuts):
    t1=cuts[q+1] if q+1<len(cuts) else 9e18; tr=D[D.t<t0-8*86400]; m=LogisticRegression(C=1.,max_iter=500).fit(tr[OLD],tr.win7); ptr=np.sort(m.predict_proba(tr[OLD])[:,1])*100
    if q%4==0 or q==13: print(pd.Timestamp(t0,unit='s').date(),len(tr),m.intercept_.round(3),m.coef_.round(3), 'p80',np.quantile(ptr,.5).round(1))
    for s in X:
        x=X[s]; k=(x['t']>=t0)&(x['t']<t1); z=np.nan_to_num(x['Z'][k,1:]); p=m.predict_proba(z)[:,1]*100; x['s9'][k]=p; x['s9q'][k]=np.searchsorted(ptr,p)/len(ptr)*100
pickle.dump({s:(X[s]['s9'],X[s]['s9q']) for s in X},open('data/s9.pkl','wb'))
V={'classique':lambda x:{}}
for q in (30,40,50,60,70): V[f'score9 rang ≥ {q}']=lambda x,q=q:dict(ok=x['s9q']>=q)
for q in (75,78,80,82,85): V[f'score9 ≥ {q} %']=lambda x,q=q:dict(ok=x['s9']>=q)
table(V,'classique')
print(); V={'app ≥80':lambda x:dict(ok=~(x['app']<80)),'classique':lambda x:{},**{f'score9 ≥ {q} %':(lambda x,q=q:dict(ok=x['s9']>=q)) for q in (78,80,82)},**{f'score9 rang ≥ {q}':(lambda x,q=q:dict(ok=x['s9q']>=q)) for q in (50,60)}}
table(V,'app ≥80',T0='2024-07-01',cuts=('2024','2025','2026','2027'))
