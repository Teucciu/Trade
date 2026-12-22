# Exécution réelle : ordre posé puis ajusté le jour seulement, toutes les 8 h / 24 h (moyenne sur les heures de départ) ; ou alerte puis achat 1 h après
import q8; from q8 import *; import q6
from concurrent.futures import ProcessPoolExecutor
A,M=q5.wf(.02,72); S=q5.series(M)
RULES={'actuelle':lambda G:mk(lambda x:(P(x)>=2)&G(x)),'zone':lambda G:mk(None,S,.8,'zone'),'union':lambda G:mk(lambda x:(P(x)>=2)&G(x),S,.8,'union'),'classique':lambda G:mk(lambda x:np.ones(len(x['t']),bool))}
def lvl(x,f): v=f(x); return np.where(v['ok'],x['hi']*(1-np.asarray(v['s1'])/100),np.nan)
def back(x,lv): k=np.nan_to_num(lv,nan=-1)>0; return dict(ok=k,s1=np.where(k,(1-np.nan_to_num(lv,nan=1)/x['hi'])*100,99.))
def stale(x,lv,hours): h=((x['t']//3600)%24).astype(int); m=np.isin(h,hours); keep=pd.Series(np.where(m,np.nan_to_num(lv,nan=-1),np.nan)).ffill().values; return np.where(keep>0,keep,np.nan)
def delay(x,lv):   # la bougie i-1 a touché la zone → achat au marché à l'ouverture de i, si pas plus de 0,5 % au-dessus du niveau
    hit=np.r_[False,(x['low']<=lv)[:-1]]; L=np.r_[np.nan,lv[:-1]]; o=x['open']; return np.where(hit&(o<=L*1.005),o*1.00001,np.nan)
MODES={'chaque heure':lambda x,lv,q:lv,'jour 7-23 h':lambda x,lv,q:stale(x,lv,[(h+q)%24 for h in range(6,23)]),'3 fois/jour':lambda x,lv,q:stale(x,lv,[(h+q)%24 for h in(0,8,16)]),'1 fois/jour':lambda x,lv,q:stale(x,lv,[q%24]),'alerte + 1 h':lambda x,lv,q:delay(x,lv)}
def job(a):
    nm,mo,T0=a; G=N9 if T0[:4]=='2020' else A80; f=RULES[nm](G); o=[]
    for q in((0,) if mo in('chaque heure','alerte + 1 h') else (0,3,6)if mo!='1 fois/jour' else (0,6,12,18)):
        for s in X:
            x=X[s]; o.append(run(s,T0=T0,step=168,**back(x,MODES[mo](x,lvl(x,f),q)))[1])
    r=np.vstack(o); return f'{T0[:4]} {nm:10s} {mo:14s} moy {r[:,0].mean():+5.0f} <0 {100*(r[:,0]<0).mean():3.0f}% pire5% {np.quantile(r[:,0],.05):+6.0f} ventes {r[:,3].mean():.0f}'
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        for l in ex.map(job,[(n,m,T) for T in('2020-07-01','2024-07-01') for m in MODES for n in RULES]): print(l)
