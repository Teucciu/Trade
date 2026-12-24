# chance moyennée sur les N dernières heures (au même prix) ; correction par les résultats récents
from lib import *;from sklearn.metrics import roc_auc_score as auc
lo=lambda p:np.log(p/(1-p));sg=lambda z:1/(1+np.exp(-z));out=[]
for s in('BTC','ETH'):
    t,o,x,C=load(s);H=h1(s);ih=np.searchsorted(H['t'],t);cont=np.r_[0,np.cumsum(np.diff(t)!=3600)]
    for D in(0,.5,1,2,3):
        lev=o*(1-D/100);p0=np.clip(interp(C,np.full(len(t),float(D)))/100,.02,.98);W,S,_,_=touch(H['o'],H['h'],H['l'],H['c'],ih,lev,6,72,G);col=[p0]
        acc=lo(p0).copy();n=np.ones(len(t));k=0
        for N in(3,6,12,24,48,72,168):
            st=1 if N<=24 else 3
            while k+st<N or k==0:
                k+=st
                if k>=N:break
                d=(1-lev[k:]/o[:-k])*100;ok=(d>=0)&(d<=10);v=np.zeros(len(d));v[ok]=lo(np.clip(interp(C[:-k][ok],d[ok])/100,.02,.98));acc[k:]+=v;n[k:]+=ok
            col.append(sg(acc/n))
        z=W>=0;out.append(np.column_stack([t,np.full(len(t),D),S>=0]+col)[z])
A=np.vstack(out);A=A[A[:,0]>=1577836800];A=A[np.argsort(A[:,0],kind='stable')];t=A[:,0];y=A[:,2];p0=A[:,3]
ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));PER=(('2020-23',(t>=1593561600)&(t<1704067200)),('2024-26',t>=1704067200))
def show(nm,p):print(f'{nm:34s}',' || '.join(f'AUC {auc(y[m],p[m]):.4f} ({auc(y[m],p0[m]):.4f}) gain {((ll(p0)-ll(p))[m]).mean()*1e4:+6.1f}e-4 (t {((ll(p0)-ll(p))[m]).mean()/se((ll(p0)-ll(p))[m],t[m]):+.1f})' for _,m in PER))
for i,N in enumerate((3,6,12,24,48,72,168)):show(f'moyenne des {N} dernieres heures',A[:,4+i])
# correction en ligne : biais (en logit approx) sur les cas résolus, demi-vie hl jours
ds=(t//86400).astype(int);u=np.arange(ds.min(),ds.max()+1);sy=np.bincount(ds-u[0],y-p0,len(u));sv=np.bincount(ds-u[0],p0*(1-p0),len(u))
for hl in(7,14,30,60,120,240):
    k=.5**(1/hl);a=b=0;co=np.zeros(len(u));pr=np.median(sv)*20
    for j in range(len(u)):
        if j>=4:a=a*k+sy[j-4];b=b*k+sv[j-4]
        co[j]=a/(b+pr)
    for f in(.5,1):show(f'corrigé par le récent, {hl} j, force {f}',sg(lo(p0)+f*co[ds-u[0]]))
