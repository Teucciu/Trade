# règle de chute par crypto : durée du plus bas, calme exigé, exception au-dessus de la moyenne
from g0 import *;import g0
def J(c):
    m=[]
    for q in(0,1):sp,ca,ex=c[q];x=np.ones(len(G['zero']),bool) if ca==0 else G['age'][sp][q]>=12*ca;x=x|(G['MA'][ex][q]>1) if ex else x;m.append(x)
    return run(np.stack(m))
B0=(120,30,200);V=[(s,c,e) for s in(72,120,168,240) for c in(12,24,30,36,48,72) for e in(200,0)]+[(120,0,0)]
CF=[(B0,B0)]+[(v,B0) for v in V if v!=B0]+[(B0,v) for v in V if v!=B0]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,CF,chunksize=2)))
    nm=[f'{"BTC" if b==B0 and a!=B0 else "ETH" if a==B0 and b!=B0 else "app"} {(a if a!=B0 else b)}' for a,b in CF];np.save(HERE+'a1.npy',X)
    nb_=len(V);print('BTC modifié');table(nm[:nb_],X[:nb_],top=14);print('\nETH modifié');idx=[0]+list(range(nb_,len(CF)));table([nm[i] for i in idx],X[idx],top=14)
