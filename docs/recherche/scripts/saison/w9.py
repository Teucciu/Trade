# Les chances (cible 72 h) classent-elles aussi bien les achats à 7, 14 et 30 jours ? Log-vraisemblance après recalage (2 paramètres), par période
from w1 import *;import t12;from t12 import O,GR;import glob
o={'app':pd.read_pickle(R16+'w1.pkl')['app']}
for f in('w1','w2_1','w2_2','w6_1','w6_2'): 
    for k,v in pd.read_pickle(R16+f+'.pkl').items(): o.setdefault(k,v)
YT={72:Y}
for T in(168,336,720):
    v=np.full(len(A),np.nan)
    for s in('BTC','ETH'):
        a=[O[s]['d'][k].values.astype(float) for k in('open','high','low','close')];m=(A.sy==s).values;i=np.searchsorted(O[s]['d'].time.values,A.t.values[m]);u,inv=np.unique(i,return_inverse=True);v[m]=t12.touch(*a,u,GR,.02,T,6)[0][inv,np.searchsorted(GR,A.d.values[m].round(2))]
    YT[T]=v
b=o['app'];mm=lambda p:p[~np.isnan(p)]
for k,p in o.items():
    r=f'{k[:20]:20s}'
    for T,y in YT.items():
        for lo,hi,_ in ES:
            m=(A.t.values>=lo)&(A.t.values<hi)&~np.isnan(b)&~np.isnan(p)&~np.isnan(y);L=[]
            for q in(b,p): z=lg(np.clip(q[m],.01,.99))[:,None];c=LogisticRegression(C=1e6).fit(z,y[m]).predict_proba(z)[:,1];L.append(-(y[m]*np.log(c)+(1-y[m])*np.log(1-c)))
            d=(L[0]-L[1])*1e4;g=pd.Series(d).groupby((A.t.values[m]//max(604800,T*3600))).sum();r+=f' {d.mean():+4.0f}({g.sum()/max(1e-9,np.sqrt((g**2).sum())):+4.1f})'
    print(r,flush=True)
print('colonnes : 72 h 20-23, 24+ | 7 j | 14 j | 30 j')
