# Suivi de position : P(toucher +u % avant −d %, en 72 h) et P(toucher +u % en 24 h) ; petite logistique contre arbres, année par année
import os;os.environ['OMP_NUM_THREADS']='1'
import pickle,numpy as np,pandas as pd,lightgbm as lgb;from f import LV;from sklearn.metrics import roc_auc_score as auc,brier_score_loss as bs;from sklearn.linear_model import LogisticRegression;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline
from concurrent.futures import ProcessPoolExecutor
R=pickle.load(open('data/f.pkl','rb'));rng=np.random.default_rng(3)
def mk(kind):
    A=[]
    for s in R:
        q=R[s];ix=np.arange(0,len(q['t']),6);ix=ix[q['last'][ix]>864];U,D=q['U'][ix].astype(int),q['D'][ix].astype(int);F=q['F'].iloc[ix].reset_index(drop=True)
        for rep in range(3):
            a=rng.integers(0,len(LV),len(ix));b=rng.integers(1,len(LV),len(ix));k=np.arange(len(ix));x=F.copy();x['u']=LV[a];x['d']=LV[b];u,d=U[k,a],D[k,b];x['t']=q['t'][ix]
            if kind=='avant': x['y']=(u<d)*1
            else: x['y']=(u<(288 if rep<2 else 864))*1;x['T']=24. if rep<2 else 72.
            A.append(x)
    A=pd.concat(A,ignore_index=True);sg=np.exp(A.sg)*(A['T'] if kind!='avant' else 72)**.5;A['zu']=np.log(A.u/sg);A['zu2']=A.zu**2;A['z3']=A.u/sg
    if kind=='avant': A['zd']=np.log(A.d/sg);A['zd2']=A.zd**2;A['zd3']=A.d/sg;A['ud']=np.log(A.d/A.u);A['x1']=A.zu*A.zd
    return A
SM=['zu','zu2','z3','v1','v6','v7d','v30','vr60','vr1440','r60','r240','r1440','r4320','r10080','po7d','po30d','vw24h','ma200','hs','hc','we','eth'];AV=['zd','zd2','zd3','ud','x1']
def job(a):
    kind,y=a;A=mk(kind);Y=lambda y:pd.Timestamp(f'{y}-01-01').timestamp();tr=A[A.t<Y(y)-864*300];te=A[(A.t>=Y(y))&(A.t<Y(y+1))];f=SM+(AV if kind=='avant' else ['T']);allf=[c for c in A if c not in('t','y') and c[:3]!='pla'];core=[c for c in f if c[0]=='z' or c in('ud','x1','T')]
    P={}
    for n,g in(('distance+agitation',core),('petite',f)): P[n]=make_pipeline(StandardScaler(),LogisticRegression(C=.01,max_iter=400)).fit(tr[g],tr.y).predict_proba(te[g])[:,1]
    P['arbres']=lgb.LGBMClassifier(n_estimators=250,learning_rate=.04,num_leaves=16,min_child_samples=600,colsample_bytree=.4,subsample=.5,subsample_freq=1,reg_lambda=30,verbose=-1,n_jobs=1).fit(tr[allf],tr.y).predict_proba(te[allf])[:,1]
    return kind,y,te[['t','y','u','d','sg']].assign(**P)
if __name__=='__main__':
    with ProcessPoolExecutor(2) as ex: O=list(ex.map(job,[(k,y) for k in('avant','touche') for y in range(2022,2027)]))
    for k in('avant','touche'):
        Q=pd.concat([o[2] for o in O if o[0]==k]);z=Q.t>1.704e9;print(k,len(Q))
        for n in('distance+agitation','petite','arbres'):
            print(f'  {n:20s} AUC {auc(Q.y[~z],Q[n][~z]):.4f} {auc(Q.y[z],Q[n][z]):.4f} brier {bs(Q.y[~z],Q[n][~z]):.4f} {bs(Q.y[z],Q[n][z]):.4f} |',' '.join(f'{100*g[n].mean():.0f}→{100*g.y.mean():.0f}' for _,g in Q[z].groupby((Q[z][n]*10).astype(int).clip(0,9))))
        if k=='avant': Q['f']=Q.d/(Q.u+Q.d);print('  formule d/(u+d)      brier',round(bs(Q.y[~z],Q.f[~z]),4),round(bs(Q.y[z],Q.f[z]),4))
