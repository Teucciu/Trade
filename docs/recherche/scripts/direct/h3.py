# Cassure + volume en 4 h : réglages voisins, autres cryptos, sorties, argent (5 500 € par achat, frais 0,2 % aller-retour)
import json;from h1 import *
@__import__("numba").njit(cache=True)
def runb(o,h,l,c,sig,at,TX,tr,sl,tp):
    # une position à la fois ; sortie : TX bougies, stop suiveur tr×ATR, stop sl×ATR, objectif tp %
    n=len(o);E=[];i=0
    while i<n-2:
        if not sig[i]: i+=1;continue
        e=o[i+1];pk=e;a=at[i];x=0.;j=i+1
        while j<n:
            s=max(e-sl*a if sl>0 else 0.,pk-tr*a if tr>0 else 0.)
            if s>0 and l[j]<=s: x=min(s,o[j]);break
            if tp>0 and h[j]>=e*(1+tp/100): x=max(o[j],e*(1+tp/100));break
            pk=max(pk,h[j])
            if j-i>=TX: x=c[j];break
            j+=1
        if x==0: break
        E.append((i,j,(x/e*.998-1)*100));i=j
    return E
import numba as nb
def sig(b,N,vm,ma):
    vz=b.v/b.v.rolling(50).mean();H=b.h.shift(1).rolling(N).max();s=(b.c>H)&(vz>vm)
    if ma: s&=b.c>b.c.rolling(150).mean()
    s[:200]=False;return s.values,(b.h-b.l).rolling(14).mean().bfill().values
C=pd.Timestamp('2024-01-01').timestamp()
def ev(B,N,vm,ma,TX,tr=0.,sl=0.,tp=0.):
    R=[]
    for k,b in B.items():
        s,a=sig(b,N,vm,ma);t=b.t.values
        for i,j,r in runb(*[b[q].values for q in('o','h','l','c')],s,a,TX,float(tr),float(sl),float(tp)):
            R.append((k,t[i],r,(j-i)))
    return pd.DataFrame(R,columns=['s','t','r','d'])
def ln(R):
    o=''
    for z in(R.t<C,R.t>=C):
        q=R[z];g=q.groupby((q.t//604800)).r.sum();o+=f' | n {len(q):4d} gain {q.r.mean():+.2f}% gagn {100*(q.r>0).mean():.0f}% t {g.sum()/np.sqrt((g**2).sum()):+.1f}'
    return o
if __name__=='__main__':
    M={s:bars(load(s),48) for s in('BTC','ETH')};A={}
    for s in('BNB','SOL','XRP','ADA','DOGE','LTC','LINK','AVAX','DOT','TRX','BCH','ETC'): A[s]=pd.DataFrame(json.load(open(f'data/{s}4h.json')),columns=['t','o','h','l','c','v','tb'])
    print('BTC+ETH (2020-23 | 2024-26), net de frais');
    for N in(10,20,30,50,100): print(f'  sommet de {N:3d} bougies, volume ×1,5, 12 bougies',ln(ev(M,N,1.5,1,12)))
    for vm in(0,1,2,3): print(f'  sommet 50, volume ×{vm}',ln(ev(M,50,vm,1,12)))
    for TX in(4,6,18,24,42): print(f'  sommet 50, ×1,5, sortie {TX} bougies',ln(ev(M,50,1.5,1,TX)))
    for kw in(dict(tr=2),dict(tr=3),dict(tr=4),dict(sl=1.5),dict(tp=2),dict(tp=4),dict(tp=8,sl=3)): print(f'  sommet 50, ×1,5, max 42 bougies {kw}',ln(ev(M,50,1.5,1,42,**kw)))
    print('12 AUTRES CRYPTOS (jamais regardées pour cette règle)')
    for N,vm,TX in((50,1.5,4),(50,1.5,12),(50,1.5,24),(20,1.5,12),(50,3,12)): print(f'  sommet {N}, ×{vm}, {TX} bougies',ln(ev(A,N,vm,1,TX)))
    b=pd.concat([pd.DataFrame(dict(t=x.t,r=(x.c.shift(-12)/x.o-1)*100-.2)) for x in A.values()]);print('  achat n’importe quand, 12 bougies',ln(b.dropna()))
    print('  par année BTC+ETH :',ev(M,50,1.5,1,12).assign(y=lambda x:pd.to_datetime(x.t,unit='s').dt.year).groupby('y').r.agg(['count','mean','sum']).round(2).T.to_string())
