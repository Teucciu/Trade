# alertes sur de vrais prix ronds, comme l'app les donnera ; réaction plus ou moins rapide ; alertes ratées
import a6;from a6 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)]
def nice(x):
    k=10**np.floor(np.log10(x));o=np.array([1,2,2.5,5,10])*k;return o[np.argmin(np.abs(np.log(o/x)))]
def lines(x,lo,hi):
    r=[lo]
    while r[-1]<hi:p=r[-1];s=nice(p*x);r.append((np.floor(p/s+1e-9)+1)*s)
    return np.array(r[1:])
@nb.njit
def lk9(hr,hs,C,q,seed,skip,dl,miss):
    np.random.seed(seed);n=len(hr);o=np.zeros(n,np.bool_);nx=-1;al=-1;na=0;g=q[:,0].copy();last=np.full(2,-1)
    for k in range(1,n):
        if hr[k]!=hr[k-1] and hs[hr[k]] and np.random.random()>skip:nx=k+np.random.randint(0,9)
        ring=False
        for c in range(2):
            if q[c,k-1]!=g[c]:
                l=q[c,k-1] if q[c,k-1]>g[c] else q[c,k-1]+1
                if l!=last[c]:ring=True;last[c]=l
                g[c]=q[c,k-1]
        if ring and al<0 and 7<=hr[k]<24 and np.random.random()>=miss:al=k+np.random.randint(1,dl)
        if k==nx or k==al:na+=k==al and k!=nx;o[k]=True;al=-1
    return o,na
def job(a):
    md,hs,xb,xe,dl,miss=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    m=np.zeros(24,np.bool_);m[list(hs)]=1;k=G['ZX'],G['lk'];q=np.stack([np.searchsorted(lines(x/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') if x<99 else np.zeros(len(T5),int) for c,x in((0,xb),(1,xe))])
    y=[lk9(G['loc'],m,C,q,s,.1,dl,miss) for s in range(3)];G['ZX']=G[md];G['lk']=[x[0] for x in y]
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));r=run(ok,runs=RN);G['ZX'],G['lk']=k;return r,np.mean([x[1] for x in y])/(len(T5)/288)
BA=[(7,19),(8,20),(9,21),(10,22),(12,23),(8,),(13,),(20,)]
VA=[(N,N,12,0.),(2,2,12,0.),(2,3,12,0.),(2.5,3,12,0.),(1.5,2,12,0.),(2,3,6,0.),(2,3,36,0.),(2,3,72,0.),(2,3,12,.5),(2,N,12,0.),(N,3,12,0.)];CF=[(b,)+v for v in VA for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=8))
    X=np.array([q[0] for q in Q]).reshape(6,-1,len(BA),len(RN),len(WS),4);na=np.array([q[1] for q in Q]).reshape(6,-1,len(BA))[0];np.save('a9.npy',X);g=100*X[...,0].mean(3)/12
    for nm,s in(('2 REGARDS',slice(0,5)),('1 REGARD',slice(5,8))):
        q=g[:,:,s].mean(2);print(nm,'sans alerte %+.2f'%q[:,0].mean(),'7 pires %+.2f'%np.mean([np.sort(z)[:7].mean() for z in q[:,0]]))
        for i in range(1,q.shape[1]):
            v=q[:,i];d=v-q[:,0];c=VA[i];print(f'  ronds BTC {c[0]} % ETH {c[1]} %, vue en {5*c[2]} min au plus, ratées {100*c[3]:.0f} % : {v.mean():+.2f} | alertes/j {na[i,s].mean():.1f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {d[:,WY<2023].mean():+.2f} 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % | 7 pires {np.mean([np.sort(z)[:7].mean() for z in v]):+.2f}')
