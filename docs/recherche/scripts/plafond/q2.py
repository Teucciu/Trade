import sys;sys.argv=['x','0'];from q1 import *
R={**pd.read_pickle('../r22/q1_1.pkl'),**pd.read_pickle('../r22/q1_2.pkl')};mo=np.array(pd.to_datetime(t,unit='s').year*12+pd.to_datetime(t,unit='s').month);yr=pd.to_datetime(t,unit='s').year.values
def diff(v,a,b): # moyenne(a)-moyenne(b), erreur par mois
    x=np.where(a,(v-v[a].mean())/a.sum(),0)-np.where(b,(v-v[b].mean())/b.sum(),0);k=np.bincount(mo-mo.min(),x);d=v[a].mean()-v[b].mean();return f'{d:+.2f} (t {d/np.sqrt((k**2).sum()):+.1f})'
if __name__=='__main__':
    PER=(('2020-23',(t>=E[0])&(t<1704067200)),('2024-26',t>=1704067200))
    for n,v in R.items():
        print('\n'+n)
        for nm,M in PER:
            m=M&(app>=.77);q=np.median(v[m]);a,b=m&(v>=q),m&(v<q);f=lambda z:f'chance {100*app[z].mean():.0f}, vendu en 3 j {100*(ts[z]<72).mean():.0f} %, 7 j {100*(ts[z]<168).mean():.0f}, 30 j {100*(ts[z]<720).mean():.0f}, baisse moy {dd[z].mean():.1f} %'
            print(f'  {nm} moitié haute : {f(a)}\n          moitié basse : {f(b)}\n          écart rendement 24 h {diff(r[24],a,b)} 3 j {diff(r[72],a,b)} 7 j {diff(r[168],a,b)} | vendu 30 j {diff(100.*(ts<720),a,b)} | baisse {diff(dd,a,b)}')
    v=R['r72'];print('\nr72 par année et par crypto (haut − bas, 7 j | vendu en 7 j)')
    for y_ in range(2020,2027):
        o=[]
        for nm,z in(('BTC',~eth),('ETH',eth)):
            m=(yr==y_)&(app>=.75)&z&np.isfinite(v)
            if m.sum()<150:o.append(f'{nm} - n {m.sum()}');continue
            q=np.median(v[m]);a,b=m&(v>=q),m&(v<q);o.append(f'{nm} n {m.sum()} {r[168][a].mean()-r[168][b].mean():+.1f} | {100*((ts[a]<168).mean()-(ts[b]<168).mean()):+.0f}')
        print(' ',y_,' || '.join(o))
