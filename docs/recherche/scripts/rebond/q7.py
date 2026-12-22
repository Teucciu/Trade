import sys,os; os.environ['OMP_NUM_THREADS']='1'
import q5; from q5 import *
import q6; from q6 import X,run,table,mk,P,A80,N9,pickle
from concurrent.futures import ProcessPoolExecutor
FULL=list(range(11))
def job(a):
    nm,cols,extra,tp,T,C=a
    f0=getattr(q5,'_fx0',q5.fx); q5._fx0=f0
    def fx(Q,d):
        Z=f0(Q,d)[:,cols]
        if extra: Z=np.c_[Z,Q[extra].values.astype(float)]
        return Z
    q5.fx=fx; q5.N[:]=[f'f{i}' for i in range(len(cols)+len(extra))]
    for s in D:
        x=X[s]; F=x['F']; q5.Bq[s]['ra']=np.log(np.clip(np.nan_to_num(x['ra'],nan=1.),.2,5)); q5.Bq[s]['s12']=F.stM.isin([1,2]).values; q5.Bq[s]['pts']=P(x)
    A,M=q5.wf(tp,T); S=q5.series(M); r=[]
    B=A[A.p.notna()]; auc=roc_auc_score(B.y,B.p)
    for mode,th in [(m,t) for m in('zone','union') for t in(.78,.8,.82,.85,.88)]:
        o=[]
        for T0 in('2020-07-01','2024-07-01'):
            G=N9 if T0[:4]=='2020' else A80; z=mk((lambda x:(P(x)>=2)&G(x)) if mode=='union' else None,S,th,mode); R=[run(s,T0=T0,**z(X[s])) for s in X]; q=np.concatenate([v[1][:,0] for v in R]); o.append(f'{q.mean():+5.0f} {100*(q<0).mean():3.0f}% {np.quantile(q,.05):+6.0f} v{np.concatenate([v[1][:,3] for v in R]).mean():3.0f} c{sum(v[2][0] for v in R):+7.0f}')
        r.append(f'   {mode:5s} {th}: '+'  ||  '.join(o))
    return f'{nm} AUC {auc:.3f}\n'+'\n'.join(r)
if __name__=='__main__':
    J=[('complet 1.5%/48h',FULL,[],.015,48,1),('complet 2%/72h',FULL,[],.02,72,1),('complet 2%/48h',FULL,[],.02,48,1),
       ('réduit (prof, écart, vol24, volj, ratio)',[0,1,2,3,4],[],.02,72,1),('réduit + volume, RSI j, clv7',[0,1,2,3,4,6,8,9],[],.02,72,1),('complet + amplitude + stage 50j',FULL,['ra','s12'],.02,72,1),('complet + nb confirmations',FULL,['pts'],.02,72,1)]
    print('seuil : 2020-07+ (moy, <0, pire5%, ventes, continu) || 2024-07+')
    with ProcessPoolExecutor(4) as ex:
        for l in ex.map(job,J): print(l,flush=True)
