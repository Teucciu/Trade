# quelles heures comptent ? plus de graines, départs toutes les 3 h
import sys;from z1 import *
import z1
S2={'app':[],'6 prochaines h':['se1','se3','se6'],'+ 12-48 h':['se6','se12','se24','se48'],'horloge':['hs','hc','we'],'passé':['sp6','sp24'],'profil complet':['se1','se3','se6','se12','se24','se48','sp6','sp24'],'profil + horloge':['se1','se3','se6','se12','se24','se48','sp6','sp24','hs','hc','we'],'semaine fine':['hs','hc','we','ws','wc','hs2','hc2']}
z1.SETS=S2;SETS=S2
if __name__=='__main__':
    t0=time.time();N=[];STEP=int(sys.argv[1]);cnt=int(sys.argv[2])
    for e,s in enumerate(('BTC','ETH')):
        y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);N.append(rows(y[:,0],y[:,2:63],a[:,1],a[:,2],a[:,3],a[:,0],e,STEP))
    N=np.vstack(N);x=pd.read_pickle('d3x.pkl');t=x.t.values;PR=pd.read_pickle('prof.pkl');now=(t//3600+72)%168;wk=(t//3600-1577836800//3600)//168
    for h_ in(12,24,48):
        x[f'se{h_}']=0.
        for e,s in enumerate(('BTC','ETH')):m=x.eth.values==e;W=PR[s][np.minimum(wk[m],len(PR[s])-1)];x.loc[m,f'se{h_}']=.5*np.log(W[np.arange(m.sum())[:,None],(now[m][:,None]+np.arange(h_))%168].mean(1))
    x['ws'],x['wc'],x['hs2'],x['hc2']=np.sin(now*2*np.pi/168),np.cos(now*2*np.pi/168),np.sin((now%24)*np.pi/6),np.cos((now%24)*np.pi/6)
    c=[k for k in x if k not in('t','eth')];k=pd.Series(np.arange(len(x)),index=pd.MultiIndex.from_arrays([x.t.values,x.eth.values.astype(int)]));ix=k.reindex(pd.MultiIndex.from_arrays([N[:,0].astype(int),N[:,2].astype(int)])).values;ok=np.isfinite(ix);N=N[ok];E=x[c].values[ix[ok].astype(int)];G.update(N=N,E=E,c=c)
    P={n:np.zeros(len(N)) for n in S2}
    with mp.get_context('fork').Pool(4) as ex:
        for n,ix,p in ex.imap_unordered(job,[(y,n,s) for y in(2026,2025,2024,2023,2022) for n in S2 for s in range(cnt)]):P[n][ix]+=p/cnt
    pickle.dump((N[:,:4],P),open('z2.pkl','wb'));y=N[:,3];Yr=pd.to_datetime(N[:,0],unit='s').year.values;m=P['app']>0;day=(N[:,0]//86400).astype(int)
    for n in S2:
        o=[]
        for a,b in((2022,2023),(2024,2026)):
            q=m&(Yr>=a)&(Yr<=b);p=np.clip(P[n],.01,.99);ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));df=ll(np.clip(P['app'],.01,.99))[q]-ll(p)[q];wkk=day[q]//7-day[q].min()//7;ss=np.bincount(wkk,df-df.mean());tt=df.mean()/(np.sqrt((ss**2).sum())/len(df)+1e-12);r=[]
            for th in(.75,.8,.82):k=int((P['app'][q]>=th).sum());top=np.argsort(-p[q])[:k];r.append(f'{100*y[q][top].mean():.1f}')
            o.append(f'{a}-{b} AUC {auc(y[q],p[q]):.4f} gain {1e4*df.mean():+.0f} (t {tt:+.1f}) réussite à nombre égal (75/80/82) {" ".join(r)}')
        print(f'{n:18s}',' | '.join(o),flush=True)
    print('durée',round(time.time()-t0))
