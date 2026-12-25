import urllib.request,zipfile,io,re,datetime as dt,time
from concurrent.futures import ThreadPoolExecutor
K=re.compile(r'bitcoin|crypto|ethereum|\bbtc\b|binance|coinbase|stablecoin')
B='https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/'
def g(a):
    t,k=a
    try:b=urllib.request.urlopen(B+t+k,timeout=30).read()
    except Exception as e:return t,k,0,''
    z=zipfile.ZipFile(io.BytesIO(b));return t,k,len(b),z.read(z.namelist()[0]).decode('utf8','replace')
last=urllib.request.urlopen(B+'lastupdate.txt').read().decode().split('/gdeltv2/')[1][:14];e=dt.datetime.strptime(last,'%Y%m%d%H%M%S');T=[(e-dt.timedelta(minutes=15*i)).strftime('%Y%m%d%H%M%S') for i in range(48)]
for k in('.mentions.CSV.zip','.translation.mentions.CSV.zip'):
    t0=time.time()
    with ThreadPoolExecutor(8) as ex:R=list(ex.map(g,[(t,k) for t in T]))
    S=[];n=0
    for t,_,z,s in R:
        n+=z
        for l in s.split('\n'):
            f=l.split('\t')
            if len(f)>5 and K.search(f[5].lower()):S.append((t,f[5]))
    U=list(dict.fromkeys(u for _,u in S));print(k,f'{n/1e6:.1f} Mo, {time.time()-t0:.1f} s, manquants {sum(z==0 for _,_,z,_ in R)}, articles {len(U)}, 3 h : {len({u for t,u in S if t>=T[12]})}, 6 h : {len({u for t,u in S if t>=T[24]})}');print('\n'.join('  '+u[:170] for u in U[:26]))
