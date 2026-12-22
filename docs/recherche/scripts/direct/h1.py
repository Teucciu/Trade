# Méthodes de formation × 4 unités de temps × filtre de l'unité supérieure × 2 sens. Entrée à l'ouverture suivante.
# Résultat = rendement net au bout de H bougies MOINS la moyenne de toutes les entrées de la même période (mois), t de Student par semaine.
import numpy as np,pandas as pd,warnings;from f import load;from concurrent.futures import ProcessPoolExecutor;warnings.filterwarnings('ignore')
TF={'15m':3,'1h':12,'4h':48,'1j':288};UPT={'15m':'1h','1h':'4h','4h':'1j','1j':'1j'};S=pd.Series
def bars(d,k):
    n=len(d['t']);st=int(((k*300-d['t'][0]%(k*300))%(k*300))//300);g=(d['t']//(k*300)).astype(int);x=pd.DataFrame({q:d[q] for q in('t','o','h','l','c','v','tb')}).groupby(g).agg(t=('t','first'),o=('o','first'),h=('h','max'),l=('l','min'),c=('c','last'),v=('v','sum'),tb=('tb','sum'));return x.iloc[:-1].reset_index(drop=True)
ema=lambda s,n:s.ewm(span=n,adjust=False).mean()
def trend(b): e=ema(b.c,50);return np.where((b.c>e)&(e>e.shift(5)),1,np.where((b.c<e)&(e<e.shift(5)),-1,0))
def pats(b,tf):
    # chaque signal est connu à la clôture de la bougie ; + = haussier, − = baissier (miroir)
    P={};o,h,l,c,v=b.o,b.h,b.l,b.c,b.v;r=(h-l).replace(0,np.nan);A=(h-l).rolling(14).mean();body=(c-o).abs();vz=v/v.rolling(50).mean()
    d=c.diff();up=d.clip(lower=0).ewm(alpha=1/14).mean();dn=(-d.clip(upper=0)).ewm(alpha=1/14).mean();rsi=100-100/(1+up/dn);m=c.rolling(20).mean();sd=c.rolling(20).std();e9,e21,e50,e200=[ema(c,k) for k in(9,21,50,200)]
    mac=ema(c,12)-ema(c,26);sig=ema(mac,9);H20,L20,H50,L50=h.shift(1).rolling(20).max(),l.shift(1).rolling(20).min(),h.shift(1).rolling(50).max(),l.shift(1).rolling(50).min();cvd=(2*b.tb-v).cumsum();X=lambda a,b_:(a>b_)&(a.shift(1)<=b_.shift(1))
    add=lambda n,u,q:P.update({n:(np.asarray(u.fillna(False),bool),np.asarray(q.fillna(False),bool))})
    add('RSI < 30 / > 70',X(S(30.,c.index),rsi),X(rsi,S(70.,c.index)));add('RSI repasse 30 / 70',X(rsi,S(30.,c.index)),X(S(70.,c.index),rsi))
    add('Bollinger dehors',c<m-2*sd,c>m+2*sd);add('Bollinger rentre',(c>m-2*sd)&(c.shift(1)<(m-2*sd).shift(1)),(c<m+2*sd)&(c.shift(1)>(m+2*sd).shift(1)))
    bw=(sd/m);sq=bw.shift(1)<bw.shift(1).rolling(120).quantile(.15);add('squeeze puis cassure',sq&(c>m+2*sd),sq&(c<m-2*sd))
    add('EMA 9/21 croise',X(e9,e21),X(e21,e9));add('EMA 50/200 croise',X(e50,e200),X(e200,e50));add('MACD croise',X(mac,sig),X(sig,mac))
    add('repli sur EMA 21 en tendance',(e21>e50)&(e50>e200)&(l<=e21)&(c>e21),(e21<e50)&(e50<e200)&(h>=e21)&(c<e21))
    add('cassure 20 (Donchian)',(c>H20)&(c.shift(1)<=H20.shift(1)),(c<L20)&(c.shift(1)>=L20.shift(1)));add('cassure 50 + volume',(c>H50)&(vz>1.5),(c<L50)&(vz>1.5))
    add('prise de liquidité 20',(l<L20)&(c>L20),(h>H20)&(c<H20));add('prise de liquidité 50 + volume (spring)',(l<L50)&(c>L50)&(vz>1.5),(h>H50)&(c<H50)&(vz>1.5))
    swu=((l<L20)&(c>L20)).rolling(6).max().shift(1)>0;swd=((h>H20)&(c<H20)).rolling(6).max().shift(1)>0;h5,l5=h.shift(1).rolling(5).max(),l.shift(1).rolling(5).min();add('liquidité puis changement de structure',swu&(c>h5)&(c.shift(1)<=h5.shift(1)),swd&(c<l5)&(c.shift(1)>=l5.shift(1)))
    fu=(l>h.shift(2))&(body.shift(1)>A);fd=(h<l.shift(2))&(body.shift(1)>A)
    tu=S(np.where(fu,l,np.nan)).ffill(limit=30).shift(1);bu=S(np.where(fu,h.shift(2),np.nan)).ffill(limit=30).shift(1);td=S(np.where(fd,h,np.nan)).ffill(limit=30).shift(1);bd=S(np.where(fd,l.shift(2),np.nan)).ffill(limit=30).shift(1)
    add('retour dans un FVG',(l<=tu)&(c>bu)&(l.shift(1)>tu.shift(1)),(h>=td)&(c<bd)&(h.shift(1)<td.shift(1)))
    iu=(c>o)&(body>1.5*A)&(c>h.shift(1).rolling(10).max());id_=(c<o)&(body>1.5*A)&(c<l.shift(1).rolling(10).min());ob=S(np.where(iu,h.shift(1),np.nan)).ffill(limit=40).shift(1);obl=S(np.where(iu,l.shift(1),np.nan)).ffill(limit=40).shift(1);os_=S(np.where(id_,l.shift(1),np.nan)).ffill(limit=40).shift(1);osh=S(np.where(id_,h.shift(1),np.nan)).ffill(limit=40).shift(1)
    add('retour sur order block',(l<=ob)&(c>obl)&(l.shift(1)>ob),(h>=os_)&(c<osh)&(h.shift(1)<os_))
    add('avalement',(c>o)&(c.shift(1)<o.shift(1))&(c>o.shift(1))&(o<=c.shift(1))&(body>A*.7),(c<o)&(c.shift(1)>o.shift(1))&(c<o.shift(1))&(o>=c.shift(1))&(body>A*.7));add('marteau / étoile',((np.minimum(o,c)-l)/r>.6)&(r>A)&(l<=L20),((h-np.maximum(o,c))/r>.6)&(r>A)&(h>=H20))
    rl=rsi.shift(1).rolling(20).min();rh=rsi.shift(1).rolling(20).max();add('divergence RSI',(l<L20)&(rsi>rl+5),(h>H20)&(rsi<rh-5))
    cl=cvd.shift(1).rolling(20).min();ch=cvd.shift(1).rolling(20).max();add('divergence flux (CVD)',(l<L20)&(cvd>cl),(h>H20)&(cvd<ch));im=(2*b.tb-v)/v;iz=(im-im.rolling(200).mean())/im.rolling(200).std();add('flux acheteur / vendeur extrême',iz>2,iz<-2);add('absorption (flux contre bougie)',(iz<-1.5)&(c>=o),(iz>1.5)&(c<=o))
    add('volume extrême, bougie rouge/verte',(vz>3)&(c<o),(vz>3)&(c>o));add('3 bougies de suite',((c<o).rolling(3).sum()==3),((c>o).rolling(3).sum()==3))
    hi=h.rolling(100).max();lo=l.rolling(100).min();q=(hi-c)/(hi-lo);ih=h.rolling(100).apply(np.argmax,raw=True,engine='numba');il=l.rolling(100).apply(np.argmin,raw=True,engine='numba')
    add('Fibonacci 61,8–78,6 %',(il<ih)&q.between(.618,.786)&(c>o)&(c.shift(1)<o.shift(1)),(ih<il)&(1-q).between(.618,.786)&(c<o)&(c.shift(1)>o.shift(1)));add('faux Fibonacci 40–57 %',(il<ih)&q.between(.40,.57)&(c>o)&(c.shift(1)<o.shift(1)),(ih<il)&(1-q).between(.40,.57)&(c<o)&(c.shift(1)>o.shift(1)))
    vw=(c*v).rolling(50).sum()/v.rolling(50).sum();add('loin du VWAP 50',c<vw-2.5*A,c>vw+2.5*A)
    if tf!='1j':
        day=(b.t//86400);dh=b.groupby(day).h.max().shift(1);dl=b.groupby(day).l.min().shift(1);ph=day.map(dh);pl=day.map(dl);add('plus bas / haut de la veille balayé',(l<pl)&(c>pl)&(l.shift(1)>=pl),(h>ph)&(c<ph)&(h.shift(1)<=ph));hr=(b.t//3600)%24
        if tf!='4h': kz=hr.isin([7,8,9,13,14,15]);add('liquidité 20 en killzone',(l<L20)&(c>L20)&kz,(h>H20)&(c<H20)&kz);add('retour FVG en killzone',(l<=tu)&(c>bu)&(l.shift(1)>tu.shift(1))&kz,(h>=td)&(c<bd)&(h.shift(1)<td.shift(1))&kz)
    return P
def job(tf):
    R=[];C=pd.Timestamp('2024-01-01').timestamp()
    for s in('BTC','ETH'):
        d=load(s);b=bars(d,TF[tf]);u=bars(d,TF[UPT[tf]]);w=TF[UPT[tf]]*300;tr=S(trend(u),index=u.t+w).reindex(b.t+TF[tf]*300,method='ffill').fillna(0).values;P=pats(b,tf);lo=np.log(b.o.values);n=len(b);per=pd.to_datetime(b.t,unit='s').dt.strftime('%Y-%m').values;wk=(b.t.values//604800).astype(int)
        for H in(4,12,24):
            f=np.full(n,np.nan);f[:n-H-1]=(lo[H+1:]-lo[1:n-H])*100;f=f-S(f).groupby(per).transform('mean').values;f[:250]=np.nan
            for nm,(pu,pd_) in P.items():
                for side,m in((1,pu),(-1,pd_)):
                    for fl,g in(('',True),('unité sup. d’accord',tr==side),('unité sup. contraire',tr==-side)):
                        i=np.where(m&g&~np.isnan(f))[0];R.append((tf,nm,side,fl,H,s,f[i]*side,wk[i],b.t.values[i]>=C))
    Z={}
    for *k,s,x,w,te in R: Z.setdefault(tuple(k),[]).append((x,w,te))
    out=[]
    for k,L in Z.items():
        x=np.concatenate([a for a,_,_ in L]);w=np.concatenate([a for _,a,_ in L]);te=np.concatenate([a for _,_,a in L]);q=[]
        for z in(~te,te):
            if z.sum()<30: q+=[0,np.nan,np.nan];continue
            g=pd.DataFrame(dict(x=x[z],w=w[z])).groupby('w').x.sum();q+=[int(z.sum()),x[z].mean(),g.sum()/np.sqrt((g**2).sum())]
        out.append((*k,*q))
    return out
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: O=sum(ex.map(job,TF),[])
    T=pd.DataFrame(O,columns=['tf','methode','sens','filtre','H','n1','m1','t1','n2','m2','t2']);T.to_pickle('data/h1.pkl');V=T.dropna();pd.set_option('display.width',220,'display.max_rows',200,'display.max_colwidth',45)
    print(len(V),'règles testées ; |t|>2 en recherche :',(V.t1>2).sum(),'bonnes,',(V.t1<-2).sum(),'mauvaises (hasard : ~',round(len(V)*.023),'de chaque)')
    G=V[V.t1>2];print('parmi les bonnes, encore >0 en 2024-26 :',round(100*(G.m2>0).mean()),'% ; t2>2 :',(G.t2>2).sum(),'; corrélation t1/t2 :',round(V.t1.corr(V.t2),3))
    B=V[V.sens==1];g=B[B.t1>2];print('achats seulement :',len(B),'règles,',len(g),'bonnes, encore >0 :',round(100*(g.m2>0).mean()),'%');print('\nAchats confirmés (t1>2, t2>1) :');print(B[(B.t1>2)&(B.t2>1)].sort_values('t2',ascending=False).head(25).round(2).to_string(index=False))
    print('\nPar filtre d’unité supérieure (achats, moyenne des t) :');print(B.groupby(['tf','filtre'])[['m1','t1','m2','t2']].mean().round(3).to_string())
