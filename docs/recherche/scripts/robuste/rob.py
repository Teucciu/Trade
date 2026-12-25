# toute la règle, jugée sur 3 modèles (actuel, jumeau, plusieurs objectifs) × 9 couples de seuils voisins : beaucoup moins de chance
from g0 import *;import g0,sim
CELL=[(m,a,b) for m in('actuel','app','multi') for a in(80,81,82) for b in(82,83,84)];RR=[(o,p,0) for o in(-1.,0.,1.) for p in(0.,.3)]
def fall(q,sp=120,ca=30,ex=200):
    if ca==0:return np.ones(len(G['zero']),bool)
    if (sp,q) not in G:G[(sp,q)]=n1.lowage(n1.D[3][q],12*sp)
    x=G[(sp,q)]>=12*ca;return x|(G['MA'][ex][q]>1) if ex else x
R_={'app':{},'sans règle de chute':dict(b=(0,0,0),e=(0,0,0)),'chute : BTC seul':dict(e=(0,0,0)),'chute : ETH seul':dict(b=(0,0,0)),'sans exception MA200':dict(b=(120,30,0),e=(120,30,0)),'exception BTC seul':dict(e=(120,30,0)),'exception ETH seul':dict(b=(120,30,0)),'exception MA100':dict(b=(120,30,100),e=(120,30,100)),'exception MA50':dict(b=(120,30,50),e=(120,30,50))}
for c in(12,18,24,36,48,72):R_[f'calme {c} h']=dict(b=(120,c,200),e=(120,c,200))
for c in(12,24,36,48):R_[f'calme ETH {c} h']=dict(e=(120,c,200));R_[f'calme BTC {c} h']=dict(b=(120,c,200))
for s in(48,72,240,480,720):R_[f'plus bas de {s} h']=dict(b=(s,30,200),e=(s,30,200))
for a,b in((2,4),(3,4),(5,4),(6,6),(4,2),(4,6),(9,9)):R_[f'ordre gardé −{a}/+{b}']=dict(kl=-a,kh=b)
for p in(-2,-1,1,2):R_[f'handicap ETH {p} %']=dict(pen=p)
R_['BTC sous 2 × MA200']=dict(mx=2.);R_['BTC sous 1,6 × MA200']=dict(mx=1.6);R_['chute croisée']=dict(cx=1)
def J(a):
    nm,(m,tb,te)=a;k=R_[nm]
    if 'Z:actuel' not in G:G['Z:actuel']=G['ZX']
    if 'Z:'+m not in G:G['Z:'+m]=sim.zx(m)
    G['ZX']=G['Z:'+m];ok=np.stack([fall(0,*k.get('b',(120,30,200))),fall(1,*k.get('e',(120,30,200)))])
    if 'mx' in k:ok[0]&=G['MA'][200][0]<k['mx']
    if 'cx' in k:ok[1]&=fall(0)
    pen=G['zero']+k['pen']/100 if 'pen' in k else None;return run(ok,pen,tb,te,k.get('kl',-4),k.get('kh',4),RR).mean(0)
if __name__=='__main__':
    NM=list(R_);JB=[(n,c) for n in NM for c in CELL]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,JB,chunksize=9))).reshape(len(NM),len(CELL),len(WS),4)
    np.save(HERE+'rob.npy',X);g=100*X[...,0]/12;b=g[0];A_=WY<2023;o=[]
    for i,n in enumerate(NM):d=g[i]-b;o.append((g[i].mean(),n,' '.join(f'{g[i][9*k:9*k+9].mean():+.2f}' for k in range(3)),g[i][:,A_].mean(),g[i][:,~A_].mean(),(d.mean(1)>0).sum(),np.sort(g[i],1)[:,:7].mean(),' '.join(f'{d[:,WY==y].mean():+.2f}' for y in range(2020,2026)),X[i][...,3].mean()))
    print('règle | % par mois | actuel, jumeau, plusieurs objectifs | 2020-22 | 2023-25 | cas gagnés sur 27 | 7 pires | attente max j | écart par année de départ')
    for r in [o[0]]+sorted(o[1:],key=lambda r:-r[0]):print(f'{r[1]:26s} {r[0]:+.2f} | {r[2]} | {r[3]:+.2f} | {r[4]:+.2f} | {r[5]:2d} | {r[6]:+.2f} | {r[8]:3.0f} | {r[7]}')
