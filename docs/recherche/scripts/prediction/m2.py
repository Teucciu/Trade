import sys
from m1 import *
F=FS['tout'];X=np.column_stack([d[F].values,hz]).astype(np.float32)
C2={'3 graines':dict(n=3),'16 feuilles':dict(num_leaves=16,k=300),'lent':dict(learning_rate=.015,k=400),'récent':dict(w=730),'court+long':dict(clip=3)}
def job2(a):
    nm,y=a;o=dict(C2[nm]);c=pd.Timestamp(f'{y}-01-01').timestamp();tr=td<c-7*3600;te=yr==y;B=b.loc[te,F].values;n=len(B);XB=np.vstack([np.column_stack([B,np.full(n,j)]) for j in range(1,7)]).astype(np.float32)
    N=o.pop('n',1);k=o.pop('k',200);w=o.pop('w',None);cl=o.pop('clip',None);W=.5**((c-td[tr])/86400/w) if w else None;z=np.clip(Z[tr],-cl,cl) if cl else Z[tr]
    if N>1:k=120
    return nm,np.flatnonzero(te),np.mean([lgb.train(PB|dict(objective='regression_l1',seed=s)|(dict(learning_rate=.05) if N>1 else {})|o,lgb.Dataset(X[tr],z,weight=W),k).predict(XB) for s in range(N)],0).reshape(6,n).T
if __name__=='__main__':
    R={}
    with ProcessPoolExecutor(4) as e:
        for k,ix,P in e.map(job2,[(c,y) for c in C2 for y in range(2022,2027)]):R.setdefault(k,np.full((len(b),6),np.nan))[ix]=P
    pd.to_pickle(R,'m2.pkl');R['base']=pd.read_pickle('m1.pkl')[('tout','L1')];S=np.exp(b.pk288.values)[:,None]*np.sqrt(np.arange(1,7));ok=yr>=2022;R['tous']=np.mean([R[k] for k in R],0)
    for k in R:
        o=[]
        for j in(0,1,2,3,4,5):
            Y=Yb[ok,j];p=R[k][ok,j];M=p*S[ok,j];big=np.abs(p)>=np.quantile(np.abs(p),.8);g=(p>0)==(Y>0);o.append(f'{j+1}h {100*(np.abs(Y-M).mean()/np.abs(Y).mean()-1):+.2f}% AUC {auc(Y>0,p):.4f} {100*g.mean():.1f}/{100*g[big].mean():.1f}')
        print(k,'|',' | '.join(o),'| AUC 3h par an',' '.join(f'{auc(Yb[yr==y,2]>0,R[k][yr==y,2]):.3f}' for y in range(2022,2027)),flush=True)
