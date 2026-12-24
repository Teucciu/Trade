# cible « rebond rapide » : durées voisines ; enregistre les prévisions hors échantillon
import t2;from t2 import *;import sys
JB={'a':[('S2',12),('S2',24)],'b':[('S2',36),('S2',48)],'c':[('S3',24),('S1.5',24)],'d':[('S2',72),('S2',6)]}[sys.argv[1]]
def go6(a):
    g,T,q=a;lb=((A[:,ix[g]]>=0)&(A[:,ix[g]]<T)).astype(int);tr=t<E[q]-80*3600;te=(t>=E[q])&(t<E[q+1]);p=0
    for sd in(1,2):p=p+lgb.train(P|dict(num_iterations=140,learning_rate=.05,bagging_fraction=.4,seed=sd),lgb.Dataset(A[tr][:,base],lb[tr])).predict(A[te][:,base])/2
    return g,T,te,p
if __name__=='__main__':
    R={}
    with ProcessPoolExecutor(2) as e:
        for g,T,te,p in e.map(go6,[(g,T,q) for g,T in JB for q in range(len(E)-1)]):R.setdefault(f'{g}@{T}',np.full(len(t),np.nan))[te]=p
    np.savez(f't6{sys.argv[1]}.npz',**R)
