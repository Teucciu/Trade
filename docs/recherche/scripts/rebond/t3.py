# Schémas répétés : après une chute (en % ou en multiple de l'agitation), acheter tout de suite ou attendre un signal de retournement ? Vente +2 % net, sinon au marché après 7 j.
import pickle,numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
from t1 import O,out,feats
R=[]
for s in('BTC','ETH'):
    d=O[s]['d'];F=feats(s);o,h,l,c,v=[d[k].astype(float) for k in('open','high','low','close','volume')];y,r=out(o.values,h.values,l.values,c.values,.02,168);y3,_=out(o.values,h.values,l.values,c.values,.02,72)
    vol=F.vol24;dep=-F.hi24p;n6=l.rolling(6).min();old=l.shift(6).rolling(72).min()
    Q=pd.DataFrame(dict(t=d.time,s=s,y=y,y3=y3,r=r));B=lambda x:x.fillna(False)
    Q['tout']=True
    Q['repli 24h ≥3%']=B(dep>=3);Q['repli ≥5%']=B(dep>=5);Q['repli ≥8%']=B(dep>=8)
    Q['repli ≥5 × agitation']=B(dep/vol>=5)
    Q['cassure puis reprise du bas 72h']=B((n6<old)&(c>old)&(dep>=3))
    Q['sous le bas 72h (pas encore repris)']=B((c<old)&(dep>=3))
    Q['1re bougie verte après 3 rouges, repli ≥3%']=B((c>o)&(F.down.shift(1)>=3)&(dep>=3))
    Q['clôture > haut précédent, repli ≥4%']=B((c>h.shift(1))&(c.shift(1)<=h.shift(2))&(dep>=4))
    Q['remonte ≥1% du bas 6h, repli ≥4%']=B((c/n6-1>=.01)&(c/n6-1<.02)&(dep>=4))
    Q['volume ×4 et mèche basse, repli ≥3%']=B((F.vspike6>=4)&(dep>=3)&(((np.minimum(o,c)-l)/(h-l)).rolling(3).max()>.5))
    Q['volume ×5 en 6h, repli ≥4%']=B((F.vspike6>=5)&(dep>=4))
    Q['RSI2 <5']=B(F.rsi2<5);Q['RSI2 <5, repli ≥3%']=B((F.rsi2<5)&(dep>=3));Q['RSI2(4h)<10, RSI jour<40']=B((F.rsi2_4h<10)&(F.rsid<40))
    Q['bande basse 20h <-2σ']=B(F.bb20<-2);Q['bande basse 168h <-2σ']=B(F.bb168<-2);Q['sous VWAP24 ≥3%']=B(F.vwap24<=-3)
    Q['double creux 72h (±0,7%)']=B((abs(l/old-1)<.007)&(c>old)&(F.low_age.shift(1)>12)&(dep>=2))
    Q['bas LGS : retour sur bas 7j ±0,7%']=B((abs(l/l.shift(24).rolling(168).min()-1)<.007)&(c>o))
    Q['21h-23h UTC']=((d.time//3600)%24).isin([20,21,22]);Q['repli ≥3% à 20-23h UTC']=Q['21h-23h UTC']&(dep>=3)
    Q['agitation forte (≥1,2%/h)']=B(vol>=1.2);Q['agitation forte + repli ≥5%']=B((vol>=1.2)&(dep>=5))
    R.append(Q)
D=pd.concat(R);D=D[D.y.notna()];a=D.t<pd.Timestamp('2020-07-01').timestamp();b=(~a)&(D.t<pd.Timestamp('2024-01-01').timestamp());c_=D.t>=pd.Timestamp('2024-01-01').timestamp()
print(f"{'':42s} {'2017-mi2020':>28s} {'mi2020-2023':>28s} {'2024-2026':>28s}   (% du temps, réussite 3 j / 7 j, gain moyen)")
for k in [x for x in D.columns if x not in('t','s','y','y3','r')]:
    t=''
    for z in(a,b,c_): m=z&D[k];t+=f' {100*m.sum()/z.sum():5.1f}% {100*D.y3[m].mean():3.0f}/{100*D.y[m].mean():3.0f}% {100*D.r[m].mean():+6.2f}%'
    print(f'{k:42s}{t}')
