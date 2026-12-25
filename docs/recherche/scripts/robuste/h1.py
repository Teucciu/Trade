# modèle de l'app (régression + arbres au hasard + forêt) réappris chaque année, avec ou sans les bougies Coinbase 2016-2018
import json,sys,numpy as np,numba as nb,pandas as pd,lightgbm as lgb,warnings,pickle;warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from sklearn.ensemble import ExtraTreesClassifier;from sklearn.metrics import roc_auc_score as auc
from concurrent.futures import ProcessPoolExecutor
B='../';FS=json.load(open(B+'r21/meta.json'))['fs'];I={k:i for i,k in enumerate(FS)};GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);U=1.0224
LIN=[I[k] for k in('lrep','ldd','vol24','vold','repv','volr24','rsid','clv7','fv','zt','dz')];LOG=[I[k] for k in('vol24','vold','volr24')]
@nb.njit
def touch(o,h,l,idx,gr,g,T,W):
    n=len(o);Y=np.full((len(idx),len(gr)),np.nan)
    for a in range(len(idx)):
        i=idx[a]
        if i+W+T+1>=n:continue
        for q in range(len(gr)):
            L=o[i]*(1-gr[q]/100);j=i
            while j<i+W and l[j]>L:j+=1
            if j>=i+W:continue
            y=0.
            for z in range(j+1,j+T+1):
                if h[z]>=L*g:y=1.;break
            Y[a,q]=y
    return Y
def depth(X,d):
    Z=X.copy();k=1-d/100;v=np.maximum(.05,Z[:,I['vol24']])
    for c in('hi24p','lo6','lo72','lo168','lo720','pdh','pwl','vwap24','hi6','dd30'):Z[:,I[c]]=((1+Z[:,I[c]]/100)*k-1)*100
    Z[:,I['d']]=d;Z[:,I['dv']]=d/v;Z[:,I['repv']]=-Z[:,I['hi24p']]/v;Z[:,I['lrep']]=np.log(1+np.maximum(.05,-Z[:,I['hi24p']]));Z[:,I['ldd']]=np.log(d+1);sg=np.exp(Z[:,I['fv']])*np.sqrt(72);Z[:,I['zt']]=2.2/sg;Z[:,I['dz']]=d/sg
    Z[:,I['bas72v']]=np.clip(Z[:,I['lo72']]/v,-20,20);Z[:,I['bas168v']]=np.clip(Z[:,I['lo168']]/v,-20,20);return Z
def rows(t,X,o,h,l,ti,eth,step,t1=9e18):
    s=(t//3600%step==0)&(t<t1);t,X=t[s],X[s];ix=np.searchsorted(ti,t).astype(np.int64);Y=touch(o,h,l,ix,GR,U,72,6);R=[]
    for q,d in enumerate(GR):m=np.isfinite(Y[:,q]);R.append(np.c_[t[m],np.full(m.sum(),q),np.full(m.sum(),eth),Y[m,q],depth(X[m],d)].astype(np.float32 if 0 else np.float64))
    return np.vstack(R)
def load(step=3):
    N,E=[],[]
    for e,s in enumerate(('BTC','ETH')):
        y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);x=y[:,2:63];N.append(rows(y[:,0],x,a[:,1],a[:,2],a[:,3],a[:,0],e,step));lo=y[0,0]
        c=np.fromfile(f'{B}r35/cb/x-{s}.bin').reshape(-1,63);b=np.fromfile(f'{B}r35/cb/{s}.bin').reshape(-1,6);E.append(rows(c[:,0],c[:,2:],b[:,1],b[:,2],b[:,3],b[:,0],e,step,lo-80*3600));print(s,pd.to_datetime(y[0,0],unit='s'),len(N[-1]),len(E[-1]))
    return np.vstack(N),np.vstack(E)
prep=lambda Z:(lambda L:L)(np.column_stack([np.log(np.maximum(.05,Z[:,c])) if c in LOG else Z[:,c] for c in LIN]))
def fit(tr,sd=1):
    q=tr[:,1].astype(int);w=1/np.bincount(q,minlength=12)[q];w/=w.mean();X=np.nan_to_num(tr[:,4:]).astype(np.float32);y=tr[:,3]
    l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(X),y,logisticregression__sample_weight=w)
    g=lgb.train(dict(objective='binary',extra_trees=True,learning_rate=.03,num_leaves=12,min_data_in_leaf=800,bagging_fraction=.6,bagging_freq=1,feature_fraction=.15,lambda_l2=30,verbose=-1,num_threads=1,seed=sd),lgb.Dataset(X,y,weight=w),250)
    e=ExtraTreesClassifier(20,min_samples_leaf=800,max_features=.35,n_jobs=1,random_state=sd).fit(X,y.astype(int),sample_weight=w);return l,g,e
def pred(M,Z):X=np.nan_to_num(Z[:,4:]).astype(np.float32);return (M[0].predict_proba(prep(X))[:,1]+M[1].predict(X)+M[2].predict_proba(X)[:,1])/3
TR={}
def job(a):
    yv,nm=a;c0,c1=[pd.Timestamp(f'{k}-01-01').timestamp() if k!=2020 else pd.Timestamp('2020-07-01').timestamp() for k in(yv,yv+1)];N,E=TR['N'],TR['E'];tr=N[N[:,0]<c0-80*3600]
    if nm=='+ Coinbase 2016-18':tr=np.vstack([E,tr])
    if nm=='+ Coinbase, BTC seul':tr=np.vstack([E[E[:,2]==0],tr])
    te=(N[:,0]>=c0)&(N[:,0]<c1)&(N[:,1]<=7);return yv,nm,np.flatnonzero(te),pred(fit(tr,a[1]!='app' and 1 or 1),N[te])
if __name__=='__main__':
    import multiprocessing as mp,time;t0=time.time();step=int(sys.argv[1]);TR['N'],TR['E']=load(step);NM=['app','+ Coinbase 2016-18','+ Coinbase, BTC seul'][:int(sys.argv[2])];N=TR['N'];P={n:np.full(len(N),np.nan) for n in NM}
    with mp.get_context('fork').Pool(4) as ex:
        for yv,nm,ix,p in ex.imap_unordered(job,[(y,n) for y in range(2026,2019,-1) for n in NM]):P[nm][ix]=p
    pickle.dump((N[:,:4],P),open(B+'r35/h1.pkl','wb'));print('durée',round(time.time()-t0))
