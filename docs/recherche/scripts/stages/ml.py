import pickle,numpy as np,pandas as pd,warnings,sys; warnings.filterwarnings('ignore')
from scipy.stats import norm
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score as auc
import lightgbm as lgb
from concurrent.futures import ThreadPoolExecutor
O=pickle.load(open('data/all.pkl','rb')); UP=(1.02/.999**2-1)*100
def feats(s):
    F=O[s]['F']; X=pd.DataFrame(index=F.index)
    r=(2*(1-norm.cdf(UP/(.85*F.vol24*np.sqrt(168))))).clip(.001,.999); X['refl']=np.log(r/(1-r)); X['tr200']=F.tr200/100; X['lvold']=np.log(F.vold.clip(lower=.1)); X['btc50']=F.btc50/100
    for k in (1,2,3,4): X[f'L{k}']=(F.stL==k)*1.; X[f'M{k}']=(F.stM==k)*1.; 
    X['S2']=(F.stS==2)*1.; X['clv7']=F.clv7; X['ltight']=np.log(F.tight20.clip(.1,10)); X['rsid']=(F.rsid-50)/10; X['roc3']=F.roc72/10; X['roc7']=F.roc168/10; X['roc30']=F.roc720/20; X['roc90']=(F.roc2160/40).clip(-3,3)
    X['macdD']=F.macdD.clip(-3,3); X['br50']=F.br50; X['alt30']=F.alt30.clip(-1,1.5); X['alt7']=F.alt7.clip(-.5,.5); X['lvr']=np.log(F.volratio.clip(.1,10)); X['dd30']=F.dd30/10; X['dd365']=F.dd365/30
    X['del7']=F.del168/5; X['del30']=F.del720/5; X['abs7']=F.absorb7.clip(-4,4); X['pos20']=F.pos20; X['pos60']=F.pos60; X['eff7']=F.eff7*5; X['mslope']=F.stM_slope.clip(-15,15)/5; X['lslope']=F.stL_slope.clip(-30,30)/10; X['lvolr7']=np.log(F.volr7.clip(.1,10)); X['wick']=F.wick*5
    X['L2dip']=X.L2*(F.roc168<-5); X['spr']=((F.since7<48)*1.); X['amd']=(F.amdL.rolling(6).max()); X['l24']=np.log(F.vol24)
    return X.shift(1)
OLD=['refl','tr200','lvold','btc50']
R=[]
for s in O:
    X=feats(s); B=O[s]['B']; d=pd.concat([X,B],axis=1); d['t']=O[s]['d'].time; d['sym']=s; d['i']=np.arange(len(d)); R.append(d[d.win7.notna()&(d.i%3==0)&(d.i>5600)])
D=pd.concat(R).sort_values('t').reset_index(drop=True); ALL=[c for c in feats('BTC').columns]
SEL=['refl','tr200','lvold','btc50','clv7','ltight','M1','M2','M3','M4','L1','L2','L4','roc7','roc30','rsid','br50','lvr']
MIN=['refl','lvold','clv7','ltight','M2','M3','roc30','tr200','btc50']
D[ALL]=D[ALL].fillna(D[ALL].median())
cuts=[pd.Timestamp(f'{y}-{m:02d}-01').timestamp() for y in range(2020,2027) for m in (1,7)]
def lr(C): return lambda:make_pipeline(StandardScaler(),LogisticRegression(C=C,max_iter=500))
def gb(): return lgb.LGBMClassifier(n_estimators=150,learning_rate=.03,num_leaves=7,min_child_samples=400,subsample=.7,subsample_freq=1,colsample_bytree=.5,reg_lambda=20,verbose=-1,n_jobs=1)
M={'ancien4':(OLD,lr(.01)),'min9':(MIN,lr(.003)),'sel18':(SEL,lr(.003)),'tout':(ALL,lr(.001)),'gbm':(ALL,gb),'gbmSel':(SEL,gb)}
def job(a):
    n,tg,q=a; f,mk=M[n]; t0=cuts[q]; t1=cuts[q+1] if q+1<len(cuts) else 9e18
    tr=D[(D.t<t0-31*86400)]; te=(D.t>=t0)&(D.t<t1); m=mk().fit(tr[f],tr[tg]); return n,tg,te,m.predict_proba(D.loc[te,f])[:,1]
J=[(n,tg,q) for n in M for tg in ('win7','blk') for q in range(len(cuts))]
P={(n,tg):np.full(len(D),np.nan) for n in M for tg in('win7','blk')}
with ThreadPoolExecutor(4) as ex:
    for n,tg,te,p in ex.map(job,J): P[n,tg][te.values]=p
pickle.dump((D,P),open('data/ml.pkl','wb'))
te=D.t>=cuts[0]
def per(y0,y1): return te&(D.t>=pd.Timestamp(f'{y0}-01-01').timestamp())&(D.t<pd.Timestamp(f'{y1}-01-01').timestamp())
print('base',D[te][['win7','blk','pnl30']].mean().round(3).to_dict(),te.sum())
for tg in('win7','blk'):
    for n in M:
        p=pd.Series(P[n,tg]); r=[]
        for m in (per(2020,2023),per(2023,2025),per(2025,2027),te&(D.sym=='BTC'),te&(D.sym=='ETH'),te): r.append(auc(D[tg][m],p[m]))
        g=-p if tg=='blk' else p; q=g[te].rank(pct=True); qq=[D[te].pnl30[(q>a)&(q<=a+.2)].mean() for a in (0,.2,.4,.6,.8)]; h=[D[te][tg][(q>a)&(q<=a+.2)].mean()*100 for a in (0,.2,.4,.6,.8)]
        print(f'{tg:5s}{n:8s} AUC 20-22 {r[0]:.3f} 23-24 {r[1]:.3f} 25-26 {r[2]:.3f} | BTC {r[3]:.3f} ETH {r[4]:.3f} | tout {r[5]:.3f} | quint {" ".join(f"{x:4.0f}%" for x in h)} | pnl30 {" ".join(f"{x:+4.0f}" for x in qq)}')
