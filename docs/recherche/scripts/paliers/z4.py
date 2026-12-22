from z1 import *
from concurrent.futures import ProcessPoolExecutor
def perm(q):
    w=L[.75];o=A['o'];r=np.where(w>0,w/o,-1.);r=np.roll(r,q*12,axis=1);return st(go(.80,mode=1,lw=np.where(r>0,r*o,-1.))[0])
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        base=st(go(.80,.75,mode=1)[0]);pr('80 / 75',base,0);R=np.array(list(ex.map(perm,np.random.default_rng(5).integers(720,48000,200),chunksize=10)));pr('hasard médiane',np.median(R,0),0)
        for i,nm,sg in((0,'moy 2020+',1),(1,'perd 2020+',-1),(2,'p5 2020+',1),(4,'moy 2024+',1),(5,'perd 2024+',-1),(6,'p5 2024+',1)): print(nm,round(base[i]),'hasard fait mieux :',round(((R[:,i]*sg)>=base[i]*sg).mean(),3))
