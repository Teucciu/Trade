# vérification : BTC 80-82 % contre 84 % (ETH 84 %) ; trois rythmes, 0 / 30 / 60 % d'achats ratés, écart départ par départ ; fiabilité et blocages des achats BTC
from bt import *;import bt;from fi import ar
if __name__=='__main__':
    n1.TH[:]=[84.];ND=int(sys.argv[1]);w3=np.array([w.year for w in WW]);C2=[(84,84),(79,84),(80,84),(81,84),(82,84),(83,84),(81,82),(81,83),(81,85)];S3=['8h 12h 16h 20h 24h','8h 23h','chaque heure'];n1.SCH['8h 23h']=[8,23];CF=[(s,a,b,p) for s in S3 for p in(0.,.3,.6) for a,b in C2]
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=np.array(list(e.map(jb,[c+(d,) for c in CF for d in range(ND)],chunksize=6)))
    X=R.reshape(3,3,len(C2),ND,len(WW),5);g=100*X[...,0].mean(3)/12;rb=np.random.default_rng(0);n=len(WW)-1
    for i,(a,b) in enumerate(C2):
        d=(g[:,:,i]-g[:,:,0])[...,:n];m=d.mean((0,1));bs=[np.concatenate([m[np.arange(k,k+12)%n] for k in rb.integers(0,n,n//12+1)])[:n].mean() for _ in range(2000)]
        print(f'BTC {a} ETH {b} : {g[:,:,i,:n].mean():+.2f} par mois | par rythme',' '.join(f'{v:+.2f}' for v in g[:,:,i,:n].mean((1,2))),'| par part ratée',' '.join(f'{v:+.2f}' for v in g[:,:,i,:n].mean((0,2))),f'| écart {m.mean():+.2f} (90 % entre {np.quantile(bs,.05):+.2f} et {np.quantile(bs,.95):+.2f}) ; mieux dans {100*(m>.02).mean():.0f} % des départs, moins bien dans {100*(m<-.02).mean():.0f} %','| par année de départ',' '.join(f'{m[w3[:n]==y].mean():+.2f}' for y in range(2020,2026)),f'| ventes {X[:,:,i,:,:,1].mean():.0f} dont BTC {X[:,:,i,:,:,3].mean():.1f}',flush=True)
    ini5();T5,O,H,L,C,Z,hr,ag,bu=n1.D;yr=pd.to_datetime(T5,unit='s').year.values;ZX=MM.ZX
    print('\narrivées BTC dans la zone (règle de chute comprise), une par 12 h')
    for th in(79,80,81,82,84):
        ev=[x for x in ar(O,H,L,ZX[:,th-74],ag|bu,144,1.02/F2) if x[0]==0];a=np.array([(yr[k],r if r>=0 else 9e9,dd,k) for q,k,r,dd in ev]);ds=100*(1-ZX[0,th-74]/O[0]);dy=pd.to_datetime(T5,unit='s')
        print(f'{th} %',' | '.join(f'{lab} : {m.sum()} achats, 3 j {100*(a[m,1]<=864).mean():.0f} %, 7 j {100*(a[m,1]<=2016).mean():.0f} %, 30 j {100*(a[m,1]<=8640).mean():.0f} %, pire {100*a[m,2].min():.0f} %' for lab,m in(('2020-22',a[:,0]<2023),('2023-26',a[:,0]>=2023)) if m.any()),'| distance médiane au prix en 2026',f'{np.nanmedian(ds[yr==2026]):.1f} %')
    for th in(81,84):
        ev=[x for x in ar(O,H,L,ZX[:,th-74],ag|bu,144,1.02/F2) if x[0]==0 and x[2]>288*20];print(th,'BTC, plus de 20 jours :',[(str(pd.to_datetime(T5[k],unit='s'))[:10],round(r/288),round(100*dd)) for q,k,r,dd in ev])
