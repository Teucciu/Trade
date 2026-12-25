# compte simulé : modèle réappris avec l'heure et le jour (h1, h2) contre ses jumeaux sans (app, s2)
from rob import *;import rob
MD=sys.argv[1].split(',') if len(sys.argv)>1 else ['app','h1'];rob.RR=[(o,p,0) for o in(-.5,0.,.5) for p in(0.,.3)];TA=(78,79,80,81,82,83);TB_=(81,82,83,84,85);R_.clear();R_['app']={}
if __name__=='__main__':
    JB=[('app',(m,a,b)) for m in MD for a in TA for b in TB_]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(rob.J,JB,chunksize=8))).reshape(len(MD),len(TA),len(TB_),len(WS),4)
    g=100*X[...,0]/12;A_=WY<2023
    for i,m in enumerate(MD):
        print(f'\n{m} : moyenne {g[i].mean():+.2f} | 2020-22 {g[i][...,A_].mean():+.2f} | 2023-25 {g[i][...,~A_].mean():+.2f} | par année',' '.join(f'{g[i][...,WY==y].mean():+.2f}' for y in range(2020,2026)),'| 7 pires',round(np.sort(g[i],-1)[...,:7].mean(),2),'| ventes',round(X[i][...,1].mean(),1),'| attente max',round(X[i][...,3].mean()))
        for a,t in enumerate(TA):print('  BTC',t,'| ETH',' '.join(f'{b}: {x:+.2f}' for b,x in zip(TB_,g[i][a].mean(1))))
    np.save(HERE+'hx.npy',X)
