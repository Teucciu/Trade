# Paliers 2-3 : écart fixe, ou dans la zone recalculée (au moins x % sous le plus bas détenu) ; sortie au bout de T h ; nb de paliers
import q8; from q8 import *
from bench import TOTAL,FEE
@nb.njit(cache=True)
def simz(o,h,l,c,lv,k0,k1,NP,gap,mode,Tx,g):
    part=TOTAL/NP;ent=np.zeros(NP);idx=np.zeros(NP,nb.int64);n=0;real=0.;worst=0.;sells=0;ls=-1;full=0;stop=0
    for i in range(k0,k1):
        j=n-1
        while j>=0:
            r=-9.
            if idx[j]<i and h[i]>=ent[j]*(1+g)/(1-FEE)**2: r=g
            elif Tx>0 and i-idx[j]>=Tx: r=o[i]/ent[j]*(1-FEE)**2-1;stop+=1
            if r>-9:
                real+=part*r;sells+=1;ls=i
                for q in range(j,n-1): ent[q]=ent[q+1];idx[q]=idx[q+1]
                n-=1
            j-=1
        z=lv[i]
        while n<NP:
            if n==0:
                if ls==i or not z>0: break
                p=z
            else:
                m=ent[:n].min()*(1-gap)
                if mode==0: p=m
                else:
                    if not z>0: break
                    p=min(m,z)
            if l[i]>p: break
            ent[n]=min(o[i],p);idx[n]=i;n+=1
        if n==NP: full+=1
        lat=0.
        for q in range(n): lat+=part*(c[i]/ent[q]*(1-FEE)**2-1)
        worst=min(worst,lat)
    lat=0.
    for q in range(n): lat+=part*(c[k1-1]/ent[q]*(1-FEE)**2-1)
    return real+lat,worst,full/(k1-k0),sells,stop
A,M=q5.wf(.02,72); S=q5.series(M)
LV={s:np.where((S[s]>=.8).any(1),X[s]['open']*(1-q5.GRID[(S[s]>=.8).argmax(1)]/100),np.nan) for s in X}
W=24*182
def show(nm,NP=3,gap=.02,mode=0,Tx=0,g=.02):
    t_=''
    for T0 in('2020-07-01','2024-07-01'):
        R={};cc=[]
        for s in X:
            x=X[s];a=(x['open'],x['high'],x['low'],x['close'],LV[s]);k=np.searchsorted(x['t'],pd.Timestamp(T0).timestamp());n=len(x['t']);R[s]=np.array([simz(*a,q,q+W,NP,gap,mode,Tx,g) for q in range(k,n-W+1,168)]);cc.append(simz(*a,k,n,NP,gap,mode,Tx,g)[0])
        r=np.vstack(list(R.values()));t_+=f" | moy {r[:,0].mean():+5.0f} (B {R['BTC'][:,0].mean():+5.0f} E {R['ETH'][:,0].mean():+5.0f}) <0 {100*(r[:,0]<0).mean():2.0f}% p5 {np.quantile(r[:,0],.05):+6.0f} plein {100*r[:,2].mean():2.0f}% v {r[:,3].mean():2.0f} cont {cc[0]:+6.0f}/{cc[1]:+6.0f}"
    d=[]
    for s in X:
        x=X[s];k=np.searchsorted(x['t'],pd.Timestamp('2026-07-01').timestamp());d.append(simz(x['open'],x['high'],x['low'],x['close'],LV[s],k,len(x['t']),NP,gap,mode,Tx,g))
    print(f'{nm:34s}{t_} | 07/26+ {d[0][0]:+.0f}/{d[1][0]:+.0f} v{d[0][3]+d[1][3]:.0f}')
if __name__=='__main__':
    show('base : écart fixe 2 %')
    for g in(.02,.03,.04): show(f'P2-3 dans la zone, ≥{g*100:.0f}% plus bas',mode=1,gap=g)
    for g in(.03,.04,.05,.07): show(f'écart fixe {g*100:.0f}%',gap=g)
    for T in(72,168,336,720,1440): show(f'sortie après {T//24} j',Tx=T)
    for T in(168,720): show(f'zone 2% + sortie {T//24} j',mode=1,Tx=T)
    for n in(1,2,4,5): show(f'{n} paliers',NP=n)
    for n in(4,5): show(f'{n} paliers, zone 2%',NP=n,mode=1)
