# Stabilité : 3 jeux de variables x 3 graines (arbres) ; argent gagné aux seuils .74-.80
import t2; from t6 import *; import t4
from t4 import lev,X
ADD=['btc50','btc72','rel72','tight20','rng60','pos60','volr7','eth']
def f2(a):
    nm,fs,kind,seed,q=a;E=cuts();A=TR[6];tr=A[A.t<E[q]-80*3600];w=1/tr.groupby('d').y.transform('size');w/=w.mean();med=tr[fs].median()
    if kind=='gbm': m=lgb.LGBMClassifier(n_estimators=250,learning_rate=.03,num_leaves=8,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1,random_state=seed);g=lambda x:x[fs];m.fit(g(tr),tr.y,sample_weight=w)
    else: m=make_pipeline(StandardScaler(),LogisticRegression(C=.003,max_iter=300));g=lambda x:prep(x[fs].fillna(med));m.fit(g(tr),tr.y,logisticregression__sample_weight=w)
    return nm,kind,seed,{s:(z:=np.where((O[s]['d'].time.values>=E[q])&(O[s]['d'].time.values<E[q+1]))[0],np.column_stack([m.predict_proba(g(depth(FULL[s].iloc[z],d)))[:,1] for d in GR])) for s in FULL}
def sh(a):
    import io,contextlib;nm,th=a;b=io.StringIO()
    L={s:lev((GR,MM[nm]),s,th) for s in X}
    with contextlib.redirect_stdout(b): t4.show(f'{nm} {th}',{s:L[s][0] for s in X},{s:L[s][1] for s in X})
    return b.getvalue().strip()
if __name__=='__main__':
    init();TR[6]=rows(6);t2.TR=TR;allf=[c for c in TR[6].columns if c not in('y','r','t','sy')]
    SETS={'r46':KEEP+EX,'r54':KEEP+EX+[c for c in ADD if c in allf],'all':allf};print({k:len(v) for k,v in SETS.items()},flush=True)
    J=[(n,f,'gbm',s,q) for n,f in SETS.items() for s in(1,2,3) for q in range(14)]+[(n,f,'lin',0,q) for n,f in SETS.items() for q in range(14)];S={}
    with ProcessPoolExecutor(4) as ex:
        for n,k,s_,o in ex.map(f2,J):
            for s,(z,p) in o.items(): S.setdefault((n,k,s_),{}).setdefault(s,np.full((len(O[s]['d']),len(GR)),np.nan))[z]=p
    pickle.dump(S,open('data/t10.pkl','wb'));_,S0=t4.load('data/t2_6.pkl');L8=S0['lin8',6];MM={}
    for n in SETS:
        for s_ in(1,2,3): MM[f'{n} g{s_}']={s:(L8[s]+S[n,'lin',0][s]+S[n,'gbm',s_][s])/3 for s in X}
        MM[f'{n} g123']={s:(L8[s]+S[n,'lin',0][s]+sum(S[n,'gbm',k][s] for k in(1,2,3))/3)/3 for s in X}
    for k,m in MM.items(): i=np.where(X['BTC']['t']==pd.Timestamp('2026-12-16 18:00').timestamp())[0][0];print(k,'16/12 18h BTC',round(100*m['BTC'][i,0]),'%')
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(sh,[(k,th) for k in MM for th in(.74,.76,.78,.8)]): print(r,flush=True)
