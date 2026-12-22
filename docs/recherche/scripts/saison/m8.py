# Idées sur la zone elle-même : chance lissée sur les dernières heures (au même prix), modèles moyennés, accord avec l'autre crypto
from m2 import *
import m4z as m4
def smooth(P,n,mode='moy'):
    out={}
    for s in P:
        o=X[s]['open'];R=[];
        for k in range(n):
            q=np.roll(P[s],k,0);q[:k]=np.nan;ratio=np.roll(o,k)/o # le même prix vu depuis l'ouverture d'il y a k heures
            d=(1-(1-GR[None]/100)/ratio[:,None])*100;d=np.clip(d,0,GR[-1]);j=np.clip(np.searchsorted(GR,d),1,len(GR)-1);a=np.take_along_axis(q,j-1,1);b=np.take_along_axis(q,j,1);R.append(a+(b-a)*(d-GR[j-1])/(GR[j]-GR[j-1]))
        out[s]=np.mean(R,0) if mode=='moy' else np.min(R,0)
    return out
b=PS['F0t30'];av={s:np.mean([PS[n][s] for n in('F0','F0t30')],0) for s in b}
o={'app':b,'2 forêts':av,'lissé 3h':smooth(b,3),'lissé 6h':smooth(b,6),'lissé 12h':smooth(b,12),'min 3h':smooth(b,3,'min'),'min 6h':smooth(b,6,'min')}
T={s:X[s]['t'] for s in b};oth={'BTC':'ETH','ETH':'BTC'}
for w in(.15,.3):
    q={}
    for s in b: u=oth[s];i=np.clip(np.searchsorted(T[u],T[s]),0,len(T[u])-1);q[s]=(1-w)*b[s]+w*b[u][i][:,:1]
    o[f'autre crypto {w}']=q
PS.clear();PS.update(o);m4.PS=PS
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    src=open('m4z.py').read().split("if __name__=='__main__':")[1];import textwrap
    exec(textwrap.dedent(src).replace('ex.map(one','ex.map(m4.one'),{**globals(),**vars(m4),'PS':PS})
