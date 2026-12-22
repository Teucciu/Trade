# Règles de rebond rapide : un seul trade à la fois par actif, ordre limite ou achat à la bougie suivante. 5 000 € par trade.
import numpy as np,pandas as pd,numba as nb,warnings,sys; warnings.filterwarnings('ignore')
from q2 import feats,O,P
FEE=.001
@nb.njit(cache=True)
def sim(o,h,l,c,lim,ok,tp,T,cool):
    # lim[i] : prix limite posé pour la bougie i (connu avant) ; nan = marché à l'ouverture ; ok[i] : signal connu avant i
    n=len(c); E=[];X=[];R=[];W=[]; i=1; G=(1+tp)/(1-FEE)**2
    while i<n-1:
        if not ok[i]: i+=1; continue
        e=o[i]
        if lim[i]==lim[i]:
            if l[i]>lim[i]: i+=1; continue
            e=min(o[i],lim[i])
        t=e*G; x=-1.; lo=l[i]; j=i
        if lim[i]!=lim[i] and h[i]>=t and c[i]>o[i]: x=t
        else:
            for j in range(i+1,min(n,i+T+1)):
                if h[j]>=t: x=t; break
                lo=min(lo,l[j])
            if x<0: x=c[j]
        E.append(i);X.append(j);R.append(x/e*(1-FEE)**2-1);W.append(lo/e-1); i=j+1+cool
    return np.array(E),np.array(X),np.array(R),np.array(W)
D={s:(P(s),feats(s),O[s]['d'].time.values) for s in O}
def rule(f,tp=.015,T=48,cool=0,D=D):
    out=[]
    for s in D:
        p,F,t=D[s]; lim,ok=f(s,p,F); n=len(p[0])
        lim=np.full(n,np.nan) if lim is None else np.asarray(lim,float); ok=np.asarray(ok,bool)
        E,X,R,W=sim(*p,lim,ok,tp,T,cool); out.append(pd.DataFrame(dict(s=s,t=t[E],h=X-E,r=R,w=W)))
    return pd.concat(out)
def show(nm,q,frm=2018):
    y=pd.to_datetime(q.t,unit='s').dt.year; q=q[y>=frm]; y=y[y>=frm]
    if not len(q): print(nm,'aucun'); return
    b,e=[q[q.s==s].r*5000 for s in('BTC','ETH')]
    print(f"{nm[:50]:50s} n {len(q):4d} | réussite {100*(q.r>.0).mean():3.0f}% | moy {100*q.r.mean():+.2f}% pire {100*q.r.min():+.0f}% | {q.h.median():3.0f}h méd | total €: BTC {b.sum():+6.0f} ETH {e.sum():+6.0f} | "+' '.join(f'{k%100}:{5000*q.r[y==k].sum():+.0f}({(y==k).sum()})' for k in range(frm,2027)))
sh=lambda x:pd.Series(x).shift(1).values
def drop(p_,extra=None):   # repli depuis le plus haut 24 h, ordre limite
    def f(s,p,F):
        H=F.hi24p.values; ok=np.ones(len(H),bool) if extra is None else np.nan_to_num(sh(extra(F)).astype(float))>0
        return H*(1-p_/100),ok
    return f
def dropv(k,extra=None):   # repli adapté à la volatilité : k × vol24 (amplitude horaire moyenne) × √24
    def f(s,p,F):
        H=F.hi24p.values; v=sh(F.vol24); ok=np.ones(len(H),bool) if extra is None else np.nan_to_num(sh(extra(F)).astype(float))>0
        return H*(1-k*v/100),ok&(v>0)
    return f
def sig(g): return lambda s,p,F:(None,np.nan_to_num(sh(g(F)).astype(float))>0)
if __name__=='__main__':
    for d in(3,4,5,6,7,8,10,12): show(f'limite −{d}% du haut 24h',rule(drop(d)))
    print()
    for T,tp in((24,.01),(24,.015),(48,.01),(48,.015),(48,.02),(72,.015),(72,.02),(72,.03),(120,.02),(168,.02),(168,.03),(720,.02)): show(f'limite −7%, TP {tp*100:.1f}% max {T}h',rule(drop(7),tp,T))
    print()
    for k in(3,4,5,6,7,8): show(f'limite −{k}×vol24',rule(dropv(k)))
    print()
    show('chute 4h>4% + vol x1,5',rule(sig(lambda F:(F.roc4<-4)&(F.volr24>1.5))))
    show('chute 4h>4%',rule(sig(lambda F:F.roc4<-4))); show('chute 4h>5%',rule(sig(lambda F:F.roc4<-5)))
    show('−7% et vol6≥2',rule(sig(lambda F:(F.dip24<-7)&(F.vol6>2))))
    show('−7% marché',rule(sig(lambda F:F.dip24<-7)))
    show('−7% + stage 30s ≠4',rule(drop(7,lambda F:F.stL!=4))); show('−7% + stage 30s =4',rule(drop(7,lambda F:F.stL==4)))
    show('−7% + stage 50j 1/2',rule(drop(7,lambda F:F.stM.isin([1,2])))); show('−7% + RSI jour>50',rule(drop(7,lambda F:F.rsid>50))); show('−7% + clv7>0',rule(drop(7,lambda F:F.clv7>0)))
    show('−5% + stage2 30s',rule(drop(5,lambda F:F.stL==2)))
