# solidité : seuils, achats ratés, une seule crypto, objectif après la réserve, écart jour par jour par blocs de 60 jours
import c1;from c1 import *;import time
@nb.njit
def solo(Z,q):
    Z=Z.copy();Z[1-q,:]=np.nan;return Z
TH=[78.,80.,82.,84.]
def ini():c1.D=prep(TH)
def w(a):
    ti,miss,use,r,x=a;T5,O,H,L,C,Z=c1.D;Zt=Z[ti] if use<0 else solo(Z[ti],use);o=[]
    for d in W_[::1]:
        i,j=np.searchsorted(T5,[d.timestamp(),(d+pd.DateOffset(years=1)).timestamp()]);o.append(sim(i,j,O,H,L,C,Zt,Zt,r,1,3,x,1,1,1.,12,miss).mean(0))
    return a,np.array(o)
if __name__=='__main__':
    t0=time.time();CF=[(0.,5.),(.3,5.),(.3,8.),(.5,5.),(.5,8.)];S=[(1,.25,-1),(0,.25,-1),(2,.25,-1),(3,.25,-1),(1,0.,-1),(1,.5,-1),(1,.25,0),(1,.25,1)]
    with ProcessPoolExecutor(4,initializer=ini) as e:R=dict(e.map(w,[(*s,*c) for s in S for c in CF],chunksize=2))
    f=lambda v:f'{v[A1,0].mean():+5.0f}/{v[A2,0].mean():+5.0f}/{np.sort(v[:,0])[:7].mean():+5.0f}'
    print('départs 2020-22 / 2024-25 / 7 pires'.ljust(34),' '.join(f'{("ALL IN" if r==0 else f"{100*r:.0f} % à -{x:.0f} %"):>18s}' for r,x in CF))
    for s in S:print(f'zone {TH[s[0]]:.0f} %, ratés {100*s[1]:.0f} %, {["BTC+ETH","BTC","ETH"][s[2]+1]}'.ljust(34),' '.join(f'{f(R[(*s,*c)]):>18s}' for c in CF))
    print('fin',round(time.time()-t0))
