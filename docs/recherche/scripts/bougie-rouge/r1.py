# ACHETER APRÈS UNE GROSSE BOUGIE ROUGE : +2 % net en 3 j, 7 j, 30 j, selon la durée, la taille, le volume ; contre la même bougie VERTE et contre n'importe quand
from base import *
D=np.load(H0+'r37/b.npz');T,O,H,L,C,V,P=[D[k] for k in 'TOHLCVP'];F2=.999**2;N=len(T)
@nb.njit(parallel=True)
def hold(O,H,k):   # barres jusqu'à la vente à +2 % net, achat à l'ouverture de la barre k ; -1 si jamais
    o=np.full(len(k),-1)
    for a in nb.prange(len(k)):
        t=O[k[a]]*1.02/F2
        for j in range(k[a]+1,len(H)):
            if H[j]>=t:o[a]=j-k[a];break
    return o
def candles(s,m):   # bougies de m barres de 5 min, alignées sur l'heure UTC
    g=T//(m*300);i=np.flatnonzero(np.diff(g,prepend=-1));e=np.append(i[1:],N)
    c=C[s,e-1];o=O[s,i];h=np.maximum.reduceat(H[s],i);l=np.minimum.reduceat(L[s],i);v=np.add.reduceat(np.nan_to_num(V[s]),i)
    return T[i],o,h,l,c,v,e   # e : barre d'achat (la suivante)
Y=lambda t:pd.to_datetime(t,unit='s').year.values
def ev(s,m):
    t,o,h,l,c,v,e=candles(s,m);r=c/o-1;w=max(30,int(7*288/m));av=pd.Series(abs(r)).rolling(w).mean().shift(1).values;mv=pd.Series(v).rolling(w).mean().shift(1).values;ok=(e<N-1)&(av>0)
    return dict(t=t[ok],r=r[ok],z=(r/av)[ok],v=(v/mv)[ok],e=e[ok],cl=((c-l)/np.maximum(h-l,1e-9))[ok],d=(l/o-1)[ok])
def cool(e,gap=288):   # un seul événement par jour
    o=[];last=-10**9
    for i,x in enumerate(e):
        if x-last>=gap:o.append(i);last=x
    return np.array(o,int)
def st(s,e):
    w=hold(O[s],H[s],e);end=N-e;f=lambda d:(np.mean(((w>=0)&(w<=d*288))[end>d*288])*100 if (end>d*288).any() else np.nan)
    return f(3),f(7),f(30),np.median(np.where(w<0,1e9,w))/12
if __name__=='__main__':
    for s,nm in enumerate(('BTC','ETH')):
        e=np.arange(0,N-1,36);print(f'\n{nm} : n\'importe quand : 3 j %.0f %%, 7 j %.0f %%, 30 j %.0f %%, attente médiane %.0f h'%st(s,e))
        for m,lab in((3,'15 min'),(12,'1 h'),(48,'4 h'),(288,'1 jour')):
            E=ev(s,m)
            for lo,hi in((2,4),(4,7),(7,99)):
                for vl in((0,99),(3,99)):
                    if vl[0] and m==3:continue
                    out=[]
                    for sg in(-1,1):
                        k=np.flatnonzero((E['z']*sg>=lo)&(E['z']*sg<hi)&(E['v']>=vl[0]));k=k[cool(E['e'][k])] if len(k) else k
                        if len(k)<15:out.append(f'n {len(k):4d} trop peu'.ljust(38));continue
                        q=st(s,E['e'][k]);A=Y(E['t'][k])<2023;q1=st(s,E['e'][k][A])[0] if A.sum()>9 else np.nan;q2=st(s,E['e'][k][~A])[0] if (~A).sum()>9 else np.nan
                        pm=np.nanmean(P[s,E['e'][k]])*100;out.append(f'n {len(k):4d} | {q[0]:3.0f} {q[1]:3.0f} {q[2]:3.0f} | {q[3]:3.0f} h | 20-22 {q1:3.0f}, 23-26 {q2:3.0f} | app {pm:3.0f}')
                    print(f'  {lab:7s} {lo}-{hi} fois la normale{" vol ×3+" if vl[0] else "        "} ROUGE {out[0]}   VERTE {out[1]}')
