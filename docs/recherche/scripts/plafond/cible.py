# argent : objectif de vente fixe ou selon l'agitation, et choix BTC / ETH ; un seul achat à la fois (ALL IN), jamais de vente à perte, zone >= 80 %, ordre refait chaque heure
import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');from lib import *;from t3 import deepzone
import pandas as pd;I={k:i for i,k in enumerate(FS)};X={}
for s in('BTC','ETH'):
    t,o,x,C=load(s);H=h1(s);i=np.searchsorted(H['t'],t);X[s]=dict(t=t,o=o,h=H['h'][i],l=H['l'][i],c=H['c'][i],sg=np.exp(x[:,I['fv']])*np.sqrt(72),z=deepzone(C,80.),C=C)
T=np.intersect1d(X['BTC']['t'],X['ETH']['t'])
for s in X:k=np.searchsorted(X[s]['t'],T);X[s]={a:b[k] for a,b in X[s].items() if a!='t'}
def run(tgt,t0,t1,choix='premier',cryptos=('BTC','ETH'),cap=5000.):
    a,b=np.searchsorted(T,[t0,t1]);pos=None;gain=0.;n=0;hold=[];worst=0
    for k in range(a,b):
        if pos:
            s,f,g,k0=pos
            if X[s]['h'][k]>=g:gain+=cap*(g/f*.999**2-1);n+=1;hold.append(k-k0);pos=None
            else:worst=max(worst,1-X[s]['l'][k]/f)
            continue
        c=[s for s in cryptos if np.isfinite(X[s]['z'][k]) and X[s]['l'][k]<=X[s]['o'][k]*(1-X[s]['z'][k]/100)]
        if not c:continue
        if len(c)>1:
            if choix=='chance':c.sort(key=lambda s:-interp(X[s]['C'][k:k+1],np.array([X[s]['z'][k]]))[0]-X[s]['C'][k,0]*1e-3)
            if choix=='calme':c.sort(key=lambda s:X[s]['sg'][k])
            if choix=='agité':c.sort(key=lambda s:-X[s]['sg'][k])
        s=c[0];f=X[s]['o'][k]*(1-X[s]['z'][k]/100);u=tgt(X[s]['sg'][k]);pos=(s,f,f*(1+u/100)/.999**2,k)
        if X[s]['c'][k]>=pos[2]:gain+=cap*u/100;n+=1;hold.append(0);pos=None
    if pos:gain+=cap*(X[pos[0]]['c'][b-1]/pos[1]*.999**2-1)
    return gain,n,np.mean(hold)/24 if hold else 0,worst*100
if __name__=='__main__':
    # départs tous les 45 jours, périodes de 180 jours : gain moyen sur 180 j, ventes, part de périodes perdantes
    def mes(f,**k):
        o=[]
        for lo,hi in(('2020-07-01','2024-01-01'),('2024-01-01','2026-12-15')):
            r=np.array([run(f,s_,s_+180*86400,**k) for s_ in np.arange(pd.Timestamp(lo).timestamp(),pd.Timestamp(hi).timestamp()-180*86400,30*86400)]);o.append(f'{r[:,0].mean():+6.0f} € ({r[:,1].mean():4.1f} ventes, {r[:,2].mean():4.1f} j, perd. {100*(r[:,0]<0).mean():2.0f} %, pire {np.quantile(r[:,0],.1):+5.0f})')
        return ' || '.join(o)
    print('par période de 180 j, 5 000 €, ALL IN'.ljust(32),'2020-23 || 2024-26')
    for n,f in {'+2 % fixe':lambda s:2,'+1,5 %':lambda s:1.5,'+3 %':lambda s:3,'+4 %':lambda s:4,'agitation x 0,25':lambda s:np.clip(.25*s,1,6),'agitation x 0,35':lambda s:np.clip(.35*s,1,6),'agitation x 0,5':lambda s:np.clip(.5*s,1,8),'agitation x 0,7':lambda s:np.clip(.7*s,1,10),'inverse (calme = plus haut)':lambda s:np.clip(14/s,1,6)}.items():print(n.ljust(32),mes(f))
    print('choix quand les deux touchent, +2 %')
    for c in('premier','chance','calme','agité'):print(c.ljust(32),mes(lambda s:2,choix=c))
    for c in('BTC','ETH'):print((c+' seulement').ljust(32),mes(lambda s:2,cryptos=(c,)))
