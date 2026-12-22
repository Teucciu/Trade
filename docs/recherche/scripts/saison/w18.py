import sys;from w6 import *;import w1;from sklearn.ensemble import ExtraTreesClassifier
from sklearn.neural_network import MLPClassifier
F1=list(dict.fromkeys(FS_+B5));X8=OLD8+K;P0=dict(extra_trees=True,num_leaves=12,n_estimators=250,colsample_bytree=.15)
def et(a,b,n=30):
    m=a[F1].median();return ExtraTreesClassifier(n,min_samples_leaf=800,max_features=.35,n_jobs=1,random_state=1).fit(a[F1].fillna(m).values.astype('float32'),a.y.astype(int),sample_weight=wts(a)).predict_proba(b[F1].fillna(m).values.astype('float32'))[:,1]
def mix(a,b): return (LIN(a,b,X8,.01,wts(a))+GBM(a,b,F1,wts(a),**P0)+et(a,b))/3
def nn(f,h,al,ep,seeds=(1,2,3)):
    def g(a,b):
        med=a[f].median();pa,pb=prep(a[f].fillna(med)).fillna(0),prep(b[f].fillna(med)).fillna(0);s=StandardScaler().fit(pa);xa,xb=[np.clip(s.transform(z),-4,4) for z in(pa,pb)]
        return np.mean([MLPClassifier(h,alpha=al,batch_size=1024,learning_rate_init=5e-4,max_iter=ep,random_state=q).fit(xa,a.y.astype(int),sample_weight=wts(a)).predict_proba(xb)[:,1] for q in seeds],0)
    return g
def mono(a,b): c={'fv':1,'zt':-1,'vol24':1,'vold':1,'rv24':1,'hi24p':-1,'repv':1,'lrep':1};return GBM(a,b,F1,wts(a),monotone_constraints=[c.get(f,0) for f in F1],**P0)
def resid(a,b): # part d'une régression simple, les arbres n'apprennent que l'écart
    w=wts(a);m=a[X8].median();l=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=300)).fit(prep(a[X8].fillna(m)),a.y,logisticregression__sample_weight=w);ia,ib=[l.decision_function(prep(z[X8].fillna(m))) for z in(a,b)]
    p=dict(learning_rate=.03,min_child_samples=800,subsample=.6,subsample_freq=1,reg_lambda=30,verbose=-1,n_jobs=1,random_state=1);p.update(P0);g=lgb.LGBMClassifier(**p).fit(a[F1].values,a.y,sample_weight=w,init_score=ia);return sg(ib+g.predict(b[F1].values,raw_score=True))
S={'a':{'base':mix},'b':{'nn16':nn(F1,(16,),30.,6)},'c':{'nn8x11':nn(X8+['s72','fr','roc24','roc72','tr50','btc72','eth'],(24,),10.,8),'mono':mono},'d':{'resid':resid,'nn32':nn(F1,(32,16),100.,5,(1,2))},'m':{}}
if __name__=='__main__':
    data();k=sys.argv[1]
    if k in('q','m2'): # réapprendre tous les 3 mois / tous les mois
        st=3 if k=='q' else 1;D=[x.timestamp() for x in pd.date_range('2020-01-01','2027-01-01',freq=f'{st}MS')];w1.E=np.array(D+[9e18]);globals()['E']=w1.E;V=mix
        if k=='m2':
            V=lambda a,b:(LIN(a,b,X8,.01,wts(a))+GBM(a,b,F1,wts(a),**P0))/2
        o=run({'tri' if k=='q' else 'mois2':V},procs=int(sys.argv[2]),qs=[q for q in range(len(D)-1) if D[q]<A.t.max()])
    elif k=='h2': o=run({'sem2':lambda a,b:(LIN(a,b,X8,.01,wts(a))+GBM(a,b,F1,wts(a),**P0))/2},procs=1)
    else: o=run(S[k],procs=1)
    pd.to_pickle(o,R16+f'w18_{k}.pkl');print(k,'ok')
