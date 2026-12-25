# un modèle seul contre la moyenne de 4 jumeaux (m4) et des jumeaux + plusieurs objectifs (m8) : 5 × 6 couples de seuils
from rob import *;import rob
MD=['actuel','app','s2','s3','s4','multi','m4','m8'];rob.RR=[(0.,.3,0),(0.,0.,0),(-1.,.3,0)];TA,TB_=(79,80,81,82,83),(81,82,83,84,85);R_.clear();R_['app']={}
LUNA=(pd.Timestamp('2022-05-09').timestamp(),pd.Timestamp('2022-05-13').timestamp())
if __name__=='__main__':
    JB=[('app',(m,a,b)) for m in MD for a in TA for b in TB_]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,JB,chunksize=5))).reshape(len(MD),25,len(WS),4)
    g=100*X[...,0]/12
    for i,m in enumerate(MD):print(f'{m:8s} {g[i].mean():+.2f} | 20-22 {g[i][:,WY<2023].mean():+.2f} | 23-25 {g[i][:,WY>=2023].mean():+.2f} | écart entre seuils {g[i].mean(1).std():.2f} | 7 pires {np.sort(g[i],1)[:,:7].mean():+.2f} | ventes {X[i][...,1].mean():.1f} | attente max {X[i][...,3].mean():.0f} j | '+' '.join(f'{g[i][:,WY==y].mean():+.2f}' for y in range(2020,2026)))
