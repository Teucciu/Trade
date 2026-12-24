import urllib.request,zipfile,io,sys,datetime as dt,numpy as np,csv,os,ssl
from concurrent.futures import ProcessPoolExecutor
B="https://s3-ap-northeast-1.amazonaws.com/data.binance.vision/data/futures/um/daily/bookDepth/";C=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
def day(a):
    s,d=a
    for _ in range(3):
        try:
            z=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(f'{B}{s}/{s}-bookDepth-{d}.zip',timeout=40,context=C).read()));L=z.read(z.namelist()[0]).decode().split('\n')[1:];S={}
            for l in L:
                q=l.split(',')
                if len(q)<4:continue
                p=float(q[1]);
                if p!=int(p):continue
                k=(int(q[0][11:13]),int(p));v=S.setdefault(k,[0,0.]);v[0]+=1;v[1]+=float(q[3])
            o=np.full((24,10),np.nan)
            for (h,p),(n,v) in S.items():o[h,p+5 if p<0 else p+4]=v/n
            return a,o
        except Exception as e:er=str(e)
    return a,None
from concurrent.futures import ThreadPoolExecutor
def lot(J):
    with ThreadPoolExecutor(10) as t:return list(t.map(day,J))
if __name__=='__main__':
    D=[(dt.date(2023,1,1)+dt.timedelta(i)).isoformat() for i in range((dt.date(2026,12,22)-dt.date(2023,1,1)).days+1)];J=[(s,d) for s in('BTCUSDT','ETHUSDT') for d in D];R={};bad=0
    with ProcessPoolExecutor(3) as e:
        for i,r in enumerate(e.map(lot,[J[k:k+40] for k in range(0,len(J),40)])):
            for a,o in r:
                if o is None:bad+=1
                else:R[a[0][:3]+a[1]]=o
            print(i,len(R),bad,flush=True)
    np.savez('book.npz',**R);print('fini',len(R),bad)
