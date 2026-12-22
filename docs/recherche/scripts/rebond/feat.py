import json, numpy as np, pandas as pd, numba as nb
FEE=.001; H=720
def load(sym):
    return pd.DataFrame(json.load(open(f'data/data9/{sym}USDT1h.json')))
@nb.njit(cache=True)
def cyc(o,h,l,c,entry,start):
    # cycle P1 à entry[i] (bougie i), P2/P3 à -2 %, chaque palier revendu +2 % net, palier racheté non (cycle simple)
    n=len(c); win7=np.full(n,np.nan); blk=np.full(n,np.nan); pnl30=np.full(n,np.nan); mae=np.full(n,np.nan); hit7=np.full(n,np.nan); th=np.full(n,np.nan)
    G=1.02/(0.999**2)
    for i in range(start,n-H-1):
        e=entry[i]
        if not e>0: continue
        ent=np.array([e,e*.98,e*.98*.98]); st=np.array([1,0,0]); real=0.; done=-1; lo=e; t1=-1
        for j in range(i+1,i+H+1):
            for k in range(3):
                if st[k]==1 and h[j]>=ent[k]*G: st[k]=2; real+=.02; 
                if k==0 and st[0]==2 and t1<0: t1=j-i
            for k in range(1,3):
                if st[k]==0 and st[0]==1 and l[j]<=ent[k]: st[k]=1
            if t1<0 and l[j]<lo: lo=l[j]
            if not np.any(st==1): done=j-i; break
        lat=0.
        if done<0:
            for k in range(3):
                if st[k]==1: lat+=c[i+H]*.998/ent[k]-1
        win7[i]=1. if (done>0 and done<=168) else 0.; blk[i]=1. if done<0 else 0.; pnl30[i]=(real+lat)*5500/3; mae[i]=lo/e-1
        hit7[i]=1. if (t1>0 and t1<=168) else 0.; th[i]=t1
    return win7,blk,pnl30,mae,hit7,th
def sma(s,n): return s.rolling(n,min_periods=n).mean()
def stage(px,ma,slope,th):
    up=(slope>th)&(px>ma); dn=(slope<-th)&(px<ma)
    base=pd.Series(np.where(up,2,np.where(dn,4,np.nan)),index=px.index); last=base.ffill()
    return pd.Series(np.where(up,2,np.where(dn,4,np.where(last==4,1,np.where(last==2,3,0)))),index=px.index)
