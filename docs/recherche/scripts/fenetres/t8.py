# âge de l'ordre : à distance égale, et selon ce que l'app dit de ce même prix au moment du contact
from lib import *;from t3 import deepzone;from concurrent.futures import ProcessPoolExecutor
def one(s):
    t,o,x,C=load(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*12);t,o,C=t[k],o[k],C[k];pos={int(v):i for i,v in enumerate(t)};d=deepzone(C,80.);k=np.flatnonzero(np.isfinite(d)&(d>=1));lev=o[k]*(1-d[k]/100)
    W,S,D,_=touch(O5,H5,L5,C5,np.searchsorted(T5,t[k]),lev,12*96,12*72,G);r=[]
    for a in range(len(k)):
        if W[a]<0:continue
        j=pos.get(int(t[k[a]]+W[a]//12*3600));
        if j is None:continue
        dj=(1-lev[a]/o[j])*100;r.append((t[k[a]],W[a]/12,100.*(S[a]>=0),d[k[a]],interp(C[j:j+1],np.array([min(10,max(0,dj))]))[0],t[j]))
    return np.array(r)
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:A=np.vstack(list(e.map(one,('BTC','ETH'))))
    f=lambda m:f'{A[m,2].mean():.1f} % (±{196*se(A[m,2]/100,A[m,5]):.1f}, n {m.sum()}, {len(np.unique(A[m,5]//604800))} sem., app au contact {A[m,4].mean():.0f})' if m.sum()>60 else f'- n {m.sum()}'
    for nm,p in(('2020-23',A[:,0]<1704067200),('2024-26',A[:,0]>=1704067200),('tout',A[:,0]>0)):
        print(nm)
        for a,b in((0,8),(8,24),(24,48),(48,96)):
            m=p&(A[:,1]>=a)&(A[:,1]<b);print(f'  ordre de {a}-{b} h : {f(m)}');print('     zone à 1-4 %',f(m&(A[:,3]<4)),'| 4-7 %',f(m&(A[:,3]>=4)&(A[:,3]<7)));print('     l app lui donne encore ≥78 au contact :',f(m&(A[:,4]>=78)),'| 74-78',f(m&(A[:,4]>=74)&(A[:,4]<78)),'| <74',f(m&(A[:,4]<74)))
        x=p&(A[:,1]<8);z=p&(A[:,1]>=24);v=np.where(x,A[:,2],0)/x.mean()-np.where(z,A[:,2],0)/z.mean();u=x|z;w=np.where(x[u],(A[u,2]-A[x,2].mean())/x.sum(),-(A[u,2]-A[z,2].mean())/z.sum());_,i=np.unique(A[u,5]//604800,return_inverse=True);print('  frais (<8 h) moins vieux (≥24 h) :',round(A[x,2].mean()-A[z,2].mean(),1),'pts, t',round((A[x,2].mean()-A[z,2].mean())/np.sqrt((np.bincount(i,w)**2).sum()),1))
    print('tous âges : app ≥78 au contact',f(A[:,4]>=78),'| 74-78',f((A[:,4]>=74)&(A[:,4]<78)),'| <74',f(A[:,4]<74))
    for nm,p in(('2020-23',A[:,0]<1704067200),('2024-26',A[:,0]>=1704067200)):print('  ',nm,'≥78',f(p&(A[:,4]>=78)),'| <74',f(p&(A[:,4]<74)))
