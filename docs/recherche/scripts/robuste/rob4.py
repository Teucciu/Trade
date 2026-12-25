# carte des seuils BTC × ETH, moyenne de 6 modèles
from rob import *;import rob
MD=['actuel','app','s2','s3','s4','multi'];rob.RR=[(0.,.3,0),(-.5,0.,0)];TA=range(76,88);TB_=range(80,89);R_.clear();R_['app']={}
if __name__=='__main__':
    JB=[('app',(m,a,b)) for m in MD for a in TA for b in TB_]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,JB,chunksize=9))).reshape(len(MD),len(TA),len(TB_),len(WS),4)
    np.save(HERE+'rob4.npy',X);g=100*X[...,0]/12;A_=WY<2023;v=X[...,3].mean((0,3))
    print('lignes BTC, colonnes ETH',list(TB_),': 2020-22 | 2023-25 | tout | 7 pires | attente max')
    for i,a in enumerate(TA):print(a,' '.join(f'{x:5.2f}' for x in g[:,i][...,A_].mean((0,2))),' | ',' '.join(f'{x:5.2f}' for x in g[:,i][...,~A_].mean((0,2))),' | ',' '.join(f'{x:5.2f}' for x in g[:,i].mean((0,2))),' | ',' '.join(f'{x:5.2f}' for x in np.sort(g[:,i],-1)[...,:7].mean((0,2))),' | ',' '.join(f'{x:3.0f}' for x in v[i]))
