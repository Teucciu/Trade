from bench import *
import sys
from concurrent.futures import ProcessPoolExecutor
Rr=pickle.load(open('data/r.pkl','rb'))
def tight(x,w,b,th):
    h,l=pd.Series(x['high']),pd.Series(x['low']); r=h.rolling(w*24).max()/l.rolling(w*24).min()-1
    return ~((r/r.rolling(b*24,min_periods=1000).median()).shift(1)<th).values
A80=lambda s:~(X[s]['app']<80)
F=lambda s:X[s]['F']
import warnings
FL={
'range 20 j/365 ≥1,15 (h)':(lambda s:tight(X[s],20,365,1.15),'2020-01-01',None),
'range 20 j/365 ≥1,15 (jour)':(lambda s:~(Rr[s]['r20']<1.15),'2020-01-01',None),
'range 20 j/365 ≥1 (jour)':(lambda s:~(Rr[s]['r20']<1.),'2020-01-01',None),
'range 20 j/180 ≥1 (h)':(lambda s:tight(X[s],20,180,1.),'2020-01-01',None),
'range 14 j/180 ≥1,15 (jour)':(lambda s:~(Rr[s]['r14']<1.15),'2020-01-01',None),
'range 14 j/180 ≥1 (jour)':(lambda s:~(Rr[s]['r14']<1.),'2020-01-01',None),
'Stage 2 (30 sem.)':(lambda s:(F(s).stL==2).values,'2020-01-01',None),
'Stage 1-2 (50 j)':(lambda s:F(s).stM.isin([1,2]).values,'2020-01-01',None),
'score app ≥80':(A80,'2024-07-01',None),
'80 + range 20/365 ≥1,15 (jour)':(lambda s:~(Rr[s]['r20']<1.15),'2024-07-01',A80),
'80 + range 14/180 ≥1,15 (jour)':(lambda s:~(Rr[s]['r14']<1.15),'2024-07-01',A80),
'80 + range 20/365 ≥1,15 (h)':(lambda s:tight(X[s],20,365,1.15),'2024-07-01',A80),
'80 + RSI 1D > 50':(lambda s:(F(s).rsid>50).values,'2024-07-01',A80),
'80 + CLV7 > 0,05':(lambda s:(F(s).clv7>.05).values,'2024-07-01',A80),
'80 + Stage 1-2 (50 j)':(lambda s:F(s).stM.isin([1,2]).values,'2024-07-01',A80),
'80 + Stage 1-2 (30 sem.)':(lambda s:F(s).stL.isin([1,2]).values,'2024-07-01',A80),
}
def stat(ok,T0,base,shift):
    out=[]
    for s in X:
        n=len(X[s]['t']); k=np.searchsorted(X[s]['t'],pd.Timestamp(T0).timestamp()); m=np.asarray(ok[s],bool).copy(); m[k:]=np.roll(m[k:],shift)
        if base: m=m&base(s)
        _,r,_=run(s,ok=m,T0=T0,step=168); out.append(r)
    r=np.vstack(out); return r[:,0].mean(),np.median(r[:,0]),(r[:,0]<0).mean()*100,r[:,1].mean(),np.quantile(r[:,0],.05)
def job(nm):
    f,T0,b=FL[nm]; ok={s:f(s) for s in X}; k=np.searchsorted(X['BTC']['t'],pd.Timestamp(T0).timestamp()); L=len(X['BTC']['t'])-k
    real=np.array(stat(ok,T0,b,0)); rng=np.random.default_rng(1); sh=rng.integers(30*24,L-30*24,300); R=np.array([stat(ok,T0,b,int(q)) for q in sh]); ba=stat({s:np.ones(len(X[s]['t']),bool) for s in X},T0,b,0)
    pv=[(R[:,0]>=real[0]).mean(),(R[:,1]>=real[1]).mean(),(R[:,2]<=real[2]).mean(),(R[:,3]>=real[3]).mean(),(R[:,4]>=real[4]).mean()]
    dens=np.mean([np.asarray(ok[s])[k:].mean() for s in X])
    return f"{nm:34s} actif {100*dens:3.0f}% | base {ba[0]:+5.0f} réel {real[0]:+5.0f} hasard méd {np.median(R[:,0]):+5.0f} p={pv[0]:.2f} | médiane {real[1]:+5.0f}/{np.median(R[:,1]):+5.0f} p={pv[1]:.2f} | <0 {real[2]:3.0f}%/{np.median(R[:,2]):3.0f}% p={pv[2]:.2f} | latP {real[3]:+6.0f}/{np.median(R[:,3]):+6.0f} p={pv[3]:.2f} | pire5% {real[4]:+6.0f}/{np.median(R[:,4]):+6.0f} p={pv[4]:.2f}"
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for l in ex.map(job,FL): print(l,flush=True)
