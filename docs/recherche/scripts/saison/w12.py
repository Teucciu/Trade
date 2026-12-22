import sys;import w10;from w10 import *
def X1(f,h=0,seeds=(1,),**k):
    p=dict(extra_trees=True,num_leaves=12,n_estimators=250);p.update(k);return lambda a,b:np.mean([GBM(a,b,f,recw(a,h) if h else wts(a),seed=s,**p) for s in seeds],0)
F1=FS_+B5
C={'1':{'x1':X1(F1),'x1_4a':X1(F1,4),'x_l24':X1(F1,num_leaves=24,n_estimators=150)},'2':{'x_app':X1(FS_),'x_l6':X1(F1,num_leaves=6,n_estimators=500),'x_rv':X1(F1+['rv72','rv168','wk','hs','hc'])},'3':{'x_400':X1(F1,n_estimators=400),'x_150':X1(F1,n_estimators=150),'x_col15':X1(F1,colsample_bytree=.15)},'4':{'x_leaf3000':X1(F1,min_child_samples=3000),'x_sans_s':X1(FS_+['fv','fr','zt','dz']),'x_4a400':X1(F1,4,n_estimators=350,num_leaves=16)}}
if __name__=='__main__': data();o=run(C[sys.argv[1]],procs=1);pd.to_pickle(o,R16+f'w12_{sys.argv[1]}.pkl')
