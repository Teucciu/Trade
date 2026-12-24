# zone >= 80 % (et 75) posée puis laissée : résultat selon l'attente avant contact et le temps laissé pour remonter (5 min)
from lib import *;from concurrent.futures import ProcessPoolExecutor
def deepzone(C,mn):
    z=np.full(len(C),np.nan)
    for j in range(len(GR)-1,0,-1):
        a,b=C[:,j-1],C[:,j];k=(a<mn)&(b>=mn);z[k]=(GR[j-1]+(mn-a[k])/(b[k]-a[k])*(GR[j]-GR[j-1]))
    z[C[:,0]>=mn]=0;return z
def one(a):
    s,mn=a;t,o,x,C=load(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*38);t,o,C=t[k],o[k],C[k];d=deepzone(C,mn);k=np.isfinite(d);t,o,C,d=t[k],o[k],C[k],d[k]
    W,S,D,_=touch(O5,H5,L5,C5,np.searchsorted(T5,t),o*(1-d/100),12*168,12*24*30,G);return np.c_[t,np.full(len(t),mn),W/12,np.where(S<0,1e9,S/12),D,d]
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:A=np.vstack(list(e.map(one,[(s,m) for s in('BTC','ETH') for m in(75,80)])))
    for mn in(75,80):
        for nm,p in(('2020-23',A[:,0]<1704067200),('2024-26',A[:,0]>=1704067200)):
            print(f'\nzone {mn} % {nm} : ordre touché après… | remonté de +2 % net en 3 j / 7 j / 14 j / 30 j | baisse médiane avant la vente')
            q=p&(A[:,1]==mn)
            for a,b in((0,6),(6,12),(12,24),(24,48),(48,72),(72,168)):
                m=q&(A[:,2]>=a)&(A[:,2]<b);r=[100*(A[m,3]<=T).mean() for T in(72,168,336,720)];print(f'  {a:3d}-{b:3d} h n {m.sum():5d} ({100*m.sum()/q.sum():.0f} %) zone à -{A[m,5].mean():.1f} % |',' / '.join(f'{v:.1f}' for v in r),f'(± {196*se((A[m,3]<=72)*1.,A[m,0]):.1f})',f'| {np.median(A[m,4]):.1f} %')
