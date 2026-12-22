# ±2 % d'abord, hors échantillon : répartition et justesse des % ; avec et sans variables d'état
import contextlib,io
with contextlib.redirect_stdout(io.StringIO()): 
    src=open('m3.py').read().split("for y in(2022")[0];exec(src)
FZ=Fs
Q=[];u=2.
for s in('BTC','ETH'):
    d=load(s);b=bars(d,12);S_=state(b,1.*(s=='ETH'));i5=np.searchsorted(d['t'],b.t.values);ok=np.where((np.arange(len(b))>760)&(i5+2016<len(d['t'])))[0][::2];U,Dn=hit(d['o'],d['h'],d['l'],i5[ok],LV,2016);j=5;a,w=U[:,j],Dn[:,j];Q.append((S_.values[ok],np.where((a<w)&(a<864),1,np.where((w<=a)&(w<864),2,0)),b.t.values[ok]))
Xs,ys,ts=[np.concatenate([q[k] for q in Q]) for k in range(3)];n=len(ys);R=[]
MASK=[0,1,2,3,4,5]   # agitation seulement
def neut(X): Z=np.zeros_like(X);Z[:,MASK]=X[:,MASK];return Z
for y in range(2021,2027):
    tr=t<YR(y)-80*3600;te=(ts>=YR(y))&(ts<YR(y+1));o=[]
    for f in(lambda q:q,neut): W=fit3(design(f(X[tr]),x[tr],T[tr],e[tr]),Y[tr]);o+=list(p3(W,design(f(Xs[te]),np.full(te.sum(),u),np.full(te.sum(),72),np.full(te.sum(),u))))
    R.append(pd.DataFrame(dict(u=o[0],d=o[1],u0=o[2],d0=o[3],y=ys[te],yr=y)))
R=pd.concat(R)
for a,b_,nm in(('u','d','avec élan, tendance, heure…'),('u0','d0','agitation seulement')):
    s=R[a]/(R[a]+R[b_]);z=R.y>0;v=(R.y==1)*1;print(nm,'quantiles',np.round(s.quantile([.001,.01,.1,.5,.9,.99,.999]).values,2),'AUC',round(auc(v[z],s[z]),3),'par an',' '.join(f'{auc(v[z&(R.yr==q)],s[z&(R.yr==q)]):.3f}' for q in range(2021,2027)))
    print('   ',' '.join(f'{100*s[z&m].mean():.0f}→{100*v[z&m].mean():.0f}(n{(z&m).sum()})' for lo in np.arange(.2,.8,.05) for m in[(s>=lo)&(s<lo+.05)] if (z&m).sum()>50),'brier',round(((s[z]-v[z])**2).mean(),4),'(pile ou face 0.25)')
