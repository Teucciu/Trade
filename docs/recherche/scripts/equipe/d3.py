import sys;exec(open('d1.py').read().split("def fit(a)")[0])
from concurrent.futures import ProcessPoolExecutor
ALL=SC+GR;COL={'tout prix+volume':ALL}
def tr_(cols,cut,seeds=3,trees=200,leaves=4,lr=.04,cs=.4):
    y=D.Y1.values;ok=np.isin(y,(1,-1));y=(y==1).astype(int);tr=np.flatnonzero(ok&(t<cut-80*3600)&((t//3600)%5==0));X=D[cols].values.astype(np.float32);ms=[lgb.LGBMClassifier(n_estimators=trees,learning_rate=lr,num_leaves=leaves,min_child_samples=max(150,len(tr)//80),subsample=.5,subsample_freq=1,colsample_bytree=cs,reg_lambda=50,n_jobs=1,verbose=-1,random_state=30+s).fit(X[tr],y[tr]) for s in range(seeds)];return ms,X
def imp(y0):
    ms,X=tr_(ALL+['eth'],pd.Timestamp(f'{y0}-01-01').timestamp());return np.mean([m.booster_.feature_importance('gain') for m in ms],0)
def one(a):   # seuil fixe : 93e centile des 12 derniers mois d'apprentissage, par crypto
    nm,cols,y0,kw=a;cut=pd.Timestamp(f'{y0}-01-01').timestamp();ms,X=tr_(cols+['eth'],cut,**kw);P=np.mean([m.predict_proba(X)[:,1] for m in ms],0);te=np.flatnonzero(yr==y0);o=np.zeros(len(te))
    for e in(0,1):
        k=(D.eth.values==e)&(t<cut-80*3600)&(t>=cut-365*86400);q=np.quantile(P[k],[.93,.98,.07]);j=D.eth.values[te]==e;p=P[te][j];o[j]=np.where(p>=q[1],2,np.where(p>=q[0],1,np.where(p<=q[2],-1,0)))
    return nm,te,o,P[te]
if __name__=='__main__':
    with ProcessPoolExecutor(4) as e:
        I2=np.array(list(e.map(imp,(2020,2022,2024,2026))));I2=I2/I2.sum(1,keepdims=True);o=np.argsort(-I2.mean(0));nm=np.array(ALL+['eth']);print('ce qui compte :',' '.join(f'{nm[i]} {100*I2.mean(0)[i]:.0f}' for i in o[:24]))
        early=np.argsort(-I2[0]);top=[x for x in nm[early] if x!='eth']   # choisi sur le passé d'avant 2020 seulement
        V={'tout':(ALL,{}),'15 premières':(top[:15],{}),'8 premières':(top[:8],{}),'15, 80 arbres':(top[:15],dict(trees=80,lr=.08)),'tout, 80 arbres':(ALL,dict(trees=80,lr=.08)),'tout, 8 feuilles':(ALL,dict(leaves=8,trees=100,lr=.04))}
        R=list(e.map(one,[(k,c,y,kw) for k,(c,kw) in V.items() for y in range(2020,2027)]))
    B=pd.read_pickle('d1.pkl');ok=np.isin(D.Y1,(1,-1));y=(D.Y1==1).values
    for k in V:
        S=np.zeros(len(D))
        for n,te,o,p in R:
            if n==k:S[te]=o
        f=lambda m:f'{100*y[m&ok].mean():.0f} % (base {100*y[ok&bb].mean():.0f}, n {int((m&ok).sum())})'
        r=f'{k:18s}'
        for lb,bb in(('20-23',(yr>=2020)&(yr<2024)),('24-26',yr>=2024)):r+=f' | {lb} hauts {f(bb&(S>=1))} très hauts {f(bb&(S==2))} bas {f(bb&(S==-1))}'
        print(r,'|',' '.join(f'{100*(y[(yr==q)&(S>=1)&ok].mean()-y[(yr==q)&ok].mean()):+.0f}' for q in range(2020,2027)))
    top7=S>=1;print('au signal, en moyenne :',{c:(round(float(D[c][top7&(yr>=2020)].mean()),2),round(float(D[c][(yr>=2020)].mean()),2)) for c in top[:12]})
