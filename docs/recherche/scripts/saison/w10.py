# Composants appris séparément (14 semestres), à mélanger ensuite librement
import sys;from w6 import *;from sklearn.ensemble import ExtraTreesClassifier
FB=list(dict.fromkeys(FS_+B5+['rv72','rv168']))
def ET(f,n,leaf,h=0,mf=.35):
    def g(a,b): w=recw(a,h) if h else wts(a);m=a[f].median();return ExtraTreesClassifier(n,min_samples_leaf=leaf,max_features=mf,n_jobs=1,random_state=1).fit(a[f].fillna(m).values.astype('float32'),a.y.astype(int),sample_weight=w).predict_proba(b[f].fillna(m).values.astype('float32'))[:,1]
    return g
def G3(f,h=0,**k): return lambda a,b:np.mean([GBM(a,b,f,recw(a,h) if h else wts(a),seed=s,**k) for s in(1,2,3)],0)
def LI(f,C,h=0): return lambda a,b:LIN(a,b,f,C,recw(a,h) if h else wts(a))
C1={'et_big':ET(FB,150,300),'et_l1500':ET(FB,100,1500),'et_l1500_4a':ET(FB,100,1500,4),'et_app':ET(FS_,100,1500),'et_l800':ET(FB,60,800)}
C2={'lin8':LI(OLD8,.01),'lin8b':LI(OLD8+K,.01),'lin':LI(FS_,.003),'linb':LI(FS_+B5,.003),'linb4':LI(FS_+B5,.003,4),'lin8b4':LI(OLD8+K,.01,4),'gbm':lambda a,b:GBM(a,b,FS_,wts(a)),'gbmb':lambda a,b:GBM(a,b,FS_+B5,wts(a)),'gbmb4':lambda a,b:GBM(a,b,FS_+B5,recw(a,4)),'gxt':G3(FS_+B5,extra_trees=True,num_leaves=12,n_estimators=250)}
if __name__=='__main__':
    data();c={'1':C1,'2':C2}[sys.argv[1]];o=run(c,procs=2);pd.to_pickle(o,R16+f'w10_{sys.argv[1]}.pkl');print('ok')
