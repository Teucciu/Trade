# alertes faciles à vivre : refaites à chaque regard, seulement quand l'une sonne, ou posées une fois pour toutes sur des prix ronds
import a6;from a6 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)];a6.RN=RN
@nb.njit
def lk8(hr,hs,C,mode,xb,xe,seed,skip,dl):
    np.random.seed(seed);n=len(hr);o=np.zeros(n,np.bool_);nx=-1;al=-1;r=np.array([C[0,0],C[1,0]]);x=np.array([xb,xe]);na=0;hit=np.zeros(2,np.bool_);g=np.zeros(2)
    for c in range(2):g[c]=np.floor(np.log(C[c,0])/np.log(1+x[c]))
    last=np.full(2,-1.)
    for k in range(1,n):
        if hr[k]!=hr[k-1] and hs[hr[k]] and np.random.random()>skip:nx=k+np.random.randint(0,9)
        ring=False
        for c in range(2):
            if mode<3:
                if abs(C[c,k-1]/r[c]-1)>=x[c]:
                    ring=True;hit[c]=True
            else:   # lignes fixes : sonne en traversant une ligne différente de la dernière
                q=np.floor(np.log(C[c,k-1])/np.log(1+x[c]))
                if q!=g[c]:
                    line=max(q,g[c]) if q>g[c] else q+1
                    if line!=last[c]:ring=True;last[c]=line
                    g[c]=q
        day=7<=hr[k]<24
        if ring and al<0 and day:al=k+np.random.randint(1,dl)
        if k==nx or k==al:
            a=k==al;na+=a and k!=nx;o[k]=True;al=-1
            for c in range(2):
                if mode==0 or (mode==1 and hit.any()) or (mode==2 and hit[c]):r[c]=C[c,k-1]
            if mode in(1,2):hit[:]=False
            elif mode==0:hit[:]=False
    return o,na
def job(a):
    md,hs,mode,xb,xe=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    m=np.zeros(24,np.bool_);m[list(hs)]=1;k=G['ZX'],G['lk'];y=[lk8(G['loc'],m,C,mode,xb/100,xe/100,s,.1,12) for s in range(3)];G['ZX']=G[md];G['lk']=[x[0] for x in y]
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));r=run(ok,runs=RN);G['ZX'],G['lk']=k;return r,np.mean([x[1] for x in y])/(len(T5)/288)
NM=['refaites à chaque regard','refaites (les 4) quand une sonne','refaites (cette crypto) quand elle sonne','prix fixes']
BA=[(7,19),(8,20),(9,21),(10,22),(12,23),(8,),(13,),(20,)]
CF=[(b,0,N,N) for b in BA]+[(b,m,x,y) for m in range(4) for x,y in((1.5,1.5),(2,2),(2,3),(3,3)) for b in BA]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=8))
    X=np.array([q[0] for q in Q]).reshape(6,-1,len(BA),len(RN),len(WS),4);na=np.array([q[1] for q in Q]).reshape(6,-1,len(BA))[0];np.save('a8.npy',X);g=100*X[...,0].mean(3)/12
    for nm,s in(('2 REGARDS',slice(0,5)),('1 REGARD',slice(5,8))):
        q=g[:,:,s].mean(2);print(nm,'sans alerte %+.2f'%q[:,0].mean())
        for i in range(1,q.shape[1]):
            v=q[:,i];d=v-q[:,0];c=CF[i*len(BA)];print(f'  {NM[c[1]]:42s} ±{c[2]}/{c[3]} {v.mean():+.2f} | alertes/j {na[i,s].mean():.1f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 23-25 {d[:,WY>=2023].mean():+.2f} | mieux {100*(d>.01).mean():.0f} %')
