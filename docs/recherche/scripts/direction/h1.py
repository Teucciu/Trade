# prévision courte : mesures en bougies 5 min (sans flux acheteurs, l'app ne l'a pas), une note toutes les 5 min, entrée 5 min plus tard ; horizons 30 min, 1 h, 2 h, 4 h
import sys,numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor;from sklearn.metrics import roc_auc_score as auc
W5=[1,2,3,6,9,12,18,24,36,48,72,144,288,576,2016];HB=[6,12,24,48]
def rd(s):
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);_,i=np.unique(a[:,0],return_index=True);a=a[i];d=pd.DataFrame(a[:,1:6],index=a[:,0].astype(np.int64),columns=list('ohlcv'));ix=np.arange(d.index[0],d.index[-1]+1,300);d=d.reindex(ix);d['c']=d.c.ffill()
    for k in 'ohl':d[k]=d[k].fillna(d.c)
    return d.fillna(0)
def feat(d):
    lc=np.log(d.c);r=lc.diff();pk=np.log(d.h/d.l)**2/(4*np.log(2));sd=lambda w:np.sqrt(pk.rolling(w).mean()+1e-12);s0=sd(2016);F={'s0':np.log(s0)}
    for w in W5:
        F[f'r{w}']=(lc-lc.shift(w))/(s0*np.sqrt(w));hi,lo=d.h.rolling(w).max(),d.l.rolling(w).min();F[f'p{w}']=(d.c-lo)/(hi-lo).replace(0,np.nan)
        if w in(3,12,48,288):F[f'v{w}']=np.log(sd(w)/s0);F[f'q{w}']=np.log((d.v.rolling(w).mean()+1e-9)/(d.v.rolling(2016).mean()+1e-9));F[f'e{w}']=(lc-lc.shift(w))/r.abs().rolling(w).sum().replace(0,np.nan) if w>1 else 0;F[f'sv{w}']=(np.sign(r)*d.v).rolling(w).sum()/d.v.rolling(w).sum()
        if w in(12,48,288,2016):F[f'vw{w}']=np.log(d.c/((d.c*d.v).rolling(w).sum()/d.v.rolling(w).sum()))/(s0*np.sqrt(w))
    return pd.DataFrame(F).astype(np.float32),s0
def make():
    D={s:rd(s) for s in('BTC','ETH')};ix=D['BTC'].index.intersection(D['ETH'].index);R={}
    F={s:feat(D[s].loc[ix]) for s in D};X=[];Y=[];
    for s,q in(('BTC','ETH'),('ETH','BTC')):
        x=F[s][0].join(F[q][0][[f'r{w}' for w in(1,2,3,6,12,24,48,288)]+['p12','p48','p288']].add_prefix('x_'));t=ix.values;h=(t//3600)%24;x['hs'],x['hc'],x['mn']=np.sin(h*np.pi/12),np.cos(h*np.pi/12),(t//300)%12;x['eth']=float(s=='ETH')
        lc=np.log(D[s].loc[ix].c);X.append(x.values.astype(np.float32));Y.append(np.column_stack([(lc.shift(-H-1)-lc.shift(-1)).values for H in HB]).astype(np.float32))
    np.savez('h1.npz',X=np.stack(X),Y=np.stack(Y),t=ix.values,cols=np.array(list(x.columns)))
def job(a):
    y0,j,sd=a;z=np.load('h1.npz',mmap_mode='r');t=z['t'];X,Y=z['X'],z['Y'][:,:,j];yr=pd.to_datetime(t,unit='s').year.values;tr=(t<pd.Timestamp(f'{y0}-01-01').timestamp()-6*3600)&(np.arange(len(t))>2100)&((t//300)%5==sd%5);te=(yr==y0)&((t//300)%3==0);xt=np.concatenate([X[0][tr],X[1][tr]]);yt=np.concatenate([Y[0][tr],Y[1][tr]]);ok=np.isfinite(yt);xt,yt=xt[ok],yt[ok];w=np.clip(np.abs(yt)/yt.std(),.1,3)
    m=lgb.LGBMClassifier(n_estimators=250,learning_rate=.04,num_leaves=16,min_child_samples=2000,subsample=.4,subsample_freq=1,colsample_bytree=.3,reg_lambda=100,n_jobs=1,verbose=-1,random_state=sd).fit(xt,(yt>0).astype(int),sample_weight=w);return y0,j,np.flatnonzero(te),np.stack([m.predict_proba(X[q][te])[:,1] for q in(0,1)])
if __name__=='__main__':
    if sys.argv[1]=='make':make();sys.exit()
    J=[(y,j,0) for j in map(int,sys.argv[1].split(',')) for y in range(2021,2027)]
    with ProcessPoolExecutor(4) as e:R=list(e.map(job,J))
    z=np.load('h1.npz');t=z['t'];P=np.full((2,len(t),4),np.nan,np.float32)
    for y,j,i,p in R:P[:,i,j]=p
    np.save(f'Ph-{sys.argv[1]}.npy',P);yr=pd.to_datetime(t,unit='s').year.values
    for j in map(int,sys.argv[1].split(',')):
        Y=z['Y'][:,:,j];r=f'{HB[j]*5} min'
        for m in(yr<2024,yr>=2024):
            p,y=[np.concatenate([a[q][m&np.isfinite(P[q,:,j])&np.isfinite(Y[q])] for q in(0,1)]) for a in(P[:,:,j],Y)];r+=f' | AUC {auc(y>0,p):.3f}'
            for q in(.1,.03,.01):lo,hi=np.quantile(p,[q,1-q]);u,d=p>=hi,p<=lo;r+=f' ; {100*q:.0f} % sûrs : hausse {100*(y[u]>0).mean():.1f} ({100*y[u].mean():+.3f}) baisse {100*(y[d]<0).mean():.1f} ({100*y[d].mean():+.3f})'
        print(r,flush=True)
