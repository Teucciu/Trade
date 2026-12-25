import sys;sys.path.insert(0,'../r35')
from ev import *;import dat
sh=int(sys.argv[1]) if len(sys.argv)>1 else 0
OB,OE=dat.onchain('btc'),dat.onchain('eth');m,r=dat.macro();st=dat.stable();T_=t-sh*86400;e_=eth[:,None]
def put(n,x):GR2[n]=x.astype(float)
for k,lb in(('val','valeur des détenteurs (MVRV)'),('flux','flux vers les plateformes'),('act','activité, mineurs')):
    b,e=dat.at(OB[k],T_,48),dat.at(OE[k],T_,48);w=max(b.shape[1],e.shape[1]);p=lambda x:np.pad(x,((0,0),(0,w-x.shape[1])),constant_values=np.nan)
    put(lb,np.c_[np.where(e_,p(e),p(b)),b])
put('stablecoins',dat.at(st,T_,48));put('bourse (VIX, S&P, Nasdaq)',dat.at(m,T_,38));put('dollar et taux',dat.at(r,T_,38+24*0))
G_=list(GR2);put('blockchain : tout',np.hstack([GR2[g] for g in G_[:4]]));put('bourse + dollar + taux',np.hstack([GR2[g] for g in G_[4:6]]));put('tout',np.hstack([GR2[g] for g in G_[:6]]))
if __name__=='__main__':
    R=run(list(GR2));pickle.dump(R,open(f'../r35/c1-{sh}.pkl','wb'));print('décalage',sh,'jours');report(R)
