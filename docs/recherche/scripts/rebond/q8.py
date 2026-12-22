# Modèle final (8 variables) : test du hasard (décalage), par actif et par année, export des coefficients walk-forward
import sys,os,json; os.environ['OMP_NUM_THREADS']='1'
import q5; from q5 import *
from q6 import X,run,mk,P,A80,N9
from concurrent.futures import ProcessPoolExecutor
COLS=[0,1,2,3,4,6,8,9]; FX0=q5.fx
def setup():
    q5.fx=lambda Q,d:FX0(Q,d)[:,COLS]; q5.N[:]=[f'f{i}' for i in range(8)]
setup()
def one(a):
    Z,T0,q=a; o=[]
    for s in X:
        v=Z[s]; k=np.searchsorted(X[s]['t'],pd.Timestamp(T0).timestamp()); ok=v['ok'].copy(); s1=v['s1'].copy()
        if q: ok[k:]=np.roll(ok[k:],q); s1[k:]=np.roll(s1[k:],q)
        o.append(run(s,ok=ok,s1=s1,T0=T0,step=168)[1])
    r=np.vstack(o)[:,0]; return r.mean(),(r<0).mean()*100,np.quantile(r,.05)
if __name__=='__main__':
    A,M=q5.wf(.02,72); S=q5.series(M); B=A[A.p.notna()]; print('AUC',round(roc_auc_score(B.y,B.p),3))
    for lo,hi in((0,.5),(.5,.6),(.6,.7),(.7,.75),(.75,.8),(.8,.85),(.85,.9),(.9,1)):
        q=B[(B.p>=lo)&(B.p<hi)]; z=q[q.t>1719792000]; print(f'  {lo:.2f}-{hi:.2f} n {len(q):6d} réel {100*q.y.mean():.0f}% gain {100*q.r.mean():+.2f}% | depuis 07/2024 n {len(z)} réel {100*z.y.mean():.0f}% gain {100*z.r.mean():+.2f}%')
    f=mk(None,S,.8,'zone'); Z={s:f(X[s]) for s in X}
    rng=np.random.default_rng(3)
    for T0 in('2020-07-01','2024-07-01'):
        for s in X:
            r=run(s,T0=T0,**Z[s]); g=r[1]; print(T0,s,f'moy {g[:,0].mean():+.0f} <0 {100*(g[:,0]<0).mean():.0f}% nulles {100*(g[:,3]==0).mean():.0f}% pire {g[:,0].min():+.0f} continu {r[2][0]:+.0f} ventes {r[2][3]:.0f}')
        L=len(X['BTC']['t'])-np.searchsorted(X['BTC']['t'],pd.Timestamp(T0).timestamp())
        with ProcessPoolExecutor(4) as ex: R=np.array(list(ex.map(one,[(Z,T0,0)]+[(Z,T0,int(q)) for q in rng.integers(720,L-720,200)],chunksize=10)))
        a,h=R[0],R[1:]; print(f'  hasard : moy {a[0]:+.0f} vs {np.median(h[:,0]):+.0f} (p={(h[:,0]>=a[0]).mean():.3f}) | <0 {a[1]:.0f}% vs {np.median(h[:,1]):.0f}% (p={(h[:,1]<=a[1]).mean():.3f}) | pire5% {a[2]:+.0f} vs {np.median(h[:,2]):+.0f} (p={(h[:,2]>=a[2]).mean():.3f})')
    for s in X:
        t=X[s]['t']
        for y in range(2020,2027):
            m=(t>=pd.Timestamp(f'{y}-01-01').timestamp())&(t<pd.Timestamp(f'{y+1}-01-01').timestamp()); ok=S[s][m]>=.8; print(s,y,f'zone {100*ok.any(1).mean():.0f}% ; dès le prix actuel {100*ok[:,0].mean():.0f}%',end=' | ')
        print()
    W=[dict(**{'from':int(a)},w=[round(float(v),4) for v in np.r_[m.intercept_,m.coef_[0]]]) for a,m in M]; m=q5.fit(A); W.append(dict(final=1,w=[round(float(v),4) for v in np.r_[m.intercept_,m.coef_[0]]])); json.dump(W,open('data/coef.json','w'))
    for w in W: print(w)
    # vecteur de contrôle pour l'app
    i=len(X['BTC']['t'])-500
    print('contrôle',int(X['BTC']['t'][i]),X['BTC']['open'][i],S['BTC'][i].round(4).tolist(),q5.Bq['BTC'].iloc[i].to_dict())