def daily(d):
    g=d.assign(day=d.time//86400).groupby('day').agg(open=('open','first'),high=('high','max'),low=('low','min'),close=('close','last'),volume=('volume','sum'),tb=('tb','sum'))
    return g
def rsi(s,n):
    x=s.diff(); u=x.clip(lower=0).ewm(alpha=1/n,adjust=False).mean(); v=(-x.clip(upper=0)).ewm(alpha=1/n,adjust=False).mean(); return 100-100/(1+u/v)
def alts():
    out={}
    for a in 'BNB XRP ADA SOL DOGE LTC LINK TRX AVAX DOT BCH XLM ETC ATOM UNI NEO'.split():
        x=pd.DataFrame(json.load(open(f'data/{a}1d.json'))); out[a]=pd.Series(x.close.values,index=(x.time//86400).values)
    A=pd.DataFrame(out).sort_index(); m50=A.rolling(50,min_periods=50).mean(); v=m50.notna()
    return pd.DataFrame({'br50':((A>m50)&v).sum(axis=1)/v.sum(axis=1).replace(0,np.nan),'alt7':A.pct_change(7,fill_method=None).median(axis=1),'alt30':A.pct_change(30,fill_method=None).median(axis=1)})
def build(sym,btcD=None):
    d=load(sym); o,h,l,c,v=[d[k].astype(float) for k in ('open','high','low','close','volume')]; n=len(d); D=daily(d); day=(d.time//86400)
    # valeurs jour : dernier jour CLÔTURÉ
    def onH(s): return pd.Series(s.shift(1).reindex(day.values).values,index=d.index)
    F=pd.DataFrame(index=d.index); dc=D.close
    F['hi24p']=h.shift(1).rolling(24).max(); 
    rng=(h-l)/c; F['vol24']=rng.rolling(24).mean()*100
    r=np.log(dc).diff(); F['vold']=onH(r.rolling(30).std()*100)
    for k in (50,200): F[f'tr{k}']=c/onH(dc.shift(k-1))*100-100
    F['btc50']=onH((btcD if btcD is not None else dc).pipe(lambda s:s/s.shift(49)-1)*100)
    F['dd30']=c/h.rolling(720).max()*100-100; F['dd365']=c/h.rolling(8760,min_periods=2000).max()*100-100
    # stages : MA 150 j (30 semaines) ; version courte 30 j ; 4h ~ 200 h
    for nm,w,sl,th in (('stL',150,20,.02),('stM',50,10,.01),('stS',20,5,.005)):
        ma=sma(dc,w); s=ma/ma.shift(sl)-1; F[nm]=onH(stage(dc,ma,s,th)); F[nm+'_slope']=onH(s*100); F[nm+'_dist']=onH((dc/ma-1)*100)
        x=stage(dc,ma,s,th); F[nm+'_age']=onH((x!=x.shift()).cumsum().pipe(lambda g:x.groupby(g).cumcount()))
    # momentum
    for k in (4,12,24,72,168,336,720,2160): F[f'roc{k}']=c.pct_change(k)*100
    F['acc7']=F.roc168-F.roc168.shift(168); F['acc1']=F.roc24-F.roc24.shift(24)
    F['rsi1h']=rsi(c,14); F['rsi4h']=rsi(c,56); F['rsid']=onH(rsi(dc,14))
    e12,e26=dc.ewm(span=12).mean(),dc.ewm(span=26).mean(); m=e12-e26; hist=(m-m.ewm(span=9).mean())/dc*100; F['macdD']=onH(hist); F['macdDd']=onH(hist.diff())
    e1,e2=c.ewm(span=48).mean(),c.ewm(span=104).mean(); m=e1-e2; hist=(m-m.ewm(span=36).mean())/c*100; F['macd4']=hist; F['macd4d']=hist-hist.shift(4)
    F['eff7']=(c-c.shift(168)).abs()/c.diff().abs().rolling(168).sum()
    # accumulation : delta réel (achats agressifs - ventes agressives)
    dl=2*d.tb-v
    for k in (24,72,168,720): F[f'del{k}']=dl.rolling(k).sum()/v.rolling(k).sum()*100
    z=lambda s,w:(s-s.rolling(w).mean())/s.rolling(w).std()
    F['absorb7']=z(F.del168,2160)-z(F.roc168,2160); F['absorb1']=z(F.del24,2160)-z(F.roc24,2160)
    F['volr24']=v.rolling(24).mean()/v.rolling(720).mean(); F['volr7']=v.rolling(168).mean()/v.rolling(2160).mean()
    for k,w in (('7',168),('20',480),('60',1440)):
        mx,mn=h.rolling(w).max(),l.rolling(w).min(); F['rng'+k]=(mx/mn-1)*100; F['pos'+k]=(c-mn)/(mx-mn)
    F['tight20']=F.rng20/F.rng20.rolling(4320,min_periods=1000).median(); F['clv7']=(((c-l)-(h-c))/(h-l).replace(0,np.nan)*v).rolling(168).sum()/v.rolling(168).sum()
    F['volratio']=F.vol24/(rng.rolling(720).mean()*100)
    # manipulation
    hr=(d.time//3600)%24; F['hour']=hr; asia=hr<7
    al=l.where(asia).groupby(day).cummin().groupby(day).ffill(); ah=h.where(asia).groupby(day).cummax().groupby(day).ffill()
    F['asiaLo']=al; F['asiaHi']=ah; F['asiaR']=(ah/al-1)*100
    lo_sess=l.where(~asia).groupby(day).cummin().groupby(day).ffill(); hi_sess=h.where(~asia).groupby(day).cummax().groupby(day).ffill()
    swept=(lo_sess<al)&(~asia); sweptH=(hi_sess>ah)&(~asia)
    rec=swept&(c>al); F['amdL']=(rec&~((swept&(c>al)).shift(1).fillna(False)&(day==day.shift(1)))).astype(int)
    F['amdH']=((sweptH&(c<ah))&~((sweptH&(c<ah)).shift(1).fillna(False)&(day==day.shift(1)))).astype(int)
    for nm,w in (('1',24),('7',168),('20',480)):
        mn=l.shift(1).rolling(w).min(); mn6=l.shift(6).rolling(w).min()
        F['sweep'+nm]=((l<mn)&(c>mn)).astype(int)                       # mèche sous le plus bas, clôture au-dessus
        F['spring'+nm]=((l.rolling(6).min()<mn6*.998)&(c>mn6)&(c.shift(1)<=mn6)).astype(int) # reprise en ≤ 6 h
        F['since'+nm]=((F['sweep'+nm]|F['spring'+nm])>0).pipe(lambda s:s.groupby(s.cumsum()).cumcount()).clip(upper=500)
    F['wick']=((np.minimum(o,c)-l)/(h-l).replace(0,np.nan)).rolling(24).mean()
    # déséquilibre (FVG haussier) : low[i] > high[i-2] avec corps fort ; retour dans le dernier FVG non comblé
    F['pdl']=onH(D.low); F['pdh']=onH(D.high); F['pwl']=onH(D.low.rolling(7).min())
    F['distPDL']=(c/F.pdl-1)*100; F['dayopen']=(c/o.groupby(day).transform('first')-1)*100
    A=alts()
    for k in A: F[k]=pd.Series(A[k].shift(1).reindex(day.values).values,index=d.index)
    F['dow']=((day+4)%7)
    return d,F,D
if __name__=='__main__':
    import pickle
    bd=None; out={}
    for s in ('BTC','ETH'):
        d,F,D=build(s,bd)
        if bd is None: bd=D.close
        o,h,l,c=[d[k].values.astype(float) for k in ('open','high','low','close')]
        # A : entrée à la clôture ; B : au toucher du P1 (plus haut 24 h -2 %) sinon NaN
        A=cyc(o,h,l,c,c.copy(),0); lvl=F.hi24p.values*.98
        e=np.where(l<=lvl,np.minimum(o,lvl),np.nan); B=cyc(o,h,l,c,e,25)
        nm=('win7','blk','pnl30','mae','hit7','th')
        out[s]=dict(d=d,F=F,D=D,A=pd.DataFrame(dict(zip(nm,A))),B=pd.DataFrame(dict(zip(nm,B))),e=e)
        print(s,len(d),'touches P1',np.isfinite(e).sum(), 'base A',out[s]['A'].mean().round(3).to_dict())
    pickle.dump(out,open('data/all.pkl','wb'))
