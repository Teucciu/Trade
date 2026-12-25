# zones : ajouter les mesures 5 min, l'heure de la semaine et le trait de la prédiction à la chance de rebond (banc de r35/h1.py)
import sys,os;os.environ['OMP_NUM_THREADS']='1';sys.path.insert(0,'../r35')
import numpy as np,pandas as pd,pickle,time
import h1;from h1 import rows,fit,prep,FS,I,B,auc,lgb,ExtraTreesClassifier,LogisticRegression,make_pipeline,StandardScaler
import json,multiprocessing as mp,d3
A5=[f'm{w}' for w in(1,3,6,12,36,72,144,288)]+['q12','q72','q288','v1','v3','v12'];O5=[f'o{w}' for w in(1,3,6,12,36,72,144,288)];VO=[f'pk{w}' for w in(3,6,12,36,72)]+[f'rv{w}' for w in(3,6,12,36,72,288)];SE=[f'se{j}' for j in range(1,7)]+['sp6','sp24','hs','hc','we']
SETS={'app':[],'+ élans 5 min':A5+O5,'+ agitation 5 min':VO,'+ heure de la semaine':SE,'+ trait de la prédiction':['fz1','fz3','fz6'],'+ tout':A5+O5+VO+SE+['fz1','fz3','fz6']}
def build():
    o=d3.np.arange;x,_=d3.build(12)
    return x
G={}
def job(a):
    y,n,sd=a;N,E=G['N'],G['E'];c0,c1=pd.Timestamp(f'{y}-01-01').timestamp(),pd.Timestamp(f'{y+1}-01-01').timestamp();tr=N[:,0]<c0-80*3600;te=(N[:,0]>=c0)&(N[:,0]<c1)&(N[:,1]<=7);cs=[G['c'].index(c) for c in SETS[n]];T=N[tr];q=T[:,1].astype(int);w=1/np.bincount(q,minlength=12)[q];w/=w.mean()
    cat=lambda m:np.nan_to_num(np.hstack([N[m][:,4:],E[m][:,cs]])).astype(np.float32);X=cat(tr);yv=T[:,3];Z=cat(te)
    l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(X),yv,logisticregression__sample_weight=w);g=lgb.train(dict(objective='binary',extra_trees=True,learning_rate=.03,num_leaves=12,min_data_in_leaf=800,bagging_fraction=.6,bagging_freq=1,feature_fraction=.15,lambda_l2=30,verbose=-1,num_threads=1,seed=sd),lgb.Dataset(X,yv,weight=w),250);e=ExtraTreesClassifier(20,min_samples_leaf=800,max_features=.35,n_jobs=1,random_state=sd).fit(X,yv.astype(int),sample_weight=w)
    return n,np.flatnonzero(te),(l.predict_proba(prep(Z))[:,1]+g.predict(Z)+e.predict_proba(Z)[:,1])/3
if __name__=='__main__':
    t0=time.time();N=[]
    for e,s in enumerate(('BTC','ETH')):
        y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);N.append(rows(y[:,0],y[:,2:63],a[:,1],a[:,2],a[:,3],a[:,0],e,6))
    N=np.vstack(N);x=pd.read_pickle('d3x.pkl');c=[k for k in x if k not in('t','eth')];k=pd.Series(np.arange(len(x)),index=pd.MultiIndex.from_arrays([x.t.values,x.eth.values.astype(int)]));ix=k.reindex(pd.MultiIndex.from_arrays([N[:,0].astype(int),N[:,2].astype(int)])).values;ok=np.isfinite(ix);N=N[ok];E=x[c].values[ix[ok].astype(int)];G.update(N=N,E=E,c=c);print(len(N),round(time.time()-t0))
    P={n:np.zeros(len(N)) for n in SETS};cnt=2
    with mp.get_context('fork').Pool(4) as ex:
        for n,ix,p in ex.imap_unordered(job,[(y,n,s) for y in(2026,2025,2024,2023,2022) for n in SETS for s in range(cnt)]):P[n][ix]+=p/cnt
    pickle.dump((N[:,:4],P),open('z1.pkl','wb'));y=N[:,3];Yr=pd.to_datetime(N[:,0],unit='s').year.values;m=P['app']>0
    for n in SETS:
        o=[]
        for a,b in((2022,2023),(2024,2026)):
            q=m&(Yr>=a)&(Yr<=b);p=np.clip(P[n],.01,.99);ll=-(y*np.log(p)+(1-y)*np.log(1-p))[q].mean();k=int((P['app'][q]>=.8).sum());top=np.argsort(-p[q])[:k];o.append(f'{a}-{b} AUC {auc(y[q],p[q]):.4f} perte {ll:.4f} ; autant de zones que l app ({k}) : {100*y[q][top].mean():.1f} %')
        print(f'{n:26s}',' | '.join(o))
    print('durée',round(time.time()-t0))
