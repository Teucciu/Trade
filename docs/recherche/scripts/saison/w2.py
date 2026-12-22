import sys;from w1 import *;import w1;from t12 import O,touch,GR
from sklearn.ensemble import ExtraTreesClassifier
S,V=G_['saison'],G_['agitation'];K=['fv','zt','dz','pt'];F=list(dict.fromkeys(FS_+S+V))
def multi():
    TG=[(.015,72),(.03,72),(.02,48),(.02,120)];M=np.full((len(A),4),np.nan)
    for s in('BTC','ETH'):
        a=[O[s]['d'][k].values.astype(float) for k in('open','high','low','close')];t=O[s]['d'].time.values;m=(A.sy==s).values;i=np.searchsorted(t,A.t.values[m]);u,inv=np.unique(i,return_inverse=True);q=np.searchsorted(GR,A.d.values[m].round(2))
        for k,(g,T) in enumerate(TG): M[m,k]=touch(*a,u,GR,g,T,6)[0][inv,q]
    return M
def mt(a,b):
    w=wts(a);r=[];ps=ens(a,b,S+V,K);r=[ps]
    for k in range(4):
        y=MU[a.index.values,k];ok=~np.isnan(y);x=a[ok];w_=wts(x);yy=y[ok]
        for f,fn in((F,lambda te:GBM(x,te,F,w_,yy)),(F,lambda te:LIN(x,te,F,.003,w_,yy))):
            tr_=x.iloc[::5];pi=np.clip(fn(tr_),.001,.999);c=LogisticRegression().fit(lg(pi)[:,None],tr_.y);r.append(c.predict_proba(lg(np.clip(fn(b),.001,.999))[:,None])[:,1])
    return (r[0]*3+sum(r[1:]))/(3+len(r)-1)
def rec(h):
    def f(a,b): w=wts(a)*.5**((a.t.max()-a.t.values)/(365*86400*h));return ens(a,b,S+V,K,w=w/w.mean())
    return f
def et(a,b): w=wts(a);m=a[F].median();return (3*ens(a,b,S+V,K)+ExtraTreesClassifier(300,min_samples_leaf=300,max_features=.35,n_jobs=1,random_state=1).fit(a[F].fillna(m),a.y,sample_weight=w).predict_proba(b[F].fillna(m))[:,1])/4
def stack(a,b): # arbres appris sur ce que le linéaire laisse
    w=wts(a);med=a[F].median();x=prep(a[F].fillna(med)).fillna(0);m=make_pipeline(StandardScaler(),LogisticRegression(C=.003,max_iter=300)).fit(x,a.y,logisticregression__sample_weight=w);z=m.decision_function(x);g=lgb.LGBMClassifier(n_estimators=150,learning_rate=.03,num_leaves=6,min_child_samples=1500,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=50,verbose=-1,n_jobs=1,random_state=1).fit(a[F].values,a.y,sample_weight=w,init_score=z);return sg(m.decision_function(prep(b[F].fillna(med)).fillna(0))+g.booster_.predict(b[F].values,raw_score=True))
CO=['d','dz','zt','fv','fr','pt','sea72','wk','hi24p','repv','lrep','ldd','vol24','vold','volr24','rsid','clv7','roc72','dd30','lo72','tr200']
def comp(a,b): w=wts(a);return (LIN(a,b,CO,.01,w)+GBM(a,b,CO,w,colsample_bytree=.6))/2
V1={'réf':lambda a,b:ens(a,b,S+V,K),'récent 1 an':rec(1),'récent 2 ans':rec(2),'récent 4 ans':rec(4),'5 objectifs':mt}
V2={'réf':lambda a,b:ens(a,b,S+V,K),'+ExtraTrees':et,'empilé':stack,'compact 21':comp,'profond':lambda a,b:ens(a,b,S+V,K,num_leaves=16,n_estimators=200),'lent':lambda a,b:ens(a,b,S+V,K,num_leaves=5,n_estimators=600,learning_rate=.02)}
if __name__=='__main__':
    MU=multi();print('objectifs',np.nanmean(MU,0));o={}
    o=run({'1':V1,'2':V2}[sys.argv[1]],procs=2);o={'app':pd.read_pickle(R16+'w1.pkl')['app'],**o};rep(o,'app');print();rep(o,'réf');pd.to_pickle(o,R16+f'w2_{sys.argv[1]}.pkl')
