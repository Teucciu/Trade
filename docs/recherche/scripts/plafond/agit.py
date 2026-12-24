# mieux prévoir l'agitation des 72 h : 5 min, demi-variance baissière, sauts, arbres ; mesure = corrélation et effet sur la chance
import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');sys.argv=['x'];from t2 import *;from scipy.stats import norm
def one(s):
    o_=(A[:,ix['eth_']]>0)==(s=='ETH');H=h1(s);T5,O5,H5,L5,C5=m5(s);n=len(H['t']);pk=np.log(H['h']/H['l'])**2/(4*np.log(2));c=csum(pk);fu=np.full(n,np.nan);j=np.arange(n-72);fu[j]=.5*np.log((c[j+72]-c[j])/72)
    r=np.r_[0,np.diff(np.log(C5))];hr=np.searchsorted(H['t'],T5//3600*3600);ag=lambda v:np.bincount(np.clip(hr,0,n-1),v,n);rv=ag(r**2);neg=ag(np.where(r<0,r**2,0));bp=ag(np.abs(r)*np.abs(np.r_[0,r[:-1]]))*np.pi/2;q4=ag(r**4);b=T5[0]
    F={}
    for w in(3,6,12,24,48,72,168,336,720,1440):F[f'pk{w}']=.5*np.log(mean(c,w)+1e-9);F[f'rv{w}']=.5*np.log(mean(csum(rv),w)+1e-9);F[f'ng{w}']=(mean(csum(neg),w)/(mean(csum(rv),w)+1e-12));F[f'bp{w}']=mean(csum(bp),w)/(mean(csum(rv),w)+1e-12);F[f'q{w}']=.5*np.log(mean(csum(q4),w)+1e-14)
    lc=np.log(np.r_[np.nan,H['c'][:-1]])
    for w in(6,24,72,168,720):F[f'r{w}']=lc-np.r_[np.full(w,np.nan),lc[:-w]]
    how=((H['t']//3600)+72)%168;F['how']=how;F['hs']=np.sin(how/168*2*np.pi);F['hc']=np.cos(how/168*2*np.pi);F['wk']=(how>=96)*1.
    return s,H['t'],np.column_stack(list(F.values())),fu,b
def csum(a):return np.r_[0,np.cumsum(a)]
def mean(cs,N): r=np.full(len(cs)-1,np.nan);r[N:]=(cs[N:-1]-cs[:-N-1])/N;return r
if __name__=='__main__':
    D={};
    for s,T,X,fu,b in map(one,('BTC','ETH')):D[s]=(T,X,fu,b)
    t5=max(v[3] for v in D.values());XX=np.vstack([np.c_[D[s][1],np.full(len(D[s][0]),i)] for i,s in enumerate(D)]);TT=np.r_[D['BTC'][0],D['ETH'][0]];FU=np.r_[D['BTC'][2],D['ETH'][2]]
    pr=np.full(len(TT),np.nan);ok=np.isfinite(FU)&(TT>t5+86400*60)
    for q in range(1,len(E)-1):
        tr=np.flatnonzero(ok&(TT<E[q]-73*3600))[::3];te=(TT>=E[q])&(TT<E[q+1]);pr[te]=sum(lgb.train(dict(objective='l2',learning_rate=.04,num_leaves=16,min_data_in_leaf=300,feature_fraction=.3,bagging_fraction=.6,bagging_freq=1,lambda_l2=20,verbose=-1,num_threads=2,seed=sd),lgb.Dataset(XX[tr],FU[tr]),180).predict(XX[te]) for sd in(1,2))/2
    k0=len(D['BTC'][0]);nf=np.full(len(t),np.nan);e=A[:,ix['eth_']]>0
    for s,m,o in(('BTC',~e,0),('ETH',e,k0)):nf[m]=pr[o+np.searchsorted(D[s][0],t[m])]
    fu=np.full(len(t),np.nan)
    for s,m,o in(('BTC',~e,0),('ETH',e,k0)):fu[m]=FU[o+np.searchsorted(D[s][0],t[m])]
    fv=A[:,ix['fv']]-np.log(100);l=lambda p:np.log(p/(1-p));rw=lambda f:np.clip(2*norm.sf(.022/(np.exp(f)*np.sqrt(72))),.01,.99);np.save('../r22/nf.npy',nf)
    from sklearn.linear_model import LogisticRegression as LR
    for nm,m in(('mi-2021 à 2023',(t>=E[2])&(t<1704067200)),('2024-26',t>=1704067200)):
        m=m&np.isfinite(fu)&np.isfinite(nf);mx=(fv+nf)/2;print(nm,'| corrélation avec l agitation réelle : app %.3f, nouveau %.3f, moyenne %.3f'%tuple(np.corrcoef(v[m],fu[m])[0,1] for v in(fv,nf,mx)),'| erreur² %.4f %.4f %.4f'%tuple(((v-fu)[m]**2).mean() for v in(fv,nf,mx)))
        print('   formule seule AUC : app %.4f, nouveau %.4f, moyenne %.4f | chance de l app %.4f'%(*[auc(y[m],rw(v)[m]) for v in(fv,nf,mx)],auc(y[m],app[m])))
        pz=1/(1+np.exp(-(l(app)+(l(rw(mx))-l(rw(fv))))));z=(-(y*np.log(app)+(1-y)*np.log(1-app))+(y*np.log(pz)+(1-y)*np.log(1-pz)))[m];print('   chance de l app avec la meilleure agitation : AUC %.4f gain %+.1fe-4 (t %+.1f)'%(auc(y[m],pz[m]),z.mean()*1e4,z.mean()/se(z,t[m])))
