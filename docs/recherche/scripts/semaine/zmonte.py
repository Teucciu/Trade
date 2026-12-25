# quand la zone est loin (≥ 6 % sous le prix), que devient-elle si le prix reste à peu près là ? (BTC 81 %, ETH 83 %)
import numpy as np,json,glob
for s,th in(('BTC',81),('ETH',83)):
    a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(f'zf-app-{s}-*.bin'))]);j=json.load(open(f'../r13/data/data9/{s}USDT1h.json'));px={k['time']:k['open'] for k in j};t=a[:,0].astype(int);p=np.array([px[x] for x in t]);z=a[:,1+th-74];d=100*(1-z/p);pos={x:i for i,x in enumerate(t)}
    print(s,'zone à plus de 6 % ou absente :',round(100*np.mean(~(d<6))),'% du temps ; distance médiane quand elle existe',round(np.nanmedian(d),1),'%, absente',round(100*np.isnan(z).mean()),'%')
    for lo,hi in((6,8),(8,10.1)):
        for D in(1,3,7,14):
            o=[]
            for i in range(0,len(t),6):
                if not(lo<=d[i]<hi):continue
                k=pos.get(t[i]+D*86400)
                if k is None:continue
                mv=p[k]/p[i]-1
                o.append((mv,z[k]/z[i]-1 if np.isfinite(z[k]) else np.nan,d[k],np.isnan(z[k])))
            o=np.array(o);m=abs(o[:,0])<.025
            q=o[m];mm=q[~np.isnan(q[:,1])]
            print(f'  zone à {lo}-{hi:.0f} %, {D:2d} j plus tard, prix resté à ±2,5 % (n {m.sum()}) : zone plus haute {100*np.mean(mm[:,1]>.005):.0f} %, plus basse {100*np.mean(mm[:,1]<-.005):.0f} %, disparue {100*q[:,3].mean():.0f} %, changement médian {100*np.median(mm[:,1]):+.1f} %, distance médiane {np.nanmedian(q[:,2]):.1f} %')
