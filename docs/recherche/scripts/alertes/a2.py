# quand regarder l'app ? toutes les heures possibles, 1, 2, 3 et 4 regards par jour ; 6 modèles ; ordre et vente seulement changés au regard
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,itertools,warnings;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(0.,.0,0),(-.5,0.,1),(.5,.3,2)]
H4=list(range(0,24,2))
SETS=[(h,) for h in range(24)]+[c for c in itertools.combinations(range(0,24,2),2)]+[c for c in itertools.combinations(range(1,24,3),3)]+[(8,12,16,20,0),(7,11,15,19,23),(6,10,14,18,22),tuple(range(7,24)),tuple(range(24))]
def job(a):
    md,hs=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    m=np.zeros(24,np.bool_);m[list(hs)]=1;k=G['ZX'],G['lk'];G['ZX']=G[md];G['lk']=[n2.looks(T5,G['loc'],m,s,.0) for s in range(3)]
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));r=run(ok,runs=RN);G['ZX'],G['lk']=k;return r
import n2
if __name__=='__main__':
    J=[(m,s) for m in MD for s in SETS]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,J,chunksize=12))).reshape(6,len(SETS),3,len(WS),4)
    np.save('a2.npy',X);g=100*X[...,0].mean(2)/12;full=g[:,-1:];A=WY<2023
    o=lambda i:f'{g[:,i].mean():+.2f} (20-22 {g[:,i][:,A].mean():+.2f}, 23-25 {g[:,i][:,~A].mean():+.2f}) par modèle '+' '.join(f'{x:+.2f}' for x in g[:,i].mean(1))
    for i in range(len(SETS)-5,len(SETS)):print(len(SETS[i]),'regards',SETS[i],o(i))
    print('\n1 regard, heure de Paris');[print(f'{h:2d} h {o(h)}') for h in range(24)]
    for n in(2,3):
        ix=[i for i,s in enumerate(SETS) if len(s)==n];v=g[:,ix].mean(0);a=v[:,A].mean(1);b=v[:,~A].mean(1);print(f'\n{n} regards : moyenne {v.mean():+.2f}, corrélation 20-22 / 23-25 {np.corrcoef(a,b)[0,1]:.2f}')
        for j in np.argsort(-v.mean(1))[:6]:print('  mieux',SETS[ix[j]],o(ix[j]))
        for j in np.argsort(v.mean(1))[:4]:print('  pire ',SETS[ix[j]],o(ix[j]))
