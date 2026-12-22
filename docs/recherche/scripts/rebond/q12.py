import q11; from q11 import *
from concurrent.futures import ProcessPoolExecutor
Y=('2020','2021','2022','2023','2024','2025')
def res(lv,T0,Tx,mode=0,st=168):
    R={}
    for s in X:
        x=X[s];k=np.searchsorted(x['t'],pd.Timestamp(T0).timestamp());n=len(x['t']);R[s]=(x['t'][np.arange(k,n-W+1,st)],np.array([simz(x['open'],x['high'],x['low'],x['close'],lv[s],q,q+W,3,.02,mode,Tx,.02) for q in range(k,n-W+1,st)]))
    return R
def job(Tx):
    a=[]
    for T0 in('2020-07-01','2024-07-01'):
        R=res(LV,T0,Tx);r=np.vstack([v[1] for v in R.values()]);t=np.concatenate([v[0] for v in R.values()])
        a.append(f"moy {r[:,0].mean():+5.0f} (B {R['BTC'][1][:,0].mean():+5.0f} E {R['ETH'][1][:,0].mean():+5.0f}) <0 {100*(r[:,0]<0).mean():2.0f}% p5 {np.quantile(r[:,0],.05):+6.0f} pire {r[:,0].min():+6.0f} lat {r[:,1].mean():+5.0f}")
        if T0[:4]=='2020': y=' '.join(f"{int(q)}:{r[(t>=pd.Timestamp(q+'-01-01').timestamp())&(t<pd.Timestamp(str(int(q)+1)+'-01-01').timestamp()),0].mean():+.0f}" for q in Y)
    return f'sortie {Tx/24 if Tx else 0:4.1f} j | '+' | '.join(a)+' | '+y
def perm(a):
    q,T0,Tx=a;lv={}
    for s in X:
        k=np.searchsorted(X[s]['t'],pd.Timestamp(T0).timestamp());e=LV[s]/X[s]['open'];e=e.copy();e[k:]=np.roll(e[k:],q);lv[s]=e*X[s]['open']
    r=np.vstack([v[1] for v in res(lv,T0,Tx).values()])[:,0];return r.mean(),(r<0).mean()*100,np.quantile(r,.05)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for l in ex.map(job,[0,72,96,120,144,168,192,240,288,336]): print(l,flush=True)
        # la sortie seule, sans zone : achat à −2 % sous le plus haut 24 h
        lv0={s:X[s]['hi']*.98 for s in X}
        for Tx in(0,168):
            for T0 in('2020-07-01','2024-07-01'):
                r=np.vstack([v[1] for v in res(lv0,T0,Tx).values()])[:,0];print(f'classique sortie {Tx//24} j {T0[:4]} moy {r.mean():+.0f} <0 {100*(r<0).mean():.0f}% p5 {np.quantile(r,.05):+.0f}')
        rng=np.random.default_rng(5);L=len(X['BTC']['t'])
        for T0 in('2020-07-01','2024-07-01'):
            m=L-np.searchsorted(X['BTC']['t'],pd.Timestamp(T0).timestamp());R=np.array(list(ex.map(perm,[(0,T0,168)]+[(int(q),T0,168) for q in rng.integers(720,m-720,200)],chunksize=10)));a,h=R[0],R[1:]
            print(f'hasard {T0[:4]} : moy {a[0]:+.0f} vs {np.median(h[:,0]):+.0f} p={(h[:,0]>=a[0]).mean():.3f} | <0 {a[1]:.0f}% vs {np.median(h[:,1]):.0f}% p={(h[:,1]<=a[1]).mean():.3f} | p5 {a[2]:+.0f} vs {np.median(h[:,2]):+.0f} p={(h[:,2]>=a[2]).mean():.3f}')
        # avant 2020 : modèle de janvier 2020 appliqué à 2018-2019 (appris dessus, donc indicatif)
