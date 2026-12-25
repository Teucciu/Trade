# zones autour des échéances de fin de mois : réussite réelle contre chance annoncée, et chance que le prix touche -2 % / +2 % dans les 24 h
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
def lf(y,m):
    d=pd.Timestamp(y,m,1)+pd.offsets.MonthEnd(0);return (d-pd.Timedelta(days=(d.dayofweek-4)%7)+pd.Timedelta(hours=8)).timestamp()
Ex=np.array([lf(y,m) for y in range(2018,2027) for m in range(1,13)]);dh=(t[:,None]-Ex[None])/3600;j=np.abs(dh).argmin(1);dh=dh[np.arange(len(t)),j];ok=np.isfinite(app)
for n,m in(('48 à 12 h avant',(dh>=-48)&(dh<-12)),('12 h avant',(dh>=-12)&(dh<0)),('12 h après',(dh>=0)&(dh<12)),('12 à 72 h après',(dh>=12)&(dh<72)),('tout le reste',np.abs(dh)>100)):
    o=[]
    for th in(.6,.78):
        q=ok&m&(app>=th)&(app<(.7 if th<.7 else 1));ev=len(np.unique(j[q]));o.append(f'chance {"60-70" if th<.7 else "78 et +"} % : annoncé {100*app[q].mean():.1f}, réel {100*y[q].mean():.1f} (marge ±{200*se(y[q],t[q]):.1f}, {q.sum()} cas)')
    print(f'{n:18s}',' | '.join(o))
out=[]
for s in('BTC','ETH'):
    T,O,Hh,L,C=m5(s);_,i=np.unique(T,return_index=True);T,O,Hh,L=T[i],O[i],Hh[i],L[i];r=[]
    for grp,E_ in(('fin de mois',Ex),('autres vendredis',np.setdiff1d(np.arange(pd.Timestamp('2020-07-03 08:00').timestamp(),1797e6,604800),Ex))):
        z=[]
        for e in E_:
            for lab,a,b in(('6 h avant',-6*3600,0),('24 h après',0,86400)):
                k,l=np.searchsorted(T,[e+a,e+b])
                if k>=0 and l<len(T) and e+a>=T[0] and l-k>10:z.append((lab,100*(Hh[k:l].max()/O[k]-1),100*(L[k:l].min()/O[k]-1)))
        for lab in('6 h avant','24 h après'):
            w=np.array([q[1:] for q in z if q[0]==lab]);print(f'{s} {grp:17s} {lab:10s} n {len(w)} : plus haut médian {np.median(w[:,0]):+.1f} %, plus bas médian {np.median(w[:,1]):+.1f} % | touche +2 % {100*(w[:,0]>=2).mean():.0f} %, -2 % {100*(w[:,1]<=-2).mean():.0f} %, -6,5 % {100*(w[:,1]<=-6.5).mean():.0f} %')
