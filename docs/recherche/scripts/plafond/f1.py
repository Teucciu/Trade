# chaîne réelle de l'app (l, g, e) + membre « départ de la formule » ; prévisions hors échantillon, un fichier par semestre
import sys,time,pickle;sys.argv=[sys.argv[0]]+sys.argv[1:];from w14 import *;from scipy.stats import norm
OUT=R16.replace('r16','r22')+'f/';lgt=lambda p:np.log(p/(1-p));S=lambda z:1/(1+np.exp(-z))
RW=lambda z:lgt(np.clip(2*norm.sf(z),.02,.98))
def tree(X,Y,w,i,seed,**k):
    P=dict(objective='binary',extra_trees=True,learning_rate=.03,num_leaves=12,min_data_in_leaf=800,bagging_fraction=.6,bagging_freq=1,feature_fraction=.15,lambda_l2=30,verbose=-1,num_threads=1,seed=seed);n=k.pop('n',250);P.update(k)
    return lgb.train(P,lgb.Dataset(X,Y,weight=w,init_score=i),n)
def job(q):
    tr=A[A.t<E[q]-80*3600];te=A[(A.t>=E[q])&(A.t<E[q+1])];h,nt,leaf,seed=C['F0t30'];M=fit(tr,h,nt,leaf,seed);l,g,e=pred(M,te,parts=True);o=dict(ix=te.index.values,l=l,g=g,e=e)
    X=tr[F1].fillna(M[3]).values.astype('float32');Z=te[F1].fillna(M[3]).values.astype('float32');w=wts(tr);y=tr.y.values.astype(float);a,b=RW(tr.zt.values),RW(te.zt.values);o['rw']=S(b)
    c=LogisticRegression(C=100).fit(a[:,None],y,sample_weight=w);a2,b2=a*c.coef_[0,0]+c.intercept_[0],b*c.coef_[0,0]+c.intercept_[0];o['rwc']=S(b2)
    V={'f_brut':(a,b,{}),'f_cal':(a2,b2,{}),'f_cal2':(a2,b2,dict(seed_=2)),'f_court':(a2,b2,dict(n=120)),'f_long':(a2,b2,dict(n=400)),'f_petit':(a2,b2,dict(num_leaves=5)),'f_plein':(a2,b2,dict(extra_trees=False,feature_fraction=.3)),'g2':(None,0,dict(seed_=2))}
    for k,(i,j,p) in V.items():
        p=dict(p);sd=p.pop('seed_',1);o[k]=S(tree(X,y,w,i,sd,**p).predict(Z,raw_score=True)+j)
    pickle.dump(o,open(OUT+f'{q}.pkl','wb'));return q
if __name__=='__main__':
    import os;os.makedirs(OUT,exist_ok=True);t0=time.time();data();print('données',round(time.time()-t0),'s',A.shape,flush=True)
    with mp.get_context('fork').Pool(4) as ex:
        for q in ex.imap_unordered(job,range(13,-1,-1)):print(q,round(time.time()-t0),'s',flush=True)
