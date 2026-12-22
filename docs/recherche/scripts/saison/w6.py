# Variables « calendrier + agitation prévue », version app : profil heure-de-semaine et coefficients HAR figés à chaque semestre
import sys;from w1 import *;import t12;from t12 import O,init,redef,FULL
from scipy.stats import norm
SEM=[pd.Timestamp(f'{y}-{m}-01').timestamp() for y in(2018,2019) for m in('01','07')]+cuts()
HAR=['rv6','rv24','rv72','rv168','rv720','r24','r24a','s72']
def prof(t,lr,a,b): # moyenne sur [a,b[ par heure de la semaine (0 = lundi 0 h UTC), lissée sur 3 h
    m=(t>=a)&(t<b);how=((t[m]//3600)+72)%168;s=np.bincount(how,lr[m],168)/np.maximum(np.bincount(how,minlength=168),1);s=(s+np.roll(s,1)+np.roll(s,-1))/3;return s/s.mean()
def ext2(s,par=None):
    d=O[s]['d'];h,l,c=[d[k].astype(float) for k in('high','low','close')];t=d.time.values;n=len(t);x=(np.log(h/l)**2/(4*np.log(2)));lr=np.clip((x/x.rolling(168).mean()).fillna(1).values,0,12);F=pd.DataFrame(index=range(n))
    for w in(6,24,72,168,720): F[f'rv{w}']=(.5*np.log(x.rolling(w).mean())+np.log(100)).shift(1)
    r=((c.shift(1)/c.shift(25)-1)*100).clip(-20,20);F['r24']=r;F['r24a']=r.abs();how=((t//3600)+72)%168;F['s72']=np.nan;F['fv']=np.nan;y=(.5*np.log(x[::-1].rolling(72).mean()[::-1])+np.log(100)).values;Q=[]
    for a,b in zip(SEM[:-1],SEM[1:]):
        p=prof(t,lr,a-364*86400,a-3600*2);c2=np.r_[p,p,p];cs=np.r_[0,np.cumsum(c2)];S72=np.log((cs[np.arange(168)+72]-cs[np.arange(168)])/72);z=(t>=a)&(t<b);Q.append((a,b,p,S72));F.loc[z,'s72']=S72[how[z]]
    z=t<SEM[0];F.loc[z,'s72']=0.
    X=np.c_[F[HAR].values,np.ones(n)];ok=np.isfinite(X).all(1)&np.isfinite(y);o=[]
    for a,b,p,S72 in Q:
        tr=ok&(t<a-73*3600);tr=tr if tr.sum()>3000 else ok&(t<t[0]+86400*200);k=np.linalg.lstsq(X[tr],y[tr],rcond=None)[0];z=(t>=a)&(t<b);F.loc[z,'fv']=X[z]@k;o.append(dict(a=a,p=p,k=k))
    F['fr']=F.fv-F.rv24;F['sg']=np.exp(F.fv)*np.sqrt(72);F['zt']=2.2/F.sg;return F,o
K=['fv','zt','dz']
def data():
    init();redef();B=[]
    for s in('BTC','ETH'): F,_=ext2(s);m=(A.sy==s).values;i=np.searchsorted(O[s]['d'].time.values,A.t.values[m]);x=F[['s72','fv','fr','zt','sg','rv72','rv168']].iloc[i];x.index=A.index[m];B.append(x)
    B=pd.concat(B).sort_index()
    for k in('s72','fv','fr','zt','sg','rv72','rv168'): A[k]=B[k].astype('float32')
    A['dz']=(A.d/A.sg).astype('float32')
def recw(a,h): w=wts(a)*.5**((a.t.max()-a.t.values)/(365*86400*h));return w/w.mean()
def R(ex,ex8,h=4,**k): return lambda a,b:ens(a,b,ex,ex8,w=recw(a,h) if h else None,**k)
B5=K+['s72','fr']
SETS={'1':{'compact':R(B5,K,0),'compact 4a':R(B5,K,4),'compact 3a':R(B5,K,3),'compact 4a lin8 sans':R(B5,None,4)},'2':{'app 4a':R([],None,4),'compact+wk,h 4a':R(B5+['wk','hs','hc'],K,4),'compact+rv 4a':R(B5+['rv72','rv168'],K,4),'compact 6a':R(B5,K,6)}}
if __name__=='__main__':
    data();o=run(SETS[sys.argv[1]],procs=2);w=pd.read_pickle(R16+'w1.pkl');o={'app':w['app'],'saison+agit+8':w['saison+agit+8'],**o};rep(o,'app');pd.to_pickle(o,R16+f'w6_{sys.argv[1]}.pkl')
