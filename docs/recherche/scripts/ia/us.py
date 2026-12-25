# mèches : à chaque creux de 5 min, combien l'USDC descend-il plus bas que l'USDT ramené en USDC (rapport des 3 dernières clôtures d'une heure, comme l'app) ?
import numpy as np,pandas as pd
def ld(s):a=np.fromfile(f'o5-{s}.bin').reshape(-1,6);return pd.DataFrame(a,columns=list('tohlcv')).drop_duplicates('t').set_index('t')
def pair(c):
    a=ld(c+'-USDT').join(ld(c+'-USDC'),lsuffix='t',rsuffix='c',how='inner');a=a.reindex(np.arange(a.index[0],a.index[-1]+1,300.));h=a[a.index%3600==3300][['ct','cc']];r=(h.cc/h.ct);k=pd.concat([r,r.shift(1),r.shift(2)],axis=1).median(axis=1);k.index=k.index+300;a['kk']=k.reindex(a.index).ffill();return a
if __name__=='__main__':
    for c in('BTC','ETH'):
        a=pair(c);dl=100*(a.lc/(a['lt']*a.kk)-1);dh=100*(a.hc/(a.ht*a.kk)-1);fall=100*(a['lt']/a.ct.shift(12)-1);up=100*(a.ht/a.ct.shift(12)-1);l72=a['lt'].rolling(864).min();h72=a.ht.rolling(864).max();per=pd.cut(a.index,[0,pd.Timestamp('2026-02-01').timestamp(),pd.Timestamp('2026-07-01').timestamp(),9e18],labels=['août-janv','févr-juin','juil-déc'])
        print(c,len(a),'manquants',a.ot.isna().sum(),'volume USDC / USDT par période',(a.vc.groupby(per,observed=True).sum()/a.vt.groupby(per,observed=True).sum()).round(3).to_dict())
        for p in per.categories:
            m=per==p
            for n,w,d in(('toutes les bougies : plus bas',a['lt']>0,dl),('chute de 1 % ou plus en 1 h',fall<-1,dl),('chute de 2 % ou plus en 1 h',fall<-2,dl),('nouveau plus bas de 3 jours',a['lt']<=l72,dl),('plus bas de 3 j et chute de 1 %',(a['lt']<=l72)&(fall<-1),dl),('nouveau plus haut de 3 jours : plus haut',a.ht>=h72,dh),('hausse de 1 % ou plus en 1 h',up>1,dh)):
                x=d[m&w.values].dropna();print(f'  {p} {n:44s} n {len(x):6d} médiane {x.median():+.3f} % | 25 % {x.quantile(.25):+.3f} | 75 % {x.quantile(.75):+.3f} | extrêmes {x.quantile(.02):+.3f} {x.quantile(.98):+.3f}')
