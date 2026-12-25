# d'où vient le signal à 1 h : familles de mesures, seules et retirées
import re;from g1 import *;from ev import *
fam={'horloge':r'^(hs|hc|ds|dc|h|wd|dom)$','autre crypto':r'^x_','16 autres':r'^alt','contrats':r'^f_','flux acheteurs':r'^(x_)?buy|altbuy'}
own=[i for i,c in enumerate(cols) if not any(re.search(p,c) for p in fam.values())]
S={'bougies seules':own,'+ horloge':own+[i for i,c in enumerate(cols) if re.search(fam['horloge'],c)],'horloge seule':[i for i,c in enumerate(cols) if re.search(fam['horloge'],c)]}
for n,p in fam.items():
    if n!='horloge':S['sans '+n]=[i for i,c in enumerate(cols) if not re.search(p,c)]
S['app possible']=[i for i,c in enumerate(cols) if not re.search(fam['contrats']+'|'+fam['flux acheteurs']+'|^alt|^ts$',c)]
S['rendements 1-8 h']=[i for i,c in enumerate(cols) if re.match(r'^(r[1-8]|wick|jump|pos[1-8])$',c)]
def job(a):
    n,y0=a;f=S[n];y=Y[:,0];ok=np.isfinite(y);cut=pd.Timestamp(f'{y0}-01-01').timestamp();tr=np.flatnonzero(ok&(t<cut-3*3600));te=np.flatnonzero(ok&(yr==y0));sd=np.nanstd(y[tr]);w=np.clip(np.abs(y[tr])/sd,.1,3)
    m=lgb.LGBMClassifier(n_estimators=200,learning_rate=.03,num_leaves=8,min_child_samples=len(tr)//100,subsample=.5,subsample_freq=1,colsample_bytree=.3,reg_lambda=50,n_jobs=1,verbose=-1).fit(X[tr][:,f],(y[tr]>0).astype(int),sample_weight=w);return n,te,m.predict_proba(X[te][:,f])[:,1],m.booster_.feature_importance('gain')
if __name__=='__main__':
    R={n:np.full(len(t),np.nan) for n in S};G={}
    with ProcessPoolExecutor(4) as e:
        for n,te,p,g in e.map(job,[(n,y) for n in S for y in range(2020,2027)]):R[n][te]=p;G[n]=G.get(n,0)+g/g.sum()/7
    y=Y[:,0]
    for n in S:
        r=f'{n:20s} {len(S[n]):3d}'
        for m0 in(yr<2024,yr>=2024):m=m0&np.isfinite(R[n])&np.isfinite(y);h=hit(R[n][m],y[m],t[m],.05);r+=f' | AUC {auc(y[m]>0,R[n][m]):.3f} ; 5 % sûrs : hausse {h[0]:.0f} % ({h[2]:+.3f}) baisse {h[1]:.0f} % ({h[3]:+.3f})'
        print(r)
    n='sans contrats';o=np.argsort(-G[n])[:22];print('plus utiles :',', '.join(f'{cols[S[n][i]]} {100*G[n][i]:.0f}' for i in o))
