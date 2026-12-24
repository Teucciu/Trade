from ev import *
z=np.load('../r25/b2.npz');N=list(z['noms']);R={g:z[f'r{i}'] for i,g in enumerate(N)};F=[g for g in N if 'témoin' not in g]
M_=lambda L:np.mean([R[g] for g in L],0);ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));sg=lambda z:1/(1+np.exp(-z));m1=(t>=E[1])&(t<1704067200)
g1={g:1e4*(ll(app)-ll(sg(lo_+.5*R[g])))[m1].mean() for g in F};L=sorted(F,key=lambda g:-g1[g]);w=[g for g in F if g1[g]>3]
Q={'toutes les familles (sans choix)':M_(F),'toutes sauf lune et halving':M_([g for g in F if 'lune' not in g and 'halving' not in g]),'meilleures de 2021-23 (> 3) : %d'%len(w):M_(w),'3 meilleures de 2021-23':M_(L[:3]),'les 2 témoins':M_([g for g in N if 'témoin' in g]),'signature de chemin':R['signature de chemin']}
print(L[:7])
for k in(.5,1.,1.5):print('dose',k);report(Q,k)
print('AUC app → corrigée (toutes, dose 1)',[(round(auc(y[m],app[m]),4),round(auc(y[m],sg(lo_+M_(F))[m]),4)) for m in(m1,t>=1704067200)])
