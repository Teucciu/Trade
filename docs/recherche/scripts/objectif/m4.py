# seuil propre à chaque crypto ; ETH seulement si ETH/BTC tient ; à quoi passe le temps ; et ce que donnerait « jamais bloqué »
from m2 import *
import m2
@nb.njit
def s4(O,H,L,C,Zt,Zl,Zh,ok,lk,mo,nm):
    n=O.shape[1];R=np.zeros(nm);cv=np.zeros(n//288);tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;D=[(0,0,0)]
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:x=max(t,O[q,k])/f*F2-1;R[mo[k]]+=x;tot+=x;v+=1;D.append((q,kl,k));q=-1;s0=-1
            else:st+=1
        if q<0:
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
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k
        if k%288==287:cv[k//288]=tot+(C[q,k]/f*F2-1 if q>=0 else 0.)
    if q>=0:D.append((q,kl,n))
    return cv,R,v,st/n,D[1:]
def ini4():
    m2.init2();global K;E=m2.E;T5,O,H,L,C,Z,hr,ag,bu=n1.D;r=pd.Series(C[1]/C[0]);K={'':np.ones(len(T5),bool)}
    for d in(20,50,100,200):K[f'ETH/BTC > moyenne {d} j']=(r>r.rolling(288*d,min_periods=288*10).mean()).shift(1,fill_value=True).values
    for d,x in((7,-3),(14,-5),(30,-8),(30,0)):K[f'ETH/BTC sur {d} j > {x} %']=(100*(r/r.shift(288*d)-1)>x).shift(1,fill_value=True).values
def j4(c):
    nm,tb,te,fb,fe,flt,sh,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;E=m2.E;i=lambda t:int((t-E['TH'][0])/2);ZZ=E['ZZ'];nt=len(ZZ)
    pk=lambda a:np.stack([ZZ[min(nt-1,max(0,i(tb)+a)),0],ZZ[min(nt-1,max(0,i(te)+a)),1]]);ok=(ag|bu).copy()
    if not fb:ok[0]=True
    if not fe:ok[1]=True
    ok[1]&=np.roll(K[flt],sh*288);hs=np.zeros(24,np.bool_);hs[n1.SCH[S]]=1
    return s4(O,H,L,C,pk(0),pk(-2),pk(2),ok,looks(T5,hr,hs,sd,.15),E['mo'],E['mo'][-1]+1)
if __name__=='__main__':
    n1.TH[:]=[74.,76.,78.,80.,82.,84.,86.,88.,90.,92.]
    CF=[('règle de l\'app',84.,84.,1,1,'',0)]+[(f'BTC {a:.0f} %, ETH {b:.0f} %',a,b,1,1,'',0) for a in(78.,80.,82.,84.,86.) for b in(82.,84.,86.,88.) if (a,b)!=(84.,84.)]+[('BTC sans filtre',84.,84.,0,1,'',0),('ETH sans filtre',84.,84.,1,0,'',0)]
    CF+=[(k,84.,84.,1,1,k,0) for k in('ETH/BTC > moyenne 20 j','ETH/BTC > moyenne 50 j','ETH/BTC > moyenne 100 j','ETH/BTC > moyenne 200 j','ETH/BTC sur 7 j > -3 %','ETH/BTC sur 14 j > -5 %','ETH/BTC sur 30 j > -8 %','ETH/BTC sur 30 j > 0 %')]
    ND=6
    with ProcessPoolExecutor(3,initializer=ini4) as e:R=list(e.map(j4,[c+(d,) for c in CF for d in range(ND)],chunksize=6))
    pr2(CF,R,ND)
    # temps et achats les plus longs de la règle, tirage 0
    T0=pd.Timestamp('2020-07-01');D=R[0][4];nb5=288
    lg=sorted(D,key=lambda x:x[1]-x[2])[:9];print('\nplus longues attentes :',' ; '.join(f"{['BTC','ETH'][a]} {(T0+pd.Timedelta(minutes=5*b)).date()} {(c-b)/288:.0f} j" for a,b,c in lg))
    dur=np.array([(c-b)/288 for a,b,c in D]);tot=len(R[0][0]);print(f'{len(D)} achats ; revendus en moins de 3 j {100*(dur<=3).mean():.0f} %, 7 j {100*(dur<=7).mean():.0f} %, 30 j {100*(dur<=30).mean():.0f} % ; temps en position {dur.sum()/tot*100:.0f} %, dont attentes > 7 j {dur[dur>7].sum()/tot*100:.0f} %')
    act=tot-dur[dur>7].sum();print(f'sans aucune attente > 7 j : environ {2*(dur<=7).sum()/act*30.4:.1f} % par mois')
