# Monter ou descendre d'abord (±1 %, ±2 %) : quelle famille de variables aide, hors échantillon (année par année)
import pickle,numpy as np,pandas as pd,lightgbm as lgb,sys;from sklearn.metrics import roc_auc_score as auc;from f import LV
from concurrent.futures import ProcessPoolExecutor
R=pickle.load(open('data/f.pkl','rb'));X=pd.concat([R[s]['F'] for s in R],ignore_index=True);t=np.concatenate([R[s]['t'] for s in R]);U=np.vstack([R[s]['U'] for s in R]);D=np.vstack([R[s]['D'] for s in R]);last=np.concatenate([R[s]['last'] for s in R])
FAM=dict(vol=['sg','v1','v6','v7d','v30'],elan=[c for c in X if c[0]=='r' and c[1:].isdigit()],flux=[c for c in X if c[:2]=='im' or c in('ntr','div60','div240','up5')],volume=[c for c in X if c[:2]=='vr'],sr=['sua','sda','cua','cda','sub','sdb','cub','cdb','va','vb','poc']+[c for c in X if c[:2] in('hi','lo','po') and c!='poc'],fibo=[c for c in X if c[:3]=='fib' or c[:2] in('fq','fd')],placebo=[c for c in X if c[:3]=='pla' or c[:2] in('fq','fd')],contexte=['ma20','ma50','ma200','vw24h','vw7d','hs','hc','we','eth']+[c for c in X if c[0]=='x'])
Y={k:(U[:,j]<D[:,j]).astype(int) for k,j in((1,3),(2,5))};OK={k:((U[:,j]<32000)|(D[:,j]<32000))&(U[:,j]!=D[:,j])&(last>864) for k,j in((1,3),(2,5))}
yr=lambda y:pd.Timestamp(f'{y}-01-01').timestamp()
def job(a):
    nm,fs,k,y=a;tr=np.where(OK[k]&(t<yr(y)-864*300))[0];te=np.where(OK[k]&(t>=yr(y))&(t<yr(y+1)))[0]
    m=lgb.LGBMClassifier(n_estimators=150,learning_rate=.03,num_leaves=8,min_child_samples=1500,subsample=.4,subsample_freq=1,colsample_bytree=.5,reg_lambda=50,verbose=-1,n_jobs=1).fit(X.iloc[tr][fs],Y[k][tr]);return nm,k,te,m.predict_proba(X.iloc[te][fs])[:,1]
if __name__=='__main__':
    al=[c for c in X if c[:3]!='pla'];S={**FAM,'tout':al,'tout sans flux':[c for c in al if c not in FAM['flux']]}
    P={}
    with ProcessPoolExecutor(4) as ex:
        for nm,k,te,p in ex.map(job,[(n,f,k,y) for n,f in S.items() for k in(1,2) for y in range(2022,2027)]): P.setdefault((nm,k),np.full(len(X),np.nan))[te]=p
    pickle.dump(P,open('data/g1.pkl','wb'))
    for k in(1,2):
        print(f'±{k} % : monte d’abord',round(100*Y[k][OK[k]&(t>yr(2022))].mean(),1),'%')
        for nm in S:
            p=P[nm,k];o=~np.isnan(p);A=[auc(Y[k][o&(t>=yr(y))&(t<yr(y+1))],p[o&(t>=yr(y))&(t<yr(y+1))]) for y in range(2022,2027)];q=pd.qcut(pd.Series(p[o]),20,labels=False,duplicates='drop').values;z=Y[k][o]
            print(f'  {nm:15s} AUC {auc(z,p[o]):.3f} |',' '.join(f'{a:.3f}' for a in A),f'| 5 % plus bas {100*z[q==0].mean():.0f}% 5 % plus hauts {100*z[q==q.max()].mean():.0f}%',flush=True)
