# ALL IN (84 + chute) contre 3 paliers (80 / 75), mêmes regards en retard et oubliés ; un ordre par crypto pour les paliers, posé au regard
import os,sys
import p1,n1,n2
from p1 import *
@nb.njit
def simp(a,b,O,H,L,C,Z1,Z2,ok1,ok2,lk,g,miss,parts,both):
    cv=np.zeros((b-a)//288+1);E=np.zeros((2,parts));K=np.zeros((2,parts),np.int64);nh=np.zeros(2,np.int64);G=0.;n=0;P=np.full(2,np.nan);w=1./parts;full=0
    for k in range(a,b):
        for s in range(2):
            j=0
            while j<nh[s]:
                t=E[s,j]*(1+g)/F2
                if k>K[s,j] and H[s,k]>=t:
                    G+=w*(max(t,O[s,k])/E[s,j]*F2-1);n+=1
                    nh[s]-=1;E[s,j]=E[s,nh[s]];K[s,j]=K[s,nh[s]];P[:]=np.nan
                else:j+=1
        if lk[k]:
            m=-1;bd=9.
            for s in range(2):
                P[s]=np.nan
                if nh[0]+nh[1]<parts:
                    if nh[s]==0:P[s]=Z1[s,k] if ok1[s,k] else np.nan
                    elif ok2[s,k]:P[s]=min(Z2[s,k],E[s,:nh[s]].min()*.98)
                if P[s]==P[s] and 1-P[s]/O[s,k]<bd:bd=1-P[s]/O[s,k];m=s
            if not both:
                for s in range(2):
                    if s!=m:P[s]=np.nan
        for s in range(2):
            if P[s]==P[s] and L[s,k]<=P[s] and nh[0]+nh[1]<parts:
                E[s,nh[s]]=min(P[s],O[s,k]);K[s,nh[s]]=k;nh[s]+=1;P[s]=np.nan
        if nh[0]+nh[1]>=parts:full+=1
        if (k-a)%288==287:
            v=G
            for s in range(2):
                for j in range(nh[s]):v+=w*(C[s,k]/E[s,j]*F2-1)
            cv[(k-a)//288]=v
    return cv[:(b-a)//288],n,full/(b-a)
def jq(c):
    name,sc,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH[sc]]=1;ZZ=n1.ZZ;kn=ag|bu;one=np.ones_like(ag);lk=looks(T5,hr,hs,sd,.15)
    z1,z2,o1,o2,pt,bo={'ALL IN 84 + chute':(84,84,kn,kn,1,0),'ALL IN 80':(80,80,one,one,1,0),'3 paliers 80/75':(80,75,one,one,3,1),'3 paliers 80/75 + chute':(80,75,kn,kn,3,1),'3 paliers 84/75':(84,75,one,one,3,1),'3 paliers 84/75 + chute':(84,75,kn,kn,3,1),'3 paliers 84/80 + chute':(84,80,kn,kn,3,1),'3 paliers 84/84 + chute':(84,84,kn,kn,3,1),'2 parts 84/80 + chute':(84,80,kn,kn,2,1),'2 parts 84/84 + chute':(84,84,kn,kn,2,1),'2 parts 80/75 + chute':(80,75,kn,kn,2,1)}[name]
    v,n,fu=simp(0,len(T5),O,H,L,C,ZZ[z1],ZZ[z2],o1,o2,lk,.02,0.,pt,bool(bo));return c,v*5500,n,fu
if __name__=='__main__':
    N=['ALL IN 84 + chute','ALL IN 80','3 paliers 80/75','3 paliers 80/75 + chute','3 paliers 84/75','3 paliers 84/75 + chute','3 paliers 84/80 + chute','3 paliers 84/84 + chute','2 parts 84/80 + chute','2 parts 84/84 + chute','2 parts 80/75 + chute'];Sx=['chaque heure','8h 12h 16h 20h 24h','8h 23h']
    with ProcessPoolExecutor(3,initializer=initz) as e:R=list(e.map(jq,[(n,s,d) for s in Sx for n in N for d in range(12)],chunksize=6))
    i=0
    for s in Sx:
        print(s)
        for n in N:
            X=R[i:i+12];i+=12;v=np.mean([x[1] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);w=np.array([[x[1][j+182]-x[1][j] for j in range(0,nd-182,7)] for x in X]).ravel();j2=np.array([[x[1][j+182]-x[1][j] for j in range(0,nd-182,7) if j>1279] for x in X]).ravel()
            print(f"  {n:26s} {p.sum()/6.48:+6.0f}/an | "+' '.join(f'{p[y==q].sum():+6.0f}' for q in ys)+f' | 6 mois : moy {w.mean():+5.0f}, perdantes {100*(w<0).mean():2.0f} %, 5 % pires {np.quantile(w,.05):+6.0f} | depuis 2024 : {j2.mean():+5.0f}, {100*(j2<0).mean():2.0f} %, {np.quantile(j2,.05):+6.0f} | ventes/an {np.mean([x[2] for x in X])/6.48:.0f}, plein {100*np.mean([x[3] for x in X]):.0f} %')
