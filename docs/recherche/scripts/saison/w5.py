# À l'instant où le prix touche un niveau : les 5 minutes d'avant ajoutent-elles quelque chose à la chance ? Achat à la clôture de la bougie 5 min du contact.
from w0 import *;import lightgbm as lgb,numba as nb
@nb.njit(cache=True)
def first(L,i0,l,n): 
    o=np.full(len(L),-1)
    for a in range(len(L)):
        for j in range(i0[a],min(n,i0[a]+72)):
            if l[j]<=L[a]: o[a]=j;break
    return o
@nb.njit(cache=True)
def hit(e,j0,h,T,U):
    o=np.full(len(e),np.nan)
    for a in range(len(e)):
        if j0[a]<0 or j0[a]+T+1>=len(h): continue
        o[a]=0
        for j in range(j0[a]+1,j0[a]+T+1):
            if h[j]>=e[a]*U: o[a]=1;break
    return o
W=pd.read_pickle(R16+'W.pkl');W['q']=pd.read_pickle(R16+'w1.pkl')['saison+agit+8'];W=W[W.t>=1.5779e9];R=[]
for s in('BTC','ETH'):
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);m=pd.DataFrame(a,columns=['t','o','h','l','c','v','tb','nt']);m['t']=m.t.astype(int);m=m.drop_duplicates('t').sort_values('t').reset_index(drop=True);t5=m.t.values
    w=W[(W.sy==s)&W.q.notna()].copy();i0=np.searchsorted(t5,w.t.values);op=m.o.values[np.minimum(i0,len(m)-1)];L=op*(1-w.d.values/100);j=first(L,i0,m.l.values,len(m));k=(j>=0);w=w[k];j=j[k];L=L[k]
    e=m.c.values[j];w['y5']=hit(e,j,m.h.values,864,1.02/.998001);w['yL']=hit(L,j,m.h.values,864,1.02/.998001);lc=np.log(m.c);r=lc.diff();rs=np.sqrt((r**2).rolling(2016).mean());vm=m.v.rolling(2016).mean();q={}
    for n in(1,3,12,36): q[f'r{n}']=(lc-lc.shift(n))/rs/np.sqrt(n);q[f'v{n}']=np.log(m.v.rolling(n).mean()/vm);q[f'im{n}']=(2*m.tb-m.v).rolling(n).sum()/m.v.rolling(n).sum()
    q['clv']=((m.c-m.l)/(m.h-m.l)).fillna(.5);q['ts']=np.log((m.v/m.nt.clip(lower=1)).rolling(3).mean()/(m.v/m.nt.clip(lower=1)).rolling(2016).mean());q['new6h']=m.l.rolling(72).min()/m.c-1;q['nup']=(r>0).rolling(12).sum()
    q=pd.DataFrame(q);x=q.iloc[j].reset_index(drop=True);w=pd.concat([w.reset_index(drop=True),x],axis=1);w['wait']=(j-i0[k])/12.;w['gap']=np.log(e/L)*100;w['s']=s;R.append(w)
R=pd.concat(R,ignore_index=True);R=R[R.y5.notna()];f=list(q.columns)+['wait','gap','d'];z=np.log(R.q/(1-R.q)).values;tr0=(R.t<1.704e9).values;Y=R.y5.values;wk=(R.t//604800).values
print('contacts',len(R),'réussite achat au contact',round(R.yL.mean(),3),'à la clôture 5 min',round(Y.mean(),3))
from sklearn.linear_model import LogisticRegression
def ll(p): return -(Y*np.log(p)+(1-Y)*np.log(1-p))
for nm,tr,te in(('appris 20-23, testé 24+',tr0&(R.t<1.7035e9).values,~tr0),('appris 24+, testé 20-23',~tr0,tr0)):
    b=LogisticRegression(C=100).fit(z[tr][:,None],Y[tr]);zb=b.decision_function(z[:,None]);p0=1/(1+np.exp(-zb))
    for k,ff in(('tout',f),('vitesse',['r1','r3','r12','r36','gap']),('volume',['v1','v3','v12','v36','ts']),('flux',['im1','im3','im12','im36','clv','nup']),('attente',['wait','new6h'])):
        g=lgb.LGBMClassifier(n_estimators=120,learning_rate=.03,num_leaves=5,min_child_samples=1500,reg_lambda=50,colsample_bytree=.6,subsample=.6,subsample_freq=1,verbose=-1,n_jobs=1).fit(R.loc[tr,ff],Y[tr],init_score=zb[tr]);p=1/(1+np.exp(-(zb+g.booster_.predict(R[ff],raw_score=True))));m=te;d=(ll(p0)-ll(p))[m]*1e4;c=pd.Series(d).groupby(wk[m]).sum();print(nm,f'{k:9s} auc {auc(Y[m],p0[m]):.3f}→{auc(Y[m],p[m]):.3f} gain {d.mean():+.0f} t {c.sum()/np.sqrt((c**2).sum()):+.1f}',flush=True)
