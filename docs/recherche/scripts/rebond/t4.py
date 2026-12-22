import pickle,sys,numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
from q11 import simz,X
from concurrent.futures import ProcessPoolExecutor
W=24*182;FG=np.arange(0,10.01,.25);OFF=len(X['BTC']['t'])
def lev(S,s,th,maxd=10):
    GR,P=S;Q=P[s];n=len(X[s]['t']);o=X[s]['open'];F=np.full((len(Q),len(FG)),np.nan)
    hi=np.searchsorted(GR,FG).clip(1,len(GR)-1);lo=hi-1;w=(FG-GR[lo])/(GR[hi]-GR[lo]);F=Q[:,lo]*(1-w)+Q[:,hi]*w;F[:,FG>maxd]=0
    ok=F>=th;k=ok.argmax(1);d=np.where(ok.any(1),FG[k],np.nan);return o*(1-d/100),d
def allw(lv,T0,T1=None,Tx=168,st=168,NP=3,gap=.02,g=.02):
    R=[]
    for s in X:
        x=X[s];k=np.searchsorted(x['t'],pd.Timestamp(T0).timestamp());n=np.searchsorted(x['t'],pd.Timestamp(T1).timestamp()) if T1 else len(x['t']);a=(x['open'],x['high'],x['low'],x['close'],lv[s]);R.append(np.array([simz(*a,q,q+W,NP,gap,0,Tx,g) for q in range(k,n-W+1,st)]))
    return R
def show(nm,lv,D_=None):
    t=''
    for T0 in('2020-07-01','2024-01-01'):
        R=allw(lv,T0);r=np.vstack(R);t+=f" | moy {r[:,0].mean():+5.0f} (B {R[0][:,0].mean():+5.0f} E {R[1][:,0].mean():+5.0f}) <0 {100*(r[:,0]<0).mean():2.0f}% p5 {np.quantile(r[:,0],.05):+6.0f} v {r[:,3].mean():3.0f}"
    for s in X:
        x=X[s];k=np.searchsorted(x['t'],pd.Timestamp('2024-01-01').timestamp());q=np.searchsorted(x['t'],pd.Timestamp('2026-12-01').timestamp());a=(x['open'],x['high'],x['low'],x['close'],lv[s]);z=simz(*a,q,len(x['t']),3,.02,0,168,.02);d=D_[s][k:] if D_ else np.array([np.nan]);t+=f" | {s} zone {100*np.isfinite(d).mean():.0f}% à -{np.nanmedian(d):.1f}% déc {z[0]:+.0f} v{z[3]:.0f}"
    print(f'{nm:18s}{t}',flush=True)
def load(f): return pickle.load(open(f,'rb'))
if __name__=='__main__':
    GR,S=load('data/t2_6.pkl');import q8
    for s in X: assert len(S['gbm',6][s])==len(X[s]['t'])
    M={k:S[k,6] for k in('lin8','lin','gbm')};M['moy']={s:(M['lin8'][s]+M['gbm'][s])/2 for s in X};M['moy3']={s:(M['lin8'][s]+M['gbm'][s]+M['lin'][s])/3 for s in X}
    import q12
    show('actuel (80, 24h)',q12.LV,{s:(1-q12.LV[s]/X[s]['open'])*100 for s in X})
    def go(a):
        m,th=a;L={s:lev((GR,M[m]),s,th) for s in X};return m,th,{s:L[s][0] for s in X},{s:L[s][1] for s in X}
    for m in('lin8','gbm','moy','moy3'):
        for th in(.68,.7,.72,.74,.76,.78,.8,.82):
            _,_,l,d=go((m,th));show(f'{m} {th}',l,d)
