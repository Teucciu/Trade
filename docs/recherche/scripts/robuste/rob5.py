# seuils BTC × ETH en retirant chaque gros blocage un par un (les achats de ces jours-là sont interdits)
from rob import *;import rob
MD=['actuel','app','s2','s3','s4','multi'];rob.RR=[(0.,.3,0),(-.5,0.,0)];TA=(77,78,79,80,81,82,84);TB_=(82,83,84,85);R_.clear();R_['app']={}
EVT=['2020-09-01','2021-05-11','2021-06-06','2021-12-01','2022-02-09','2022-05-09','2022-09-12','2025-02-23','2025-03-01'];SC=['rien']+EVT+['tous']
def JJ(a):
    sc,c=a
    if 'ev'+sc not in G:
        m=np.ones(len(G['zero']),bool)
        for e in(EVT if sc=='tous' else [sc] if sc!='rien' else []):x=pd.Timestamp(e).timestamp();i,j=np.searchsorted(n1.D[0],[x-86400,x+4*86400]);m[i:j]=False
        G['ev'+sc]=m
    f=rob.fall;rob.fall=lambda q,*k:f(q,*k)&G['ev'+sc];r=rob.J(('app',c));rob.fall=f;return r
if __name__=='__main__':
    JB=[(s,(m,a,b)) for s in SC for m in MD for a in TA for b in TB_]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(JJ,JB,chunksize=14))).reshape(len(SC),len(MD),len(TA),len(TB_),len(WS),4)
    np.save(HERE+'rob5.npy',X);g=100*X[...,0]/12
    for k,s in enumerate(SC):
        print(f'sans {s:11s}',' || '.join(f'ETH {b}: '+' '.join(f'{x:5.2f}' for x in g[k,:,:,j].mean((0,2))) for j,b in enumerate(TB_)))
    print('BTC',TA);print()
    print('tous retirés, par année de départ, ETH 83');[print(' ',a,' '.join(f'{g[-1][:,i,1][:,WY==y].mean():+.2f}' for y in range(2020,2026)),'| modèle actuel seul',' '.join(f'{g[-1][0,i,1][WY==y].mean():+.2f}' for y in range(2020,2026)),round(g[-1][0,i,1].mean(),2)) for i,a in enumerate(TA)]
