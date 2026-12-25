# que faire du capital qui attend ? A zone seule ; B tendance seule (tenir BTC au-dessus de la moyenne n jours) ; C tendance, sinon zone ; D objectif selon la tendance ; E deux demi-comptes
import sys;sys.path.insert(0,'../r35')
from g0 import *;import g0
from itertools import product
@nb.njit
def s8(O,H,L,C,Zt,Zl,Zh,ok,lk,pm,seed,g,TR,core,mode):
    # g[s,k] : objectif au moment de l'achat ; TR : tendance de la crypto core ; mode 0 zone, 1 tendance, 2 tendance sinon zone (une position de zone va au bout ; une position de tendance se vend quand elle s'arrête, même à perte)
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;no=-1;tg=0.;tm=False;pk=0.;dd=0.;ls=0
    for k in range(n):
        if q>=0 and k>kl:
            if tm:
                if not TR[k]:x=O[q,k]/f*F2-1;tot+=x;v+=1;ls+=x<0;q=-1;s0=-1
                else:st+=1
            elif H[q,k]>=f*(1+tg)/F2:tot+=max(f*(1+tg)/F2,O[q,k])/f*F2-1;v+=1;q=-1;s0=-1
            else:st+=1
        if q<0 and mode>0 and TR[k]:q=core;f=O[core,k];kl=k;tm=True
        if q<0 and mode!=1:
            if lk[k]:
                b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:q=s0;f=min(P,O[s0,k]);kl=k;tg=g[s0,k];tm=False
        if k%288==0:
            e=tot+(C[q,k]/f*F2-1 if q>=0 else 0.);pk=max(pk,e);dd=max(dd,pk-e)
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,100*dd
def job(c):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=G['ZX'];kind,a=c;R=[];core=0;TR=np.zeros(len(T5),bool);mode=0;g=np.full(O.shape,.02);ok=G['base'].copy()
    if kind in'BC':
        core,nd,band=a;mode=1 if kind=='B' else 2
        d=pd.read_pickle(f"{'../r29/cb-'}{('BTC','ETH')[core]}.pkl");x=pd.Series(d.c.values,index=d.t.values+86400);r=(x/x.rolling(nd).mean()).values;s=np.zeros(len(r),bool);on=False
        for i,z in enumerate(r):on=(z>1-band) if on else (z>1+band);s[i]=on
        TR=s[np.searchsorted(x.index.values,T5,'right')-1]
    if kind=='D':up,dn=a;g=np.where(bu,up,dn)
    if kind=='E':ok[1-a]=False
    ix=lambda w:np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()])
    for o,p,s in RUNS:
        f=np.float32(1+o/100);y=[np.stack([ZX[0,7+x],ZX[1,9+x]])*f for x in(0,-4,4)];r=[]
        for w in WS:i,j=ix(w);r.append(s8(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],*[z[:,i:j] for z in y],ok[:,i:j],G['lk'][s][i:j],p,s*1000+w.month+w.year,g[:,i:j],TR[i:j],core,mode))
        R.append(r)
    return np.array(R)
if __name__=='__main__':
    J=[('A',None)]+[(k,(c,n,b)) for k in'BC' for c in(0,1) for n in(20,50,100,200) for b in(0.,.02)]+[('D',x) for x in product((.02,.03,.04,.06,.10),(.012,.015,.02,.025,.03))]+[('E',0),('E',1)]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,J)))
    X=np.concatenate([X,((X[-2]+X[-1])/2)[None]]);J.append(('E','moitié-moitié'))
    def nm(j):
        k,a=j
        return 'zone seule (actuel)' if k=='A' else f"{'tendance seule' if k=='B' else 'tendance, sinon zone'} {('BTC','ETH')[a[0]]} moy. {a[1]} j ±{100*a[2]:.0f} %" if k in'BC' else f'objectif +{100*a[0]:.1f} % en hausse, +{100*a[1]:.1f} % en baisse' if k=='D' else f"compte {('BTC seul','ETH seul')[a] if isinstance(a,int) else a}"
    print('(la colonne « attente max » est ici la pire baisse du compte, en % du capital)')
    for ks,top in(('ABC',14),('AD',10),('AE',9)):i=[q for q,j in enumerate(J) if j[0] in ks];table([nm(J[q]) for q in i],X[i],top=top);print()
