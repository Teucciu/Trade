from z1 import *
from concurrent.futures import ProcessPoolExecutor
def J(a): return a,(lambda r:(st(r[0]),r[1]))(go(**a[1]))
j=[(f'1er {a} suivants {b}',dict(th=a,th2=b,mode=1)) for a in(.79,.80,.81,.82,.83,.84,.86) for b in(.75,.78,.80,.82)]
if __name__=='__main__':
    with ProcessPoolExecutor(2) as ex:
        for a,(z,n) in ex.map(J,j): pr(a[0],z,n)
    for nm,k in(('v27',{}),('v28',dict(mode=1))):
        o=go(.80,**k)[0][:,0];print(nm,'dernières périodes de 6 mois (fin au jour −0,30,60..) :',' '.join(f'{o[N-1-q]-o[max(0,N-1-q-182)]:+.0f}' for q in range(0,400,30)))
