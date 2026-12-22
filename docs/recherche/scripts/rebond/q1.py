# Rebond rapide : après la bougie i clôturée, achat à l'ouverture suivante. Résultat net selon objectif / durée / stop.
import pickle,numpy as np,pandas as pd,numba as nb,warnings,sys; warnings.filterwarnings('ignore')
O=pickle.load(open('data/all.pkl','rb')); FEE=.001
@nb.njit(cache=True)
def out(o,h,l,c,tp,T,sl):
    n=len(c); r=np.full(n,np.nan); hit=np.full(n,np.nan); th=np.full(n,np.nan); G=(1+tp)/(1-FEE)**2
    for i in range(n-T-1):
        e=o[i+1]; t=e*G; s=e*(1-sl) if sl>0 else 0.; x=-1.
        for j in range(i+1,i+T+1):
            if l[j]<=s: x=min(o[j],s); hit[i]=0; th[i]=j-i; break
            if h[j]>=t and j>i+1 or (j==i+1 and h[j]>=t and c[j]>o[j]): x=t; hit[i]=1; th[i]=j-i; break
        if x<0: x=c[i+T]; hit[i]=0; th[i]=T
        r[i]=x/e*(1-FEE)**2-1
    return r,hit,th
def P(s):
    d=O[s]['d']; return [d[k].values.astype(float) for k in('open','high','low','close')]
if __name__=='__main__':
    D={s:P(s) for s in O}
    RULES=[(.01,24,0),(.015,24,0),(.01,48,0),(.015,48,0),(.02,72,0),(.015,48,.03),(.02,72,.04),(.03,72,0),(.02,168,0)]
    R={(s,k):out(*D[s],*k) for s in O for k in RULES}
    C={}
    for s in O:
        F=O[s]['F']; o,h,l,c=[pd.Series(x) for x in D[s]]
        dip24=(c/F.hi24p-1)*100; z=dip24/(F.vol24*np.sqrt(24)*.6); hi72=h.rolling(72).max(); dip72=(c/hi72-1)*100
        up1=c>o; stg=F.stM; green=(c>o)&(c.shift(1)<o.shift(1))
        C[s]={
         'tout moment':c>0,'repli 24h ≥2%':dip24<-2,'≥3%':dip24<-3,'≥4%':dip24<-4,'≥5%':dip24<-5,'≥7%':dip24<-7,'≥10%':dip24<-10,
         'repli z<-1':z<-1,'z<-1.5':z<-1.5,'RSI1h<30':F.rsi1h<30,'RSI1h<25':F.rsi1h<25,'RSI1h<20':F.rsi1h<20,'RSI4h<30':F.rsi4h<30,'RSI1h<30 + stage1/2':(F.rsi1h<30)&stg.isin([1,2]),'RSI1h<30 + stage4':(F.rsi1h<30)&(stg==4),
         'RSI1h<30 + RSI j>50':(F.rsi1h<30)&(F.rsid>50),'RSI1h<30 + RSI j<35':(F.rsi1h<30)&(F.rsid<35),'≥5% + stage2 30s':(dip24<-5)&(F.stL==2),'≥5% + stage4 30s':(dip24<-5)&(F.stL==4),
         'dip72≥8%':dip72<-8,'dip72≥12%':dip72<-12,'climax: chute 4h>4% vol x3':(F.roc4<-4)&(F.volr24>1.5),'chute 4h>3% + bougie verte':(F.roc4<-3)&up1,'chute 4h>3%':F.roc4<-3,'chute 4h>5%':F.roc4<-5,
         'sweep 7j':F.sweep7==1,'sweep 20j':F.sweep20==1,'marché agité vol24>1.2':F.vol24>1.2,'agité + repli≥3':(F.vol24>1.2)&(dip24<-3),'hausse 24h>3%':F.roc24>3,'cassure haut 24h':c>F.hi24p,'cassure + stage2':(c>F.hi24p)&(stg==2)}
    cut=pd.Timestamp('2023-01-01').timestamp()
    for k in RULES:
        print('\nTP +%.1f%% net, durée max %dh, stop %s'%(k[0]*100,k[1],k[2] or 'aucun')); print('concept'.ljust(32),'BTC17-22   BTC23-26   ETH17-22   ETH23-26   (réussite %, gain moyen % net, n/an)')
        for nm in C['BTC']:
            row=[]
            for s in O:
                r,hit,th=R[(s,k)]; t=O[s]['d'].time.values; m0=C[s][nm].fillna(False).values&~np.isnan(r)
                for a,b in((0,cut),(cut,9e18)):
                    m=m0&(t>=a)&(t<b); row.append('%2.0f%% %+.2f %5d'%(100*hit[m].mean(),100*r[m].mean(),m.sum()/(5.4 if a==0 else 4)) if m.sum()>20 else '      -       ')
            if k in RULES[1:2]+RULES[3:5]+RULES[6:7]: print(nm.ljust(32),' | '.join(row))
