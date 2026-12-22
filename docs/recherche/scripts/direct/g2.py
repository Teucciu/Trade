# a) ±0,25 / ±0,5 % : le flux aide-t-il à très court terme ? b) jusqu'où : P(+x avant −y) calibrée ?
import sys;from g1 import *
def job2(a):
    nm,fs,j,y=a;ok=((U[:,j]<32000)|(D[:,j]<32000))&(U[:,j]!=D[:,j])&(last>864);yy=(U[:,j]<D[:,j]).astype(int);tr=np.where(ok&(t<yr(y)-864*300))[0];te=np.where(ok&(t>=yr(y))&(t<yr(y+1)))[0]
    m=lgb.LGBMClassifier(n_estimators=150,learning_rate=.03,num_leaves=8,min_child_samples=1500,subsample=.4,subsample_freq=1,colsample_bytree=.5,reg_lambda=50,verbose=-1,n_jobs=1).fit(X.iloc[tr][fs],yy[tr]);return nm,j,te,m.predict_proba(X.iloc[te][fs])[:,1],yy[te]
if __name__=='__main__':
    al=[c for c in X if c[:3]!='pla'];S=dict(elan=FAM['elan'],flux=FAM['flux'],sr=FAM['sr'],tout=al,sansflux=[c for c in al if c not in FAM['flux']])
    Z={}
    with ProcessPoolExecutor(4) as ex:
        for nm,j,te,p,y in ex.map(job2,[(n,f,j,y) for n,f in S.items() for j in(0,1) for y in range(2022,2027)]): Z.setdefault((nm,j),[]).append((p,y))
    for j in(0,1):
        for nm in S:
            A=Z[nm,j];p=np.concatenate([a for a,_ in A]);y=np.concatenate([b for _,b in A]);q=pd.qcut(pd.Series(p),20,labels=False,duplicates='drop').values
            print(f'±{LV[j]} % {nm:9s} AUC {auc(y,p):.3f} |',' '.join(f'{auc(b,a):.3f}' for a,b in A),f'| extrêmes {100*y[q==0].mean():.0f}% / {100*y[q==q.max()].mean():.0f}%',flush=True)
    # b) hasard pur (y/(x+y)) contre réalité, par niveau d'agitation
    sg=np.exp(X.sg.values);ok=(last>864)&(t>yr(2021));g=pd.qcut(pd.Series(sg[ok]),4,labels=False).values
    print('\nP(+x % avant −y %, 72 h) réelle par quart d’agitation (calme → agité) ; dernier : formule y/(x+y)')
    for x,y in((1,1),(2,1),(2,2),(3,2),(4,2),(2,4),(6,3)):
        a,b=list(LV).index(x),list(LV).index(y);w=(U[:,a]<D[:,b])[ok];n=((U[:,a]==32000)&(D[:,b]==32000))[ok];print(f'  +{x}/−{y} :',' '.join(f'{100*w[g==k].mean():.0f}% (rien {100*n[g==k].mean():.0f}%)' for k in range(4)),f'| {100*y/(x+y):.0f}%')
    e=[];print('plus haut atteint en 24 h (médiane) par quart :',[round(float(np.median([LV[(U[ok][g==k][i]<288).sum()-1] if (U[ok][g==k][i]<288).any() else 0 for i in range(0,(g==k).sum(),7)])),2) for k in range(4)])
