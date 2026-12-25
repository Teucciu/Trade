# part de chance dans le seuil : achats ratés au hasard (0, 30, 60 %), un départ chaque mois ; et liste des longs blocages par seuil
from dep import *;import dep
@nb.njit
def s5(O,H,L,C,Zt,Zl,Zh,ok,lk,pm,seed):
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;no=-1;D=[(0,0,0)]
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:tot+=max(t,O[q,k])/f*F2-1;v+=1;D.append((q,kl,k));q=-1;s0=-1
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
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+288*2;s0=-1   # occasion ratée : rien pendant 2 jours
                else:q=s0;f=min(P,O[s0,k]);kl=k
    if q>=0:D.append((q,kl,n))
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,D[1:]
def jh(c):
    sc,b,pm,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;pk=lambda x:ZX[:,max(0,min(18,b-74+x))];z0,z1,z2=pk(0),pk(-4),pk(4);ok=ag|bu;hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15);o=[];B=[]
    for w in W:
        i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);g,v,x,D_=s5(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],pm,sd*1000+w.month+w.year);o.append((g,v,x))
        B+=[(int(q),int(T5[i+a]//86400)) for q,a,e in D_ if e-a>288*45]
    return np.array(o),B
if __name__=='__main__':
    n1.TH[:]=[84.];ND=int(sys.argv[1]);S=SC[0];CF=[(S,b,p) for p in(0.,.3,.6) for b in range(78,88)]
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=list(e.map(jh,[c+(d,) for c in CF for d in range(ND)],chunksize=4))
    from collections import Counter
    for i,c in enumerate(CF):
        Y=np.array([r[0] for r in R[ND*i:ND*i+ND]]);x=100*Y[:,:,0]/12;m=x.mean(0);B=Counter(b for r in R[ND*i:ND*i+ND] for b in r[1]);top=B.most_common(5)
        print(f'ratés {100*c[2]:.0f} % | {c[1]} % | par mois {m.mean():+.2f} | 2020-22 {m[wy<2023].mean():+.2f} | 2023-25 {m[wy>=2023].mean():+.2f} | médiane {np.median(x):+.2f} | 1 sur 10 {np.quantile(x,.1):+.2f} | années en perte {100*(x<0).mean():.0f} % | ventes {Y[:,:,1].mean():.0f} | placé {100*Y[:,:,2].mean():.0f} % | blocages > 45 j :',', '.join(f"{('BTC','ETH')[q]} {pd.to_datetime(d*86400,unit='s'):%d/%m/%y} ({100*n/ND/len(W):.0f} %)" for (q,d),n in top),flush=True)
