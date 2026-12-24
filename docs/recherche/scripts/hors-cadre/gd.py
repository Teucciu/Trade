# presse mondiale (GDELT, un fichier par jour) : articles crypto, ton, mots du titre
import urllib.request,zipfile,io,re,time,datetime as dt,json,sys
from concurrent.futures import ProcessPoolExecutor
K=re.compile(rb'bitcoin|crypto|ethereum|\bbtc\b|blockchain|binance|coinbase|stablecoin|tether');W={k:re.compile(v) for k,v in dict(peur=rb'crash|plung|hack|\bban|lawsuit|fraud|scam|fear|sell-?off|collapse|bankrupt|tumble|slump|drop|fall|sink|stolen|warn|risk|sue|charge',joie=rb'rally|rallies|soar|surge|record|all-time|bull|jump|gain|rise|climb|high|approv|adopt',rumeur=rb'rumou?r|speculat|could|might|predict|forecast|expect|may-|reportedly|sources',etat=rb'\bsec\b|regulat|fed-|fed\b|congress|china|tax|law|etf').items()}
def day(d):
    u=f"https://storage.googleapis.com/data.gdeltproject.org/events/{d:%Y%m%d}.export.CSV.zip"
    for k in range(5):
        try:b=urllib.request.urlopen(u,timeout=60).read();break
        except urllib.error.HTTPError as e:
            if e.code==404:return str(d),None
            time.sleep(2+3*k)
        except Exception:time.sleep(2+3*k)
    else:return str(d),None
    try:z=zipfile.ZipFile(io.BytesIO(b));L=z.read(z.namelist()[0]).split(b'\n')
    except Exception:return str(d),None
    U={};tt=0.;n=0
    for l in L:
        i=l.rfind(b'\t')
        if i<0:continue
        n+=1;s=l[i+1:].lower()
        if n%20==0:
            try:tt+=float(l.split(b'\t',35)[34])
            except Exception:pass
        if K.search(s):
            try:U[s]=(float(l.split(b'\t',35)[34]),)
            except Exception:pass
    t=[v[0] for v in U.values()];r=dict(n=n,monde=tt/max(1,n//20),art=len(U),ton=sum(t)/len(t) if t else None,neg=sum(x<-3 for x in t));r.update({k:sum(1 for s in U if w.search(s)) for k,w in W.items()});return str(d),r
if __name__=='__main__':
    D=[dt.date(2017,10,1)+dt.timedelta(i) for i in range((dt.date(2026,12,22)-dt.date(2017,10,1)).days)];O={}
    with ProcessPoolExecutor(4) as e:
        for i,(d,r) in enumerate(e.map(day,D,chunksize=4)):
            O[d]=r
            if i%200==199:print(i+1,d,r,flush=True);json.dump(O,open('presse.json','w'))
    json.dump(O,open('presse.json','w'));print('fini',len(O),'manquants',sum(v is None for v in O.values()))
