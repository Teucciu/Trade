# 1) bougie rouge seule en ALL IN ; 2) exécution : deux ordres à la fois (ordre déclenché), vente posée d'avance ou au regard suivant
import sys;sys.path.insert(0,'../r35')
from g0 import *;import g0
@nb.njit
def s7(O,H,L,C,Zt,Zl,Zh,ok,lk,pm,seed,two,late,g):
    # two : 1 = les deux cryptos ont un ordre ; late : 1 = la vente n'est posée qu'au premier regard après l'achat (vendue au prix du moment s'il est déjà au-dessus)
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=np.full(2,np.nan);v=0;st=0;no=-1;armed=False;w=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if not armed and lk[k]:
                armed=True
                if O[q,k]>=t:tot+=O[q,k]/f*F2-1;v+=1;q=-1;P[:]=np.nan
            if q>=0 and armed and H[q,k]>=t:tot+=max(t,O[q,k])/f*F2-1;v+=1;q=-1;P[:]=np.nan
            if q>=0:st+=1
        if q<0:
            if lk[k]:
                for s in range(2):
                    z=Zt[s,k]
                    if not(ok[s,k] and z==z):P[s]=np.nan;continue
                    keep=P[s]==P[s] and Zl[s,k]==Zl[s,k] and P[s]<=Zl[s,k] and (Zh[s,k]!=Zh[s,k] or P[s]>=Zh[s,k]) and O[s,k]>z
                    if not keep:P[s]=z
                if not two and P[0]==P[0] and P[1]==P[1]:
                    if P[0]/O[0,k]>=P[1]/O[1,k]:P[1]=np.nan
                    else:P[0]=np.nan
            for s in range(2):
                if P[s]==P[s] and L[s,k]<=P[s] and k>no:
                    if np.random.random()<pm:no=k+576;P[:]=np.nan
                    else:q=s;f=min(P[s],O[s,k]);kl=k;armed=not late
                    break
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,0.
@nb.njit
def sig(O,H,C,B,pm,seed,g):   # achat au marché dès que B est vrai
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;v=0;st=0;mx=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if H[q,k]>=t:tot+=max(t,O[q,k])/f*F2-1;v+=1;mx=max(mx,k-kl);q=-1
            else:st+=1
        if q<0:
            for s in range(2):
                if B[s,k] and np.random.random()>=pm:q=s;f=O[s,k];kl=k;break
    if q>=0:mx=max(mx,n-kl)
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,mx/288
def red(m,lo,dr,up):
    D=n1.D;T,O,H,L,C=D[:5];B=np.zeros(O.shape,bool)
    for s in(0,1):
        i=np.flatnonzero(np.diff(T//(m*300),prepend=-1));e=np.append(i[1:],len(T));r=C[s,e-1]/O[s,i]-1;av=pd.Series(abs(r)).rolling(max(30,int(2016/m))).mean().shift(1).values
        j=e[(r<=-lo*av)&(e<len(T))];j=j[(j>=288)];j=j[O[s,j]/O[s,j-288]-1<=-dr] if dr else j;B[s,j]=True
    return B&(D[8] if up else True)
def job(c):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;R=[];ix=lambda w:np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()])
    if c[0]=='r':
        B=red(*c[1:])
        for sd in range(4):
            r=[]
            for w in WS:i,j=ix(w);r.append(sig(O[:,i:j],H[:,i:j],C[:,i:j],B[:,i:j],.3 if sd else 0.,sd*999+w.month,.02))
            R.append(r)
        return np.array(R)
    _,two,late,sch,tb,te=c;hs=np.zeros(24,np.bool_);hs[sch if isinstance(sch,int) else list(sch)]=1;ZX=G['ZX']
    for o,p,s in RUNS:
        f=np.float32(1+o/100);a,b,h=[np.stack([ZX[0,tb-74+x],ZX[1,te-74+x]])*f for x in(0,-4,4)];lk=looks(T5,hr,hs,s,.15);r=[]
        for w in WS:i,j=ix(w);r.append(s7(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],a[:,i:j],b[:,i:j],h[:,i:j],G['base'][:,i:j],lk[i:j],p,s*1000+w.month+w.year,two,late,.02))
        R.append(r)
    return np.array(R)
S5=(8,12,16,20,0);S2=(8,23);S1=tuple(range(24))
if __name__=='__main__':
    A=[('r',m,lo,dr,up) for m in(3,12,48) for lo in(3,5) for dr in(0,.05,.10) for up in(0,1)]
    B=[('z',two,late,sch,81,83) for sch in(S5,S2,S1) for two,late in((0,0),(1,0),(0,1),(1,1))]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=list(e.map(job,B+A))
    nm=lambda c:f"{ {3:'15 min',12:'1 h',48:'4 h'}[c[1]]} rouge ×{c[2]}{f', -{100*c[3]:.0f} % en 24 h' if c[3] else ''}{', haussier' if c[4] else ''}"
    lab={S5:'5 regards/jour',S2:'8 h et 23 h',S1:'chaque heure'}
    for q in range(3):table([f"{lab[c[3]]}, {'2 ordres' if c[1] else '1 ordre'}, vente {'au regard suivant' if c[2] else 'posée d avance'}" for c in B[4*q:4*q+4]],np.array(X[4*q:4*q+4]),srt=False)
    print('\nBOUGIE ROUGE SEULE');Y=np.array([X[0][:1].repeat(4,0)]+X[len(B):]);table(['zone actuelle']+[nm(c) for c in A],Y,top=14)
