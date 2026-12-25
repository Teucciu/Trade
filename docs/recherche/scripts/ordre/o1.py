# quand déplacer un ordre déjà posé ? garder tant que sa chance reste entre lo et hi, et tant que l'autre crypto n'est pas plus près de m ; compte ALL IN, regards réels
import sys,os;sys.path[:0]=['../couteau','../blocage'] # n1.py et n2.py ; les bougies de 5 min sont à côté
import n1,n2;from n2 import *
from concurrent.futures import ProcessPoolExecutor
@nb.njit
def sk(O,H,L,C,Zt,Zl,Zh,ok,lk,m,mode):
    # mode 0 : reposé à chaque regard ; 1 : gardé si Zh<=P<=Zl. Zt : zone visée, Zl : prix où la chance tombe à lo, Zh : prix où elle monte à hi
    n=O.shape[1];cv=np.zeros(n//288);q=-1;f=0.;kl=0;G=0.;v=0;st=0;P=0.;s0=-1;mv=0;lkd=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:G+=max(t,O[q,k])/f*F2-1;v+=1;q=-1;s0=-1
            else:st+=1
        if q<0:
            if lk[k]:
                lkd+=1;b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if s0>=0 and mode and ok[s0,k]:
                    lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi)
                    if keep and b>=0 and b!=s0 and bd<1-P/O[s0,k]-m:keep=False
                if not keep:
                    if b<0:
                        if s0>=0:mv+=1
                        s0=-1
                    elif s0!=b or abs(P/Zt[b,k]-1)>1e-9:mv+=1;s0=b;P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k
        if k%288==287:cv[k//288]=G+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return cv,v,st/n,mv,lkd
def jb(c):
    sc,tg,lo,hi,m,mode,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1
    r=sk(O,H,L,C,Z[tg],Z[lo],Z[hi] if hi else np.full_like(Z[tg],np.nan),ag|bu,looks(T5,hr,hs,sd,.15),m,mode);return r[0]*5500,r[1],r[2],r[3],r[4]
if __name__=='__main__':
    SC=['8h 12h 16h 20h 24h','8h 23h','chaque heure'];CF=[(84.,84.,0,0,0)]+[(84.,lo,hi,m,1) for lo in(78.,80.,82.,84.) for hi in(86.,88.,0) for m in(0.,.02)]
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(jb,[(s,)+c+(d,) for s in SC for c in CF for d in range(8)],chunksize=8))
    i=0
    for s in SC:
        print(s)
        for c in CF:
            X=R[i:i+8];i+=8;v=np.mean([x[0] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);w=np.array([[x[0][j+182]-x[0][j] for j in range(0,nd-182,7)] for x in X]).ravel()
            print(f"  {'reposé à chaque regard' if not c[4] else f'gardé de {c[1]:.0f} à {c[2] or 99:.0f} %, autre crypto {100*c[3]:.0f} % plus près':52s} {v[-1]/nd*365:+6.0f}/an | "+' '.join(f'{p[y==q].sum():+6.0f}' for q in range(2020,2027))+f" | 6 mois perdants {100*(w<0).mean():2.0f} % | placé {100*np.mean([x[2] for x in X]):2.0f} % | ventes {np.mean([x[1] for x in X])/nd*365:.0f} | changements/mois {np.mean([x[3] for x in X])/nd*30.4:4.0f}")
