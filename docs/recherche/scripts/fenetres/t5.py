# durées d'apprentissage et objectifs mélangés
import t2;from t2 import *
c=SETS['+ fenetres longues (≥7 j)'];L={f'S{g}@{T}':((A[:,ix[g]]>=0)&(A[:,ix[g]]<T)).astype(int) for g,T in(('S2',72),('S2',24),('S2',168),('S2',336),('S1',72),('S3',72),('S5',168))}
def go5(a):
    nm,q,yrs=a;lb=L[nm];T=int(nm.split('@')[1]);tr=(t<E[q]-(T+8)*3600)&(t>E[q]-yrs*365*86400);te=(t>=E[q])&(t<E[q+1]);return nm,yrs,te,lgb.train(P|dict(num_iterations=120,learning_rate=.05,bagging_fraction=.4,min_data_in_leaf=300 if yrs<3 else 600),lgb.Dataset(A[tr][:,base if yrs<9 else c],lb[tr])).predict(A[te][:,base if yrs<9 else c])
if __name__=='__main__':
    R={};J=[(n,q,9) for n in L for q in range(len(E)-1)]+[('S'+'S2@72',q,yr) for yr in(1,2,4) for q in range(len(E)-1)]
    with ProcessPoolExecutor(3) as e:
        for nm,yr,te,p in e.map(go5,J):R.setdefault((nm,yr),np.full(len(t),np.nan))[te]=p
    l=lambda p:np.log(p/(1-p));PER=(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200));R[('tous les objectifs',9)]=sum(l(R[(n,9)]) for n in L)/len(L)
    for k,p in R.items():
        print(f'{str(k):32s}',' || '.join(f'{n} AUC {auc(y[m],p[m]):.4f}, avec app {auc(y[m],(l(p) if k[0]!="tous les objectifs" else p)[m]+l(app)[m]):.4f} (app {auc(y[m],app[m]):.4f})' for n,m in PER))
