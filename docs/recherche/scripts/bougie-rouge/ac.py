# bande qui se corrige selon ses erreurs récentes : largeur × exp(β × erreur moyenne des n dernières prévisions échues)
import numpy as np,pandas as pd,json,sys
from scipy.optimize import minimize
M=json.load(open('../r36/model.json'));b=pd.read_pickle('../r36/d3h.pkl');yr=pd.to_datetime(b.t,unit='s').dt.year.values;K=M['v'];j=6
V=np.column_stack([b['se6' if k=='se' else k].values for k in K]+[np.ones(len(b))]);y=b.y6.values/100;ok=np.isfinite(V).all(1)&np.isfinite(y)
b,V,y,yr=b[ok].reset_index(drop=True),V[ok],y[ok],yr[ok];eth=b.eth.values;t=b.t.values
wide=np.full(len(b),np.nan)
for Y in range(2021,2027):   # chaque année : largeurs apprises sur les 3 années d'avant seulement
    c=pd.Timestamp(f'{Y}-01-01').timestamp();tr=(t<c-7*3600)&(t>=c-3*365.25*86400);te=yr==Y
    f=lambda w:(lambda s:np.mean(s+np.abs(y[tr])*np.exp(-s)))(V[tr]@w)   # vraisemblance de Laplace
    g=lambda w:V[tr].T@(1-np.abs(y[tr])*np.exp(-(V[tr]@w)))/tr.sum()
    w=minimize(f,np.r_[np.zeros(len(K)),np.log(np.abs(y[tr]).mean())],jac=g,method='BFGS').x;s=np.exp(V[tr]@w);k=np.quantile(np.abs(y[tr])/s,.8);wide[te]=k*np.exp(V[te]@w)
G=np.isfinite(wide);z=np.log(np.maximum(np.abs(y)/wide,.02))
WS=lambda y,w:np.where(np.abs(y)<=w,2*w,2*w+10*(np.abs(y)-w))   # score d'intervalle à 80 %
def recent(n,both,kind):
    o=np.full(len(b),np.nan)
    q=pd.DataFrame(dict(t=t,e=eth,v=(np.abs(y)>wide)*1.-.2 if kind=='rate' else z));q.loc[~G,'v']=np.nan
    if both:m=q.groupby('t').v.mean();r=m.rolling(n,min_periods=n//2).mean().shift(6);return r.reindex(t).values
    for e in(0,1):k=eth==e;o[k]=q.v[k].rolling(n,min_periods=n//2).mean().shift(6).values
    return o
print('largeur de base : juste %.1f %%, score %.3f'%(100*np.mean(np.abs(y[G])<=wide[G]),100*WS(y[G],wide[G]).mean()),'| par an',' '.join(f'{Y}: {100*np.mean(np.abs(y[yr==Y])<=wide[yr==Y]):.0f}' for y_ in[0] for Y in range(2021,2027)))
for kind in('taille','rate'):
    for n in(24,72,240,720):
        for both in(0,1):
            r=recent(n,both,kind);u=G&np.isfinite(r);A=u&(yr<2024);B=u&(yr>=2024);bs=(0,.1,.2,.3,.5,.7,1.,1.5,2.);mu=np.nanmean(r[A])
            f=lambda k,be:100*WS(y[k],wide[k]*np.exp(be*(r[k]-mu))).mean();sA=[f(A,x) for x in bs];i=int(np.argmin(sA));be=bs[i]
            wb=wide*np.exp(be*(r-mu));cv=lambda w,k:100*np.mean(np.abs(y[k])<=w[k])
            # justesse quand les 10 derniers jours ont été mauvais
            r40=recent(240,1,'rate');bad=B&(r40>np.nanquantile(r40[B],.8));good=B&(r40<np.nanquantile(r40[B],.2))
            print(f'{kind:6s} {n:3d} h {"BTC+ETH" if both else "chacun ":8s} β {be:.1f} | score 21-23 {sA[0]:.3f}→{sA[i]:.3f} | 24-26 {f(B,0):.3f}→{f(B,be):.3f} ({100*(f(B,be)/f(B,0)-1):+.2f} %) | juste après 10 j ratés : {cv(wide,bad):.0f}→{cv(wb,bad):.0f} %, après 10 j réussis : {cv(wide,good):.0f}→{cv(wb,good):.0f} %')
