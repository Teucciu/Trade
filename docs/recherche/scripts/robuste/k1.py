# autres façons d'apprendre : plusieurs objectifs / durées à la fois, entraînement centré sur les vrais achats, profondeurs utiles
from h1 import *;import h1,multiprocessing as mp,time
ZT,DZ,FV=I['zt'],I['dz'],I['fv']
def rowsG(t,X,o,h,l,ti,eth,step,g,T):
    s=t//3600%step==0;t,X=t[s],X[s];ix=np.searchsorted(ti,t).astype(np.int64);Y=touch(o,h,l,ix,GR,1+g/100+.0024,T,6);R=[]
    for q,d in enumerate(GR):
        m=np.isfinite(Y[:,q]);z=depth(X[m],d);sg=np.exp(z[:,FV])*np.sqrt(T);z[:,ZT]=(g+.2)/sg;z[:,DZ]=d/sg;R.append(np.c_[t[m],np.full(m.sum(),q),np.full(m.sum(),eth),Y[m,q],z])
    return np.vstack(R)
GT=[(2,72),(1,72),(1.5,72),(3,72),(4,72),(2,36),(2,144),(2,240)]
def ld(a):
    e,s,g,T,step=a;y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);return rowsG(y[:,0],y[:,2:63],a[:,1],a[:,2],a[:,3],a[:,0],e,step,g,T)
V={'app':[(2,72)],'objectifs 1 à 4 %':[(2,72),(1,72),(1.5,72),(3,72),(4,72)],'objectifs 1,5 à 3 %':[(2,72),(1.5,72),(3,72)],'durées 36 h à 6 j':[(2,72),(2,36),(2,144)],'objectifs et durées':GT,'durées longues':[(2,72),(2,144),(2,240)]}
FO={'centré sur p > 60 %':(.60,.92),'centré sur p > 70 %':(.70,.95)}
def fitw(tr,w,sd=1):
    q=tr[:,1].astype(int);w0=w/np.bincount(q,w,12)[q];w0/=w0.mean();X=np.nan_to_num(tr[:,4:]).astype(np.float32);y=tr[:,3]
    l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(X),y,logisticregression__sample_weight=w0)
    g=lgb.train(dict(objective='binary',extra_trees=True,learning_rate=.03,num_leaves=12,min_data_in_leaf=800,bagging_fraction=.6,bagging_freq=1,feature_fraction=.15,lambda_l2=30,verbose=-1,num_threads=1,seed=sd),lgb.Dataset(X,y,weight=w0),250)
    e=ExtraTreesClassifier(20,min_samples_leaf=800,max_features=.35,n_jobs=1,random_state=sd).fit(X,y.astype(int),sample_weight=w0);return l,g,e
def job(a):
    yv,nm=a;c0,c1=[pd.Timestamp(f'{k}-01-01').timestamp() if k!=2020 else pd.Timestamp('2020-07-01').timestamp() for k in(yv,yv+1)];N=TR[(2,72)];te=(N[:,0]>=c0)&(N[:,0]<c1)&(N[:,1]<=7);cut=lambda x,T:x[x[:,0]<c0-(T+8)*3600]
    if nm in V:
        P_=[cut(TR[k],k[1]) for k in V[nm]];n=len(P_);w=np.concatenate([np.full(len(x),1. if i==0 else 1/(n-1)) for i,x in enumerate(P_)]);M=fitw(np.vstack(P_),w)
    else:
        tr=cut(N,72);M=fitw(tr,np.ones(len(tr)));p=pred(M,tr)
        if nm in FO:lo,hi=FO[nm];w=np.where((p>lo)&(p<hi),1.,.15)
        if nm=='profondeurs 1 à 5 %':w=np.where((tr[:,1]>=2)&(tr[:,1]<=8),1.,.3)
        M=fitw(tr,w)
    return yv,nm,np.flatnonzero(te),pred(M,N[te])
if __name__=='__main__':
    t0=time.time()
    with ProcessPoolExecutor(4) as e:
        k=[(i,s,g,T,int(sys.argv[1])) for g,T in GT for i,s in enumerate(('BTC','ETH'))];r=list(e.map(ld,k))
    for i,g in enumerate(GT):TR[g]=np.vstack(r[2*i:2*i+2])
    print('données',round(time.time()-t0));NM=list(V)+list(FO)+['profondeurs 1 à 5 %'];N=TR[(2,72)];P={n:np.full(len(N),np.nan) for n in NM}
    with mp.get_context('fork').Pool(4) as ex:
        for yv,nm,ix,p in ex.imap_unordered(job,[(y,n) for n in reversed(NM) for y in range(2026,2019,-1)]):P[nm][ix]=p
    pickle.dump((N[:,:4],P),open(B+'r35/h1.pkl','wb'));print('durée',round(time.time()-t0))
