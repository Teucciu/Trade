# vraie vie : l'ordre n'est revu qu'à certaines heures (Paris) ; ordre limite ou ordre d'achat suiveur ; seuils plus prudents ; filtre
import os,sys;sys.path.insert(0,'../r26');os.chdir('../r21');sys.path.insert(0,'.');from c1 import *
from concurrent.futures import ProcessPoolExecutor
TH=[78.,80.,82.,84.,86.,88.];W=pd.date_range('2020-07-01','2025-12-01',freq='MS');wy=np.array([w.year for w in W]);D=None
SCH={'chaque heure':list(range(24)),'8h-24h toutes les 2 h':[8,10,12,14,16,18,20,22,0],'8h 12h 16h 20h 24h':[8,12,16,20,0],'8h et 20h':[8,20]}
@nb.njit
def lowage(L,w):   # âge (barres) du plus bas des w dernières barres, barre k exclue
    n=len(L);o=np.zeros(n,np.int32);dq=np.zeros(n,np.int64);a=0;b=0
    for k in range(n):
        while b>a and dq[a]<k-w:a+=1
        o[k]=k-1-dq[a] if b>a else 0
        while b>a and L[dq[b-1]]>=L[k]:b-=1
        dq[b]=k;b+=1
    return o
def init():
    global D
    T5,O,H,L,C,Z=prep(TH);Z=dict(zip(TH,Z.astype(np.float32)));hr=np.array(pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour,np.int8)
    age=np.stack([lowage(L[q],1440) for q in(0,1)]);bu=[]
    for s in('BTC','ETH'):d=pd.read_pickle(f'../r29/cb-{s}.pkl');c=pd.Series(d.c.values,index=d.t.values+86400);x=(c>c.rolling(200).mean()).astype(float);j=np.searchsorted(x.index.values,T5,'right')-1;bu.append(x.values[j]>0)
    D=T5,O,H,L,C,Z,hr,age>=360,np.stack(bu)
@nb.njit
def look(T5,hr,hs):
    n=len(T5);o=np.zeros(n,np.bool_)
    for k in range(1,n):o[k]=hr[k]!=hr[k-1] and hs[hr[k]]
    return o
@nb.njit
def sim(a,b,O,H,L,C,Z,ok,lk,cb,exp,pick,g,day):
    # lk : l'utilisateur regarde ; cb : 0 = limite, sinon rebond exigé (ordre suiveur) ; exp : durée de vie de l'ordre en barres (0 = jusqu'au prochain regard) ; pick : un seul ordre, sur la crypto dont la zone est la plus proche
    cv=np.zeros((b-a)//288+1);q=-1;f=0.;kl=0;G=0.;n=0;st=0;P=np.full(2,np.nan);lo=np.full(2,np.nan);pl=0
    for k in range(a,b):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if H[q,k]>=t:G+=max(t,O[q,k])/f*F2-1;n+=1;q=-1;P[:]=np.nan;lo[:]=np.nan
            else:st+=k-kl>8640
        if q<0:
            if lk[k]:
                pl=k;m=-1;bd=9.
                for s in range(2):
                    P[s]=Z[s,k] if ok[s,k] else np.nan
                    if lo[s]==lo[s] and not(P[s]==P[s]):lo[s]=np.nan
                    if P[s]==P[s] and 1-P[s]/O[s,k]<bd:bd=1-P[s]/O[s,k];m=s
                if pick:
                    for s in range(2):
                        if s!=m:P[s]=np.nan;lo[s]=np.nan
            elif exp and k-pl>=exp:P[:]=np.nan;lo[:]=np.nan
            for s in range(2):
                p=P[s]
                if p==p:
                    if cb==0:
                        if L[s,k]<=p:q=s;f=min(p,O[s,k]);kl=k;break
                    else:
                        if lo[s]==lo[s] and H[s,k]>=lo[s]*(1+cb):q=s;f=max(lo[s]*(1+cb),O[s,k]);kl=k;lo[:]=np.nan;break
                        if lo[s]==lo[s]:lo[s]=min(lo[s],L[s,k])
                        elif L[s,k]<=p:lo[s]=L[s,k]
        if day and (k-a)%288==287:cv[(k-a)//288]=G+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return G+(C[q,b-1]/f*F2-1 if q>=0 else 0.),n,st/(b-a),cv[:(b-a)//288]
def job(c):
    sc,th,filt,cb,exp,pick,off=c;T5,O,H,L,C,Z,hr,ag,bu=D;hs=np.zeros(24,bool);hs[SCH[sc]]=1;lk=look(T5,hr,hs)
    if off:lk=np.roll(lk,off)
    ok=(ag|bu) if filt else np.ones_like(ag);R=[sim(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z[th],ok,lk,cb,int(exp*12),pick,.02,False)[:3] for w in W];x=5000*np.array([r[0] for r in R])
    cv=sim(0,len(T5),O,H,L,C,Z[th],ok,lk,cb,int(exp*12),pick,.02,True)[3]*5000;y=pd.date_range('2020-07-01',periods=len(cv)).year.values;p=np.diff(cv,prepend=0);return c,np.array([x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),np.mean([r[1] for r in R]),100*np.mean([r[2] for r in R])]+[p[y==q].sum() for q in range(2020,2027)])
def go(cf):
    J=[c+(o,) for c in cf for o in(0,3,6,9)]   # 4 décalages de 15 min : moyenne, pour réduire le hasard
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(job,J,chunksize=4))
    for i,c in enumerate(cf):
        r=np.mean([R[4*i+k][1] for k in range(4)],0);print(f"{c[0]:22s} {c[1]:.0f} % {'filtre' if c[2] else '      '} {'suiveur '+format(100*c[3],'g')+' %' if c[3] else 'limite'}{' expire '+str(c[4])+' h' if c[4] else ''}{' 1 seul ordre' if c[5] else ''}".ljust(66),f'{r[0]:+6.0f} || {r[1]:+6.0f} | 7 pires {r[2]:+6.0f} | ventes {r[3]:3.0f} | bloqué {r[4]:2.0f} % | '+' '.join(f'{v:+6.0f}' for v in r[5:])+f' = {r[5:].sum()/6.45:+.0f}/an',flush=True)
if __name__=='__main__':
    cf=[(s,80.,f,0.,0,0) for s in SCH for f in(0,1)]+[('8h 12h 16h 20h 24h',t,1,0.,0,0) for t in(78.,82.,84.,86.,88.)]+[('8h 12h 16h 20h 24h',80.,f,cb,0,0) for f in(0,1) for cb in(.005,.01,.015,.02,.03)]+[('8h 12h 16h 20h 24h',80.,1,0.,x,0) for x in(2,3)]+[('8h 12h 16h 20h 24h',80.,1,0.,0,1),('chaque heure',80.,1,0.,0,1)]
    go(cf)
