from z1 import *
from concurrent.futures import ProcessPoolExecutor
def J(a): return a,(lambda r:(st(r[0]),r[1]))(go(**a[1]))
j=[]
for th in(.77,.79,.80,.81,.82,.84): j+=[(f'app {th}',dict(th=th)),(f'suivants dans la zone {th}',dict(th=th,mode=1))]
for t2 in(.70,.73,.75,.77,.78,.79,.81,.82,.83,.84,.86): j.append((f'1er 80, suivants {t2}',dict(th=.80,th2=t2,mode=1)))
for g in(.01,.03,.04,.06): j.append((f'80, zone, écart {g}',dict(th=.80,mode=1,gap=g)))
for K in(2,4,5): j.append((f'80, zone, {K} paliers',dict(th=.80,mode=1,K=K)))
for x in(.002,.005,.01,.015): j+=[(f'zone {h} + remontée {x} au 1er',dict(th=h,mode=1,trail=x)) for h in(.80,.82)]
for G in(.01,.015,.025,.03,.04): j.append((f'80, zone, vente {G}',dict(th=.80,mode=1,G=G)))
def perm(q):
    w=L[.80].copy();o=A['o'];r=np.where(w>0,w/o,-1.);r=np.roll(r,q*12,axis=1);return st(go(.80,mode=1,lw=np.where(r>0,r*o,-1.))[0])
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for a,(z,n) in ex.map(J,j): pr(a[0],z,n)
        base=st(go(.80,mode=1)[0]);R=np.array(list(ex.map(perm,np.random.default_rng(3).integers(720,48000,200),chunksize=10)))
        print('hasard (suivants dans une zone décalée dans le temps), 200 tirages');pr('  médiane',np.median(R,0),0)
        for i,nm,sg in((0,'moy 2020+',1),(1,'perd 2020+',-1),(2,'p5 2020+',1),(3,'creux',-1),(4,'moy 2024+',1),(5,'perd 2024+',-1),(6,'p5 2024+',1)): print('  ',nm,round(base[i]),'fait mieux :',round(((R[:,i]*sg)>=base[i]*sg).mean(),3))
    a,b=go(.80)[0][:,0],go(.80,mode=1)[0][:,0];T0=pd.Timestamp('2020-07-01')
    for y in range(2020,2027): m=[i for i in range(N) if (T0+pd.Timedelta(days=i)).year==y];f=lambda v:(v[m[-1]]-v[m[0]],min(v[m]-np.maximum.accumulate(v)[m]));print(y,'app %+.0f (creux %.0f)'%f(a),'| suivants dans la zone %+.0f (creux %.0f)'%f(b))
