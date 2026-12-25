# calme exigé sur ETH, heure par heure, sur 6 modèles × 9 seuils ; avec et sans l'épisode de mai 2022
from rob import *;import rob
MD=['actuel','app','multi','s2','s3','s4'];rob.RR=[(0.,.3,0),(0.,0.,0),(-1.,.3,0)]
rob.CELL=[(m,a,b) for m in MD for a in(80,81,82) for b in(82,83,84)]
R_.clear();R_['app']={}
for c in(24,33,36,40,44,48,54,60,72,96):R_[f'ETH {c} h']=dict(e=(120,c,200))
R_['ETH 48 h, BTC 24 h']=dict(e=(120,48,200),b=(120,24,200));R_['les deux 48 h']=dict(e=(120,48,200),b=(120,48,200))
LUNA=(pd.Timestamp('2022-05-09').timestamp(),pd.Timestamp('2022-05-13').timestamp())
def J2(a):
    r=[]
    for cut in(0,1):
        if 'ok0' not in G:G['ok0']=G['zero']*0+1;i,j=np.searchsorted(n1.D[0],LUNA);G['ok1']=G['ok0'].copy();G['ok1'][i:j]=0
        f=rob.fall;rob.fall=lambda q,*k:f(q,*k)&(G[f'ok{cut}']>0);r.append(rob.J(a));rob.fall=f
    return r
if __name__=='__main__':
    NM=list(R_);JB=[(n,c) for n in NM for c in rob.CELL]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J2,JB,chunksize=9))).reshape(len(NM),len(rob.CELL),2,len(WS),4)
    np.save(HERE+'rob2.npy',X)
    for cut,lb in((0,'tout'),(1,'sans la semaine du 9 au 13 mai 2022')):
        g=100*X[:,:,cut,:,0]/12;b=g[0];print(lb,'| % par mois | par modèle | 7 pires | cas mieux / moins bien sur 54 | par année')
        for i,n in enumerate(NM):d=g[i]-b;print(f'  {n:20s} {g[i].mean():+.2f} | {" ".join(f"{g[i][9*k:9*k+9].mean():+.2f}" for k in range(6))} | {np.sort(g[i],1)[:,:7].mean():+.2f} | {(d.mean(1)>.005).sum():2d} / {(d.mean(1)<-.005).sum():2d} | '+' '.join(f'{d[:,WY==y].mean():+.2f}' for y in range(2020,2026)))
