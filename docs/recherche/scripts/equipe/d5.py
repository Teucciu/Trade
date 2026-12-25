# « réveil » : calme + élan 24 h et 48 h + volume 3 j ; règle figée, essayée sur 2018-19 et sur 16 autres cryptos
import json,glob,os,numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor
def load(s):
    d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))) if s in('BTC','ETH') else pd.read_pickle(f'../r15/data/alt_{s}.pkl')
    d=d.drop_duplicates('time').set_index('time');d=d.reindex(np.arange(d.index[0],d.index[-1]+1,3600));d['close']=d.close.ffill()
    for c in('open','high','low'):d[c]=d[c].fillna(d.close)
    d['volume']=d.volume.fillna(0);return d
def feats(d):
    lc=np.log(d.close);s0=np.sqrt((np.log(d.high/d.low)**2/(4*np.log(2))).rolling(168).mean());return dict(s0=s0,r24=(lc-lc.shift(24))/(s0*24**.5),r48=(lc-lc.shift(48))/(s0*48**.5),v3=np.log(d.volume.rolling(72).mean()/d.volume.rolling(168).mean()),calm=s0.rolling(8760,2000).rank(pct=True))
def sig(f,q=.4,e=.8,v=0.):return ((f['calm']<=q)&(f['r24']>=e)&(f['r48']>=e)&(f['v3']>v)).values
def first(d,u,h=96):
    o=d.open.shift(-1).values;H=d.high.values;L=d.low.values;n=len(o);f=np.zeros(n,np.int8)
    for k in range(1,h+1):
        i=np.arange(n-k);a=H[i+k]>=o[i]*(1+u+.002);b=L[i+k]<=o[i]*(1-u);f[i]=np.where(f[i]==0,np.where(a&~b,1,np.where(b&~a,-1,np.where(a&b,2,0))),f[i])
    return f
def one(s):
    d=load(s);f=feats(d);u=.02 if s in('BTC','ETH') else round(.02*float(f['s0'].median())/.0062,3);y=first(d,u);ok=np.isin(y,(1,-1));yr=pd.to_datetime(d.index,unit='s').year.values;m=sig(f);valid=f['calm'].notna().values;o=[]
    for q in range(2017,2027):
        a=m&ok&(yr==q);b=valid&ok&(yr==q)
        if b.sum()>1000:o.append((s,q,int(a.sum()),(y[a]==1).sum(),(y[b]==1).mean()))
    lc=np.log(d.close.values);op=np.log(d.open.shift(-1).values);r=[]
    for h in(24,72,168):
        z=np.full(len(lc),np.nan);z[:-h]=lc[h:]-op[:-h];r.append((np.nanmean(z[m]),np.nanmean(z[valid])))
    # débuts d'épisodes : première heure après 24 h sans signal
    st=[];l=-99
    for x in np.flatnonzero(m):
        if x-l>24:st.append(x)
        l=x
    st=np.array(st);return s,u,o,r,(len(st),(y[st]==1).sum(),np.isin(y[st],(1,-1)).sum()),len(d)
if __name__=='__main__':
    S=['BTC','ETH']+[os.path.basename(x)[4:-4] for x in sorted(glob.glob('../r15/data/alt_*.pkl')) if 'rows' not in x]
    with ProcessPoolExecutor(4) as e:R=list(e.map(one,S))
    T=[];
    for s,u,o,r,st,n in R:
        e=sum(x[3]-x[2]*x[4] for x in o);N=sum(x[2] for x in o);T+=o
        print(f'{s:5s} ±{100*u:.1f} % : {100*sum(x[3] for x in o)/max(N,1):.0f} % ({100*e/max(N,1):+.1f}, n {N}) |',' '.join(f'{x[1]%100}:{100*(x[3]/x[2]-x[4]):+.0f}' if x[2]>40 else f'{x[1]%100}:.' for x in o),'| 24 h / 3 j / 7 j',' '.join(f'{100*a:+.1f} ({100*b:+.1f})' for a,b in r),f'| débuts {st[0]} : {100*st[1]/max(st[2],1):.0f} %')
    A=[x for x in T if x[0] not in('BTC','ETH')];print('16 autres :',f'{100*sum(x[3]-x[2]*x[4] for x in A)/sum(x[2] for x in A):+.1f} pts',' '.join(f'{q}:{100*sum(x[3]-x[2]*x[4] for x in A if x[1]==q)/max(1,sum(x[2] for x in A if x[1]==q)):+.0f}' for q in range(2018,2027)))
