# comme fulls.py, avec l'heure du jour et de la semaine en plus dans les arbres : fullh.py graine
import sys;import k1;from k1 import *
SEMS=[pd.Timestamp(f'{y}-{m}-01').timestamp() for y in range(2020,2027) for m in('01','07')][1:]+[9e18]
VV={'app':[(2,72)],'multi':[(2,72),(1,72),(1.5,72),(3,72),(4,72),(2,36),(2,144)]};HX={}
def rowsG(t,X,o,h,l,ti,eth,step,g,T):
    s=t//3600%step==0;t,X=t[s],X[s];ix=np.searchsorted(ti,t).astype(np.int64);Y=touch(o,h,l,ix,GR,1+g/100+.0024,T,6);R=[]
    for q,d in enumerate(GR):
        m=np.isfinite(Y[:,q]);z=depth(X[m],d);sg=np.exp(z[:,FV])*np.sqrt(T);z[:,ZT]=(g+.2)/sg;z[:,DZ]=d/sg;R.append(np.c_[t[m],np.full(m.sum(),q),np.full(m.sum(),eth),Y[m,q],z])
    return np.vstack(R)
def HW(t):h=(t//3600)%24;w=(t//3600+72)%168;return np.stack([np.sin(h*np.pi/12),np.cos(h*np.pi/12),np.sin(h*np.pi/6),np.cos(h*np.pi/6),np.sin(w*np.pi/84),np.cos(w*np.pi/84),((t//86400+4)%7%6==0)*1.],1)
k1.rowsG=rowsG;SDV=int(sys.argv[1])
def fitf(tr,w,sd=1):
    q=tr[:,1].astype(int);w0=w/np.bincount(q,w,12)[q];w0/=w0.mean();y=tr[:,3].copy();X=np.nan_to_num(np.c_[tr[:,4:],HW(tr[:,0])]).astype(np.float32);del tr
    l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(X),y,logisticregression__sample_weight=w0)
    g=lgb.train(dict(objective='binary',extra_trees=True,learning_rate=.03,num_leaves=12,min_data_in_leaf=800,bagging_fraction=.6,bagging_freq=1,feature_fraction=.15,lambda_l2=30,verbose=-1,num_threads=1,seed=sd),lgb.Dataset(X,y,weight=w0),250)
    e=ExtraTreesClassifier(30,min_samples_leaf=800,max_features=.35,n_jobs=1,random_state=sd).fit(X,y.astype(int),sample_weight=w0);return l,g,e
def job(a):
    j,nm=a;c0,c1=SEMS[j],SEMS[j+1];P_=[TR[k][TR[k][:,0]<c0-(k[1]+8)*3600] for k in VV[nm]];n=len(P_);w=np.concatenate([np.full(len(x),1. if i==0 else len(P_[0])/len(x)/(n-1)) for i,x in enumerate(P_)]);M=fitf(np.vstack(P_),w,SDV);o=[]
    for s in('BTC','ETH'):
        t,X=HX[s];m=(t>=c0)&(t<c1);r=np.zeros((m.sum(),12))
        for q,d in enumerate(GR):Z=np.nan_to_num(np.c_[depth(X[m],d),HW(t[m])]).astype(np.float32);r[:,q]=(M[0].predict_proba(prep(Z))[:,1]+M[1].predict(Z)+M[2].predict_proba(Z)[:,1])/3
        o.append(np.c_[t[m],r])
    return j,o
if __name__=='__main__':
    nm='app';SD0=int(sys.argv[1]);t0=time.time()
    with ProcessPoolExecutor(4) as e:r=list(e.map(ld,[(i,s,g,T,3 if (g,T)==(2,72) else 6) for g,T in VV[nm] for i,s in enumerate(('BTC','ETH'))]))
    for i,g in enumerate(VV[nm]):TR[g]=np.vstack(r[2*i:2*i+2])
    del r
    for s in('BTC','ETH'):y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);y=y[y[:,0]>=SEMS[0]];HX[s]=(y[:,0],y[:,2:63])
    R={}
    with mp.get_context('fork').Pool(4) as ex:
        for j,o in ex.imap_unordered(job,[(j,nm) for j in range(len(SEMS)-2,-1,-1)],chunksize=1):R[j]=o;print(j,round(time.time()-t0),flush=True)
    for k,s in enumerate(('BTC','ETH')):np.vstack([R[j][k] for j in sorted(R)]).tofile(f'{B}r35/pf-h{SD0}-{s}.bin')
    print('durée',round(time.time()-t0),flush=True)
