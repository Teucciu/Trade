import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
z=np.load('../r27/tpX.npz');X0,X1=z['X0'],z['X1'];GR2['topologie : creux et sommets']=X0;GR2['topologie : boucles']=X1;GR2['topologie, tout']=np.c_[X0,X1];rn=np.random.default_rng(5);_,iv=np.unique(t,return_inverse=True);GR2['témoin au hasard']=rn.normal(size=(iv.max()+1,20)).cumsum(0)[iv]
report(run(list(GR2),4));print('fin')
