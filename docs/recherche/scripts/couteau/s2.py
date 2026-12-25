# ALL IN sans interdits : objectif, coupe au temps, coupe à la baisse, laisser courir, filtre et mode tendance ; 5 min, frais 0,1 % par ordre, 1 achat sur 4 raté
import os,sys;sys.path.insert(0,'../r26');os.chdir('../r21');sys.path.insert(0,'.');from c1 import *
from concurrent.futures import ProcessPoolExecutor
THS=[70.,75.,78.,80.,82.,84.]
def daily():
    r={}
    for s in('BTC','ETH'):
        d=pd.read_pickle(f'../r29/cb-{s}.pkl');c=pd.Series(d.c.values,index=d.t.values+86400);m=lambda w:c.rolling(w).mean()   # connu à la clôture du jour
        r[s]={'mm50':c>m(50),'mm100':c>m(100),'mm200':c>m(200),'croix':m(50)>m(200),'mom28':c>c.shift(28),'mom90':c>c.shift(90),'mm20':c>m(20)}
    return r
def flags(T5):
    r=daily();o={}
    for k in r['BTC']:o[k]=np.array([pd.Series(r[s][k].astype(float)).reindex(np.union1d(r[s][k].index.values,T5)).ffill().reindex(T5).fillna(0).values>0 for s in('BTC','ETH')])
    return o
@nb.njit
def sim2(a,b,O,H,L,C,Z,B,filt,g,tstop,stop,cool,trail,trend,N,miss):
    # B : marché haussier (par crypto) ; filt : 1 = zones seulement si haussier ; trail>0 : en marché haussier, à l'objectif, garder avec un stop suiveur ; trend : hors position et haussier, acheter et garder jusqu'à la fin du régime
    R=np.zeros((N,5))
    for p_ in range(N):
        np.random.seed(1000+p_);q=-1;f=0.;kl=0;bl=0;G=0.;n=0;top=0.;run=False;tm=False;st=0;pk=0.;dd=0.
        for k in range(a,b):
            if q>=0:
                x=0.
                if tm:
                    if not B[q,k]:x=O[q,k]
                elif run:
                    if L[q,k]<=top*(1-trail):x=min(O[q,k],top*(1-trail))
                    else:top=max(top,H[q,k])
                elif k>kl:
                    t=f*(1+g)/F2
                    if stop>0 and L[q,k]<=f*(1-stop):x=min(O[q,k],f*(1-stop));bl=k+cool
                    elif H[q,k]>=t:
                        if trail>0 and B[q,k]:run=True;top=max(t,H[q,k])
                        else:x=max(t,O[q,k])
                    elif tstop>0 and k-kl>=tstop:x=O[q,k];bl=k+cool
                if x>0:G+=x/f*F2-1;n+=1;q=-1;run=False;tm=False
                else:st+=(k-kl>8640)and not tm
            if q<0 and k>=bl:
                if trend:
                    for s in range(2):
                        if B[s,k] :q=s;f=O[s,k];kl=k;tm=True;break
                if q<0:
                    for s in range(2):
                        z=Z[s,k]
                        if z==z and L[s,k]<=z and (not filt or B[s,k]):
                            if np.random.random()<miss:bl=k+72
                            else:q=s;f=min(z,O[s,k]);kl=k
                            break
            if k%288==0:
                v=G+(C[q,k]/f*F2-1 if q>=0 else 0.);pk=max(pk,v);dd=min(dd,v-pk)
        R[p_]=np.array([G+(C[q,b-1]/f*F2-1 if q>=0 else 0.),G,n,st/(b-a),dd])
    return R
W=pd.date_range('2020-07-01','2025-12-01',freq='MS');wy=np.array([w.year for w in W]);D=None
def init():
    global D
    T5,O,H,L,C,Z=prep(THS);D=(T5,O,H,L,C,dict(zip(THS,Z)),flags(T5))
def run(c):
    n,th,reg,k=c;T5,O,H,L,C,Z,F=D;B=F[reg] if reg else np.zeros((2,len(T5)),bool);d=dict(filt=False,g=.02,tstop=0,stop=0.,cool=0,trail=0.,trend=False);d.update(k)
    v=np.array([sim2(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z[th],B,d['filt'],d['g'],int(d['tstop']*288),d['stop'],int(d['cool']*288),d['trail'],d['trend'],16,.25).mean(0) for w in W]);return n,v
def show(n,v):
    x=5000*v[:,0];print(f'{n:52s} | {x[wy<2023].mean():+5.0f} || {x[wy>=2024].mean():+5.0f} | tout {x.mean():+5.0f}, 7 pires {np.sort(x)[:7].mean():+5.0f}, pire {x.min():+5.0f} | ventes {v[:,2].mean():3.0f} | bloqué {100*v[:,3].mean():2.0f} % | par départ '+' '.join(f'{x[wy==y].mean():+5.0f}' for y in range(2020,2026)),flush=True)
def go(L):
    with ProcessPoolExecutor(4,initializer=init) as e:
        for n,v in e.map(run,L):show(n,v)
if __name__=='__main__':
    L_=[('app : zone 80, +2 %, jamais à perte',80.,None,{})]
    L_+=[(f'coupe après {d} j',80.,None,dict(tstop=d)) for d in(1,3,7,14,30,60)]
    L_+=[(f'coupe à -{100*s:.0f} %, pause {c} j',80.,None,dict(stop=s,cool=c)) for s in(.05,.08,.12,.2) for c in(0,3)]
    L_+=[(f'zones seulement si {r}',80.,r,dict(filt=True)) for r in('mm20','mm50','mm100','mm200','croix','mom28','mom90')]
    L_+=[(f'{r} : garder, sinon zones',80.,r,dict(trend=True)) for r in('mm50','mm100','mm200','croix','mom28','mom90')]
    L_+=[(f'{r} : courir (suiveur {100*x:.0f} %)',80.,r,dict(trail=x)) for r in('mm50','mm200','mom28') for x in(.03,.08)]
    go(L_)
