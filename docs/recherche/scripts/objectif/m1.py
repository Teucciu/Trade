# mois par mois : combien font 10 %, 15 % ? gains encaissés (jamais à perte), règle actuelle et variantes ; plafond avec un devin
import sys;sys.path.insert(0,'../ordre')
import o1;from o1 import *
@nb.njit
def sg(O,H,L,C,Zt,Zl,Zh,ok,lk,g,mo,nm,fz):
    # comme sk (ordre gardé), cible g ; renvoie le gain encaissé par mois, le nombre de ventes, la perte latente de fin de mois, le temps bloqué > 7 j par mois
    n=O.shape[1];R=np.zeros(nm);V=np.zeros(nm);U=np.zeros(nm);B=np.zeros(nm);IN=np.zeros(nm);q=-1;f=0.;kl=0;P=0.;s0=-1;dd=0.
    for k in range(n):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if L[q,k]/f-1<dd:dd=L[q,k]/f-1
            if H[q,k]>=t:R[mo[k]]+=max(t,O[q,k])/f*F2-1;V[mo[k]]+=1;q=-1;s0=-1
            else:
                IN[mo[k]]+=1
                if k-kl>2016:B[mo[k]]+=1
        if q<0:
            if fz and lk[k]:q=0;f=O[0,k];kl=k;continue
            if lk[k]:
                b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if s0>=0 and ok[s0,k]:
                    lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k
        U[mo[k]]=C[q,k]/f*F2-1 if q>=0 else 0.
    return R,V,U,B,IN,dd
def jm(c):
    sc,tg,lo,hi,fl,g,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1
    d=pd.to_datetime(T5,unit='s');mo=((d.year-d.year[0])*12+d.month-d.month[0]).values.astype(np.int64)
    ok=(ag|bu) if fl else np.ones_like(ag);t=max(tg,n1.TH[0]);r=sg(O,H,L,C,Z[t],Z[lo] if lo else Z[t],Z[hi] if hi else np.full_like(Z[t],np.nan),ok,looks(T5,hr,hs,sd,.15),g/100,mo,mo[-1]+1,tg==0)
    return r,np.bincount(mo)
if __name__=='__main__':
    n1.TH[:]=[74.,76.,78.,80.,82.,84.,86.,88.,90.];S='8h 12h 16h 20h 24h';CF=[(S,84.,80.,88.,1,2.),('chaque heure',84.,80.,88.,1,2.),(S,82.,78.,86.,1,2.),(S,80.,76.,84.,1,2.),(S,80.,76.,84.,0,2.),(S,78.,74.,82.,1,2.),(S,84.,80.,88.,0,2.),(S,84.,80.,88.,1,1.5),(S,84.,80.,88.,1,3.),(S,84.,80.,88.,1,5.),(S,80.,76.,84.,1,1.),(S,0.,0,0,0,2.),(S,0.,0,0,0,1.)]
    ND=6
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(jm,[c+(d,) for c in CF for d in range(ND)],chunksize=4))
    print('règle'.ljust(46),'moyenne | médiane | mois ≥10 % | ≥15 % | mois à 0 | meilleur | ventes/mois | temps placé | bloqué >7 j | pire baisse subie')
    for i,c in enumerate(CF):
        X=[r[0] for r in R[ND*i:ND*i+ND]];n=R[ND*i][1];ok=n>5000;G=100*np.array([x[0][ok] for x in X]);tot=n[ok].sum()
        nm=f"{c[0]:20s} {c[1]:.0f} %{' filtre' if c[4] else ''} cible +{c[5]:g} %" if c[1] else f"{c[0]:20s} achat dès que libre, +{c[5]:g} %"
        print(nm.ljust(46),f"{G.mean():+5.1f} % | {np.median(G):+5.1f} % | {100*(G>=10).mean():3.0f} % | {100*(G>=15).mean():3.0f} % | {100*(G<.1).mean():3.0f} % | {G.max():4.0f} % | {np.mean([x[1][ok].mean() for x in X]):4.1f} | {100*np.mean([x[4][ok].sum()/tot for x in X]):3.0f} % | {100*np.mean([x[3][ok].sum()/tot for x in X]):3.0f} % | {100*min(x[5] for x in X):.0f} %",flush=True)
