import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;from t3 import deepzone
A=[]
for s in('BTC','ETH'):
    t,o,x,C=load(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*31);t,o,C=t[k],o[k],C[k];d=deepzone(C,80);k=np.isfinite(d);t,o,d=t[k],o[k],d[k]
    W,S,_,_=touch(O5,H5,L5,C5,np.searchsorted(T5,t),o*(1-d/100),72,12*24*30,G);A.append(np.c_[t,W,S])
A=np.vstack(A)
for nm,p in(('2020-23',A[:,0]<1704067200),('2024-26',A[:,0]>=1704067200)):
    q=A[p&(A[:,1]>=0)];ok=((q[:,2]>=0)&(q[:,2]<=864))*1.;print(nm,'achats',len(q),'+2 %% en 3 j %.1f ±%.1f'%(100*ok.mean(),196*se(ok,q[:,0])),'14 j %.1f'%(100*((q[:,2]>=0)&(q[:,2]<=4032)).mean()),'30 j %.1f'%(100*(q[:,2]>=0).mean()))
