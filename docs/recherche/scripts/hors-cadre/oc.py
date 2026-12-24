# blocs Bitcoin et Ethereum (registre public AWS) : lecture des seules colonnes utiles, par morceaux
import urllib.request,re,io,sys,time,numpy as np,pyarrow.parquet as pq,datetime as dt
from concurrent.futures import ThreadPoolExecutor
U='https://aws-public-blockchain.s3.us-east-2.amazonaws.com/'
def get(u,h={}):
    for k in range(6):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers=h),timeout=30).read()
        except Exception as e:
            time.sleep(1+2*k)
    raise RuntimeError(u)
class F(io.RawIOBase):
    def __init__(s,u,n):s.u,s.n,s.p=u,n,0;k=min(n,65536);s.tail=get(u,{'Range':f'bytes={n-k}-{n-1}'});s.t0=n-k
    def readable(s):return True
    def seekable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def read(s,k=-1):
        k=s.n-s.p if k<0 else min(k,s.n-s.p)
        if k<=0:return b''
        b=s.tail[s.p-s.t0:s.p-s.t0+k] if s.p>=s.t0 else get(s.u,{'Range':f'bytes={s.p}-{s.p+k-1}'});s.p+=len(b);return b
    def readinto(s,b):d=s.read(len(b));b[:len(d)]=d;return len(d)
def keys(c,d):
    x=get(f'{U}?list-type=2&prefix=v1.0/{c}/blocks/date={d}/').decode();return [(k,int(n)) for k,n in re.findall(r'<Key>([^<]+\.parquet)</Key>.*?<Size>(\d+)</Size>',x)]
C={'btc':['timestamp','transaction_count','size','weight','difficulty'],'eth':['timestamp','transaction_count','gas_used','gas_limit','base_fee_per_gas']}
def day(a):
    c,d=a;o=[]
    for k,n in keys(c,d):
        f=pq.ParquetFile(F(U+k,n));cs=[x for x in C[c] if x in f.schema_arrow.names];t=f.read(columns=cs).to_pydict();ts=[x.replace(tzinfo=dt.timezone.utc).timestamp() if hasattr(x,'replace') else float(x) for x in t['timestamp']]
        o.append(np.column_stack([ts]+[np.array([np.nan if v is None else float(v) for v in t[x]]) if x in t else np.full(len(ts),np.nan) for x in C[c][1:]]))
    return np.vstack(o) if o else np.zeros((0,5))
if __name__=='__main__':
    c=sys.argv[1]
    if len(sys.argv)>2:
        t0=time.time();x=day((c,sys.argv[2]));print(x.shape,x[:2],round(time.time()-t0,2),'s');raise SystemExit
    D=[str(dt.date(2017,8,1)+dt.timedelta(i)) for i in range((dt.date(2026,12,22)-dt.date(2017,8,1)).days)]
    with ThreadPoolExecutor(12) as e:R=list(e.map(day,[(c,d) for d in D]))
    v=np.vstack(R);v=v[np.argsort(v[:,0])];np.save(f'oc-{c}.npy',v);print(c,len(v),'jours vides',sum(len(r)==0 for r in R),[d for d,r in zip(D,R) if len(r)==0][:5])
