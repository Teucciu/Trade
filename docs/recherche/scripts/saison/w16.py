# Export du modèle v29 : un modèle par semestre + un modèle appris jusqu'à aujourd'hui. nt : arbres de la forêt
import json,pickle;from w14 import *;import w14
from w6 import prof,HAR,SEM
SG=lambda v,n=5:float(f'{v:.{n}g}')
VARS=FS_+['s72','fv','fr'];CALC=['zt','dz'] # zt et dz se calculent dans l'app
FALL=FS_+['s72','fv','fr','zt','dz'];IX={k:i for i,k in enumerate(FALL)}
def lt(n):
    if 'leaf_value' in n: return [SG(n['leaf_value'],4)]
    l,r=lt(n['left_child']),lt(n['right_child']);return [IX[F1[n['split_feature']]],SG(n['threshold']),len(l)]+l+r
def st_(T,i=0):
    if T.children_left[i]<0: v=T.value[i][0];return [SG(v[1]/v.sum(),3)]
    l,r=st_(T,T.children_left[i]),st_(T,T.children_right[i]);return [IX[F1[T.feature[i]]],SG(T.threshold[i]),len(l)]+l+r
def exp(q):
    h,nt,leaf,seed=C['F0t30'];end=E[q] if q<14 else 9e18;tr=A[A.t<end-80*3600];l,g,e,med,m8=fit(tr,h,nt,leaf,seed);s,k=l[0],l[1];w=k.coef_[0]/s.scale_;frm=int(E[q]) if q<14 else int(A.t.max()//86400*86400+86400*5);H={}
    for s_ in('BTC','ETH'): # saison et coefficients de l'agitation, figés au départ du modèle
        d=O[s_]['d'];hh,ll,c=[d[x].astype(float) for x in('high','low','close')];t=d.time.values;x=(np.log(hh/ll)**2/(4*np.log(2)));lr=np.clip((x/x.rolling(168).mean()).fillna(1).values,0,12);a=E[q] if q<14 else float(t[-1]);p=prof(t,lr,a-364*86400,a-7200);cs=np.r_[0,np.cumsum(np.r_[p,p,p])]
        S=np.log((cs[np.arange(168)+72]-cs[np.arange(168)])/72)
        if q<14: kk=[o for o in HO[s_] if o['a']==E[q]][0]['k']
        else:
            X_=np.c_[XT[s_][HAR].values,np.ones(len(t))];y=(.5*np.log(x[::-1].rolling(72).mean()[::-1])+np.log(100)).values;ok=np.isfinite(X_).all(1)&np.isfinite(y);kk=np.linalg.lstsq(X_[ok],y[ok],rcond=None)[0]
        H[s_]=dict(s=[SG(v,4) for v in S],k=[SG(v,6) for v in kk])
    return dict(from_=frm,a=[SG(l[1].intercept_[0]-(w*s.mean_).sum(),6)]+[SG(v,6) for v in w],g=[lt(t['tree_structure']) for t in g.booster_.dump_model()['tree_info']],e=[st_(t.tree_) for t in e.estimators_],h=[H['BTC'],H['ETH']])
if __name__=='__main__':
    data();HO={}
    for s in('BTC','ETH'): XT[s],HO[s]=ext2(s)
    with mp.get_context('fork').Pool(4) as ex: MS=ex.map(exp,range(15))
    ref={k:SG(v) for k,v in pd.concat([pd.concat([FULL[s],XT[s][['s72','fv','fr']]],axis=1)[O[s]['d'].time.values>1.6725e9] for s in FULL])[[f for f in VARS if f not in t12.EX and f not in('d','dv','repv','lrep','ldd','bas72v','bas168v')]].median().items()}
    json.dump(dict(fs=FALL,gr=GR.tolist(),ref=ref,m=MS),open(R16+'v29.json','w'),separators=(',',':'));print([len(json.dumps(m)) for m in MS],ref['s72'],ref['fv'])
    # parité : variables et chances à des heures au hasard
    rng=np.random.default_rng(0);W={}
    for s in FULL:
        t=O[s]['d'].time.values;ix=np.sort(rng.choice(np.flatnonzero((t>1.704e9)&(t<t[-1]-3600)),400,replace=False));x0=pd.concat([FULL[s].iloc[ix],XT[s].iloc[ix]],axis=1);P=pickle.load(open(R16+'P_F0t30.pkl','rb'))[0][s][ix]*100
        ks=[k for k in ref];W[s]=dict(i=ix.tolist(),k=ks,x=x0[ks].astype(float).values.tolist(),p=P.tolist())
    json.dump(W,open(R16+'parite29.json','w'))
