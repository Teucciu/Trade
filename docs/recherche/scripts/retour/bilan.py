import json,glob,numpy as np
A={s:np.vstack([np.array(json.load(open(f))) for f in sorted(glob.glob(f'b-{s}-*.json'))]) for s in('BTC','ETH')}
X=np.vstack([np.c_[A[s],np.full(len(A[s]),i)] for i,s in enumerate(A)]);t=X[:,0];y=X[:,5];h=X[:,6];pd=X[:,3];pu=X[:,4];d=X[:,1];u=X[:,2]
rw=u/(u+d);dn72=np.where(h<72,y,0);new=t>=1704067200
def se(v):
    w=(t[v[1]]//604800);z=v[0];_,i=np.unique(w,return_inverse=True);g=np.bincount(i,z-z.mean());return np.sqrt((g**2).sum())/len(z)
for nm,m in(('2020-23',~new),('2024-26',new)):
    print(nm,'n',m.sum());
    for D in np.unique(d):
        q=m&(d==D);print(f' achat {D} % sous le prix, vente {u[q].mean():.2f} % au-dessus | annoncé 72h {100*pd[q].mean():.1f}  arrivé 72h {100*dn72[q].mean():.1f} | annoncé sans limite (normalisé) {100*(pd/(pd+pu))[q].mean():.1f}  arrivé avant la vente {100*y[q].mean():.1f} ±{196*se((y[q],q)):.1f} | simple distance {100*rw[q].mean():.1f}')
    P=pd[m]*100
    for lo in range(20,90,10):
        q=m&(pd*100>=lo)&(pd*100<lo+10)
        if q.sum()>300:print(f'  annoncé {lo}-{lo+10}: {100*pd[q].mean():.1f} → 72h {100*dn72[q].mean():.1f}, avant la vente {100*y[q].mean():.1f} (n {q.sum()})')
    br=lambda p:((p-y)[m]**2).mean();print('  Brier avant la vente : app',round(br(pd),4),'normalisé',round(br(pd/(pd+pu)),4),'distance',round(br(rw),4))
np.save('X.npy',X)
