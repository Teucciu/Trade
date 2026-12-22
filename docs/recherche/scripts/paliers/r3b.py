import numpy as np,pandas as pd,sys,time,warnings;warnings.filterwarnings('ignore');import t12;from t12 import *;from sklearn.metrics import log_loss
R15='../r15/data/'
def tr_rows():
    init();redef();B=rows12()[FS_+['y','t','sy']];L=pd.read_pickle(R15+'alt_rows.pkl');B=B.astype({c:'float32' for c in FS_});B['alt']=0.;L['alt']=1.;return pd.concat([B,L],ignore_index=True)
VAR={ # nom : (type, alts ?, poids alts, paramètres)
 'gbm 2':('g',0,0,(250,.03,8,800)),'gbm 18 p1':('g',1,1.,(250,.03,8,800)),'gbm 18 p1 gros':('g',1,1.,(500,.03,16,2000)),'gbm 18 p.25':('g',1,.25,(350,.03,12,1500)),'gbm 18 p.25 petit':('g',1,.25,(250,.03,8,800)),
 'lin 2':('l',0,0,.003),'lin 18 p1':('l',1,1.,.003),'lin 18 p.25':('l',1,.25,.003),'lin8 18 p.25':('l8',1,.25,.01)}
def fold3(q):
    t0=time.time();E=cuts();tr=T[(T.t<E[q]-80*3600)];te=np.flatnonzero((A.t>=E[q])&(A.t<(E[q+1] if q+1<len(E) else 9e18)));o={}
    for nm,(k,al,w_,pr) in VAR.items():
        x=tr if al else tr[tr.alt==0];w=(1/x.groupby('d').y.transform('size')).values;w=np.where(x.alt==1,w*w_,w);w/=w.mean()
        if k=='g':
            f=FS_+(['alt'] if al else []);m=lgb.LGBMClassifier(n_estimators=pr[0],learning_rate=pr[1],num_leaves=pr[2],min_child_samples=pr[3],subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1,random_state=1).fit(x[f].values,x.y.values,sample_weight=w);o[nm]=m.predict_proba(A.iloc[te][f].values)[:,1]
        else:
            f=OLD8 if k=='l8' else FS_;med=x[f].median();y_=x if len(x)<400000 else x.sample(400000,random_state=1);w=w if len(x)<400000 else w[x.index.get_indexer(y_.index)]
            m=make_pipeline(StandardScaler(),LogisticRegression(C=pr,max_iter=200)).fit(prep(y_[f].fillna(med)),y_.y,logisticregression__sample_weight=w);o[nm]=m.predict_proba(prep(A.iloc[te][f].fillna(med)))[:,1]
    return te,o,time.time()-t0
def rep(nm,p,A):
    r=f'{nm:26s}'
    for lo,hi,l in((0,1.6409952e9,'20-21'),(1.6409952e9,1.704e9,'22-23'),(1.704e9,9e18,'24-26')):
        for z in(0,1): m=(A.t.values>=lo)&(A.t.values<hi)&~np.isnan(p)&((A.p.values>=.65) if z else True);r+=f' | {l}{" zone" if z else ""} {auc(A.y[m],p[m]):.3f} {log_loss(A.y[m],p[m]):.4f}'
    print(r,flush=True)
A=pd.read_pickle(R15+'A.pkl').reset_index(drop=True);A['alt']=0.;A['y']=(A.w<=72).astype(int);A=A[A.left>80].reset_index(drop=True)
if __name__=='__main__':
    T=tr_rows();print(len(T),len(cuts()),flush=True);t12.T=T;P={k:np.full(len(A),np.nan) for k in VAR};import multiprocessing as mp
    QS=[q for q in range(14) if cuts()[q]>=1.59e9]
    with mp.get_context('fork').Pool(4) as ex:
        for te,o,s in ex.imap_unordered(fold3,QS):
            for k in o: P[k][te]=o[k]
            print(round(s),end=' ',flush=True)
    print();pickle.dump(P,open(R15+'P3.pkl','wb'));ok=~np.isnan(P['gbm 2']);rep('v24 (appli)',np.where(ok,A.p,np.nan),A)
    for k in VAR: rep(k,P[k],A)
    M={'v24+gbm18 p1':(A.p.values*3+P['gbm 18 p1']*3)/6,'v24+gbm18gros':(A.p.values+P['gbm 18 p1 gros'])/2,'lin18+gbm18':(P['lin 18 p.25']+P['gbm 18 p1'])/2,'tous 18':(P['lin 18 p1']+P['lin8 18 p.25']+P['gbm 18 p1'])/3,'v24+tous 18':(A.p.values+(P['lin 18 p1']+P['lin8 18 p.25']+P['gbm 18 p1'])/3)/2}
    for k,v in M.items(): rep(k,v,A)
