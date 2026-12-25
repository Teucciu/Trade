# le sceptique : appris sur les ordres touchés du passé (183 mesures + profondeur), prédit « pas de +2 % en 3 jours » et « bloqué plus de 14 jours » ; veto sur les pires
import sys;exec(open('a1.py').read().split("yr=pd.to_datetime")[0])
TT=[72,75,77,78,79,80,81,82,83,84,85,86,88];cols=sum(FAM.values(),[])+['eth'];XX=D[cols].values.astype(np.float32);T=D.t.values;rows=[]
for e,s in enumerate(SY):
    z=np.fromfile(f'../r29/zz-{s}.bin').reshape(-1,14);z=pd.DataFrame(z[:,1:],index=z[:,0].astype(int));d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time');d=d.reindex(np.arange(d.index[0],d.index[-1]+1,3600)).ffill();i=np.flatnonzero((D.eth==e)&(T>=1593561600));tt=T[i];zz=z.reindex(tt).values;j=np.searchsorted(d.index.values,tt);lo,hi,cl=d.low.values,d.high.values,d.close.values;n=len(lo);m3=pd.Series(hi)[::-1].rolling(72,1).max()[::-1].values;m14=pd.Series(hi)[::-1].rolling(336,1).max()[::-1].values
    for c in(1,3,5,7,9,11):
        P=zz[:,c];h=np.zeros(len(tt),int)
        for k in range(6,0,-1):h=np.where(lo[np.minimum(j+k,n-1)]<=P,k,h)
        g=(h>0)&(j+345<n);jj=j[g]+h[g];rows.append(pd.DataFrame(dict(i=i[g],t=tt[g],th=TT[c],dep=1-P[g]/cl[j[g]],e=e,f3=m3[jj+1]<P[g]*1.022,f14=m14[jj+1]<P[g]*1.022)))
Z=pd.concat(rows,ignore_index=True).sort_values('t',ignore_index=True);yr=pd.to_datetime(Z.t,unit='s').dt.year.values;X=np.column_stack([XX[Z.i.values],Z.th,Z.dep]).astype(np.float32);print(len(Z),Z.groupby('th')[['f3','f14']].mean().round(3).to_string())
def fit(a):
    g,y0,sh=a;cut=pd.Timestamp(f'{y0}-01-01').timestamp();y=Z[g].values.astype(int);tr=np.flatnonzero(Z.t.values<cut-345*3600);te=np.flatnonzero(yr==y0)
    yt=y[tr]
    if sh:yt=np.roll(yt,len(tr)//3)
    P=0
    for sd in range(2):P=P+lgb.LGBMClassifier(n_estimators=150,learning_rate=.025,num_leaves=6,min_child_samples=max(100,len(tr)//60),subsample=.5,subsample_freq=1,colsample_bytree=.25,reg_lambda=50,n_jobs=1,verbose=-1,random_state=sd).fit(X[tr],yt).predict_proba(X[te])[:,1]/2
    # avis pour toutes les heures de l'année (ordre à 84 %)
    q=np.flatnonzero(pd.to_datetime(T,unit='s').year==y0);return a,te,P
with ProcessPoolExecutor(4) as e:R=list(e.map(fit,[(g,y,s) for y in range(2022,2027) for g in('f3','f14') for s in(0,1)]))
for g in('f3','f14'):
    for s in(0,1):Z[f'p_{g}{s}']=np.nan
for (g,y,s),te,p in R:Z.loc[te,f'p_{g}{s}']=p
W=Z[yr>=2022];yw=pd.to_datetime(W.t,unit='s').dt.year.values
for g in('f3','f14'):
    for s in(0,1):
        print(g,'faux' if s else 'vrai','AUC',' '.join(f"{th}: "+' '.join(f"{auc(W[g][k],W[f'p_{g}{s}'][k]):.2f}" for k in[(W.th==th)&(yw==q) for q in range(2022,2027)] if W[g][k].nunique()>1) for th in(75,80,84)))
        k=(W.th>=82)
        for lb,m in(('22-23',yw<2024),('24-26',yw>=2024)):
            u=W[k&m];r=u.groupby('th')[f'p_{g}{s}'].rank(pct=True);print('   ',lb,'échec selon l\'avis du sceptique (du plus confiant au plus inquiet), zones 82+ :',' '.join(f"{100*u[g][(r>a)&(r<=a+.2)].mean():.0f} %" for a in(0,.2,.4,.6,.8)),'n',len(u))
Z.to_pickle('sk.pkl')
