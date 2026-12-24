# plafond : ce que gagnerait la chance si l'agitation (ou la direction) des 72 h suivantes était connue ; et hasard pur simulé
import sys;sys.path.insert(0,'../r21');import os;os.chdir('../r21');sys.argv=['x'];from t2 import *
from sklearn.linear_model import LogisticRegression as LR
HB={s:h1(s) for s in('BTC','ETH')};eth=A[:,ix['eth_']]>0;fut=np.zeros(len(t));dr=np.zeros(len(t))
for s,m in(('BTC',~eth),('ETH',eth)):
    H=HB[s];i=np.searchsorted(H['t'],t[m]);c=np.r_[0,np.cumsum(np.log(H['h']/H['l'])**2/(4*np.log(2)))];j=np.minimum(i+72,len(H['t'])-1);fut[m]=.5*np.log((c[j]-c[i])/72);dr[m]=np.log(H['c'][j]/H['o'][i])*100
l=lambda p:np.log(p/(1-p));fv=A[:,ix['fv']];D=A[:,ix['D']];sig=lambda f:np.exp(f)*np.sqrt(72)*100
from math import sqrt;from scipy.stats import norm
rw=2*norm.sf(2.2/(np.exp(fv)*np.sqrt(72)));P={'app':[l(app)],'app + agitation future connue':[l(app),fut-fv,1/sig(fut)*2.2],'app + tendance future connue (sens seul)':[l(app),np.sign(dr)]}
for nm,q in(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200)):
    print(nm,'hasard pur (agitation prévue seule) AUC',round(auc(y[q],rw[q]),4),'corr prévue/réelle agitation',round(np.corrcoef(fv[q],fut[q])[0,1],3))
    for k,v in P.items():
        X=np.column_stack(v);o=(t>=E[0])&~q;p=LR(max_iter=500).fit(X[o],y[o]).predict_proba(X[q])[:,1];tp=p>=np.quantile(p,.85);print(f'  {k:42s} AUC {auc(y[q],p):.4f} Brier {((p-y[q])**2).mean():.4f}, 15 % meilleurs {100*y[q][tp].mean():.1f} %')
