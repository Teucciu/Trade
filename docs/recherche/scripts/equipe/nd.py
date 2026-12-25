import urllib.request,zipfile,io,re,datetime as dt
from concurrent.futures import ThreadPoolExecutor
K=re.compile(r'bitcoin|crypto|ethereum|\bbtc\b|blockchain|binance|coinbase|stablecoin|tether|\bether\b')
B='https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/'
def g(a):
    t,k=a
    try:b=urllib.request.urlopen(B+t+k,timeout=30).read()
    except Exception as e:return t,k,0,None
    z=zipfile.ZipFile(io.BytesIO(b));return t,k,len(b),z.read(z.namelist()[0]).decode('utf8','replace')
e=dt.datetime(2026,12,25,2,15);T=[(e-dt.timedelta(minutes=15*i)).strftime('%Y%m%d%H%M%S') for i in range(12)]
with ThreadPoolExecutor(8) as ex:R=list(ex.map(g,[(t,k) for k in('.export.CSV.zip','.mentions.CSV.zip') for t in T]))+list(ex.map(g,[(t,'.gkg.csv.zip') for t in T[:4]]))
U={}
for t,k,n,s in R:
    if s is None:print('absent',t,k);continue
    c=set()
    for l in s.split('\n'):
        f=l.split('\t')
        if k[1]=='e' and len(f)>60:c.add(f[60])
        elif k[1]=='m' and len(f)>5:c.add(f[5])
        elif k[1]=='g' and len(f)>4:
            m=re.search(r'<PAGE_TITLE>(.*?)</PAGE_TITLE>',l);c.add(f[4]+' || '+(m.group(1) if m else ''))
    h=[u for u in c if K.search(u.lower())];U.setdefault(k,{}).setdefault(t,(n,len(c),h))
for k in U:
    print(k,[(t[8:12],n//1000,c,len(h)) for t,(n,c,h) in U[k].items()])
    s=[u for t in U[k] for u in U[k][t][2]];print(len(set(s)));print('\n'.join(x[:230] for x in list(dict.fromkeys(s))[:14]))
