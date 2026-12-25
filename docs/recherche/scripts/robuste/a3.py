# « ne pas acheter quand… » : chaque mesure du jour, rang sur les 2 dernières années, bloque le haut ou le bas ; témoins = même mesure décalée
import pickle
from g0 import *;import g0,dat
import sys
Q={}
def feats():
    b,e=dat.onchain('btc'),dat.onchain('eth');m,r=dat.macro();st=dat.stable();F={}
    for k in b:
        for c in b[k]:F[f'{k}.{c}']=(b[k][c],e[k][c] if c in e[k] else b[k][c],48)
    for n,d,l in(('bourse',m,38),('taux',r,38),('stable',st,48)):
        for c in d:F[f'{n}.{c}']=(d[c],d[c],l)
    return F
def rk(x):return x.rolling(730,min_periods=300).rank(pct=True)
def J(a):
    n,side,q,sh=a
    if not Q:
        T5=n1.D[0]
        for k,(x,y,l) in feats().items():Q[k]=(rk(x),rk(y),l)
    if n=='app':return run(G['base'])
    T5=n1.D[0];x,y,l=Q[n];v=np.stack([dat.at(s.to_frame(),T5-sh*86400,l)[:,0] for s in(x,y)]);bad=(v>1-q) if side=='haut' else (v<q)
    return run(G['base']&~bad,runs=RUNS[::3])
if __name__=='__main__':
    F=list(feats());CF=[('app','',0,0)]+[(n,s,q,0) for n in F for s in('haut','bas') for q in(.15,)]
    print(len(CF))
    with ProcessPoolExecutor(4,initializer=ini7) as e:
        X=list(e.map(J,CF,chunksize=3));X[0]=X[0][::3];X=np.array(X)
        table([' '.join(map(str,c)) for c in CF],X,top=16);np.save(HERE+'a3.npy',X);pickle.dump(CF,open(HERE+'a3.pkl','wb'))
