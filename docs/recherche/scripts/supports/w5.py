# trous du CME, taille des échanges : année par année, 3 réglages, écart au témoin
import runpy,sys,os
sys.argv=['x'];src=open('w1.py').read().split("lo_=np.log")[0];exec(src)
lo_=np.log(app/(1-app));ctx=A[:,[ix['D'],ix['fv'],ix['eth_']]];C_=GR_['trous du CME'];GR2={'témoin':GR_['témoin au hasard'],'trous du CME':C_,'  distance fermeture seule':C_[:,[0,1]],'  trou proche seul':C_[:,[3]],'taille des échanges':GR_['taille des échanges'],'  taille seule':GR_['taille des échanges'][:,::2],'CME + taille':np.c_[C_,GR_['taille des échanges']]}
CF=[dict(num_leaves=3,learning_rate=.02,min_data_in_leaf=1500),dict(num_leaves=5,learning_rate=.015,min_data_in_leaf=800),dict(num_leaves=8,learning_rate=.01,min_data_in_leaf=1200)]
def go3(a):
    g,q=a;X=GR2[g];ok=np.isfinite(app)&(t>1.5805e9);tr=ok&(t<E[q]-80*3600);te=ok&(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_];p=0
    for sd,c in enumerate(CF):p=p+lgb.train(P|c|dict(seed=sd,feature_fraction=.5,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr]),100).predict(Z[te],raw_score=True)/3
    return g,te,1/(1+np.exp(-(p+lo_[te])))
if __name__=='__main__':
    R={g:np.full(len(t),np.nan) for g in GR2}
    with ProcessPoolExecutor(2) as e:
        for g,te,p in e.map(go3,[(g,q) for g in GR2 for q in range(1,len(E)-1)]):R[g][te]=p
    ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));yr=pd.to_datetime(t,unit='s').year.values;w=ll(R['témoin'])
    print('gain sur le témoin (e-4), par année ; puis 2021-23 et 2024-26 (t)')
    for g in GR2:
        z=w-ll(R[g]);print(f'  {g:28s}',' '.join(f'{a} {1e4*np.nanmean(z[(yr==a)&(t>=E[1])]):+6.1f}' for a in range(2021,2027)),'|',' '.join(f'{1e4*z[m].mean():+.1f} (t {z[m].mean()/(se(z[m],t[m])+1e-12):+.1f}) 15 % meilleurs {100*y[m&(R[g]>=np.quantile(R[g][m],.85))].mean():.1f}' for m in((t>=E[1])&(t<1704067200),t>=1704067200)))
