# avec le filtre : objectif de vente, seuil, coupe ; et fiabilité des zones acceptées / refusées
from m2 import *
@nb.njit
def simg(a,b,O,H,L,C,Z,ok,B,g1,g0,ts,N,miss,comp):
    R=np.zeros((N,4))
    for p_ in range(N):
        np.random.seed(1000+p_);q=-1;f=0.;kl=0;bl=0;G=0.;n=0;st=0;g=g1;cap=1.
        for k in range(a,b):
            if q>=0 and k>kl:
                t=f*(1+g)/F2;x=0.
                if H[q,k]>=t:x=max(t,O[q,k])
                elif ts>0 and k-kl>=ts:x=O[q,k]
                if x>0:
                    r=x/f*F2-1;G+=r*cap;n+=1;q=-1
                    if comp:cap*=1+r
                else:st+=k-kl>8640
            if q<0 and k>=bl:
                for s in range(2):
                    z=Z[s,k]
                    if z==z and L[s,k]<=z and ok[s,k]:
                        if np.random.random()<miss:bl=k+72
                        else:q=s;f=min(z,O[s,k]);kl=k;g=g1 if B[s,k] else g0
                        break
        R[p_]=np.array([G+cap*(C[q,b-1]/f*F2-1 if q>=0 else 0.),G,n,st/(b-a)])
    return R
def jg(c):
    T5,O,H,L,C,Z,F=s2.D;ok=okm(dict(w=120,a=30,ou='mm200')) if c[0] else np.ones(O.shape,bool);v=np.array([simg(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z[c[1]],ok,F['mm200'],c[2],c[3],int(c[4]*288),8,.25,c[5]).mean(0) for w in W]);x=5000*v[:,0];return c,(x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),v[:,2].mean(),100*v[:,3].mean(),0),[x[wy==y].mean() for y in range(2020,2026)]
def quality(_):
    T5,O,H,L,C,Z,F=s2.D;ok=okm(dict(w=120,a=30,ou='mm200'));z=Z[80.];u=1.02/F2
    for lab,m in(('2020-23',T5<1704067200),('2024-26',T5>=1704067200)):
        for nm,cond in(('acceptées',ok),('refusées (couteau)',~ok),('marché de fond haussier',F['mm200']),('fond baissier, acceptées',ok&~F['mm200'])):
            w=[];
            for q in(0,1):
                nx=0
                for k in np.flatnonzero((L[q]<=z[q])&cond[q]&m):
                    if k<nx or k+17280>=len(T5):continue
                    e=min(z[q,k],O[q,k]);h=np.flatnonzero(H[q,k+1:k+17280]>=e*u);w.append(h[0]/288 if len(h) else 999);nx=k+144
            w=np.array(w);print(f'{lab} {nm:26s} {len(w):4d} arrivées : +2 % en 3 j {100*(w<=3).mean():.0f} %, bloquées > 30 j {100*(w>30).mean():.0f} %, > 60 j {100*(w>60).mean():.0f} %')
if __name__=='__main__':
    cf=[(0,80.,.02,.02,0,False),(1,80.,.02,.02,0,False)]+[(1,80.,g,g,0,False) for g in(.01,.015,.025,.03,.04,.05)]+[(1,80.,a,b,0,False) for a,b in((.03,.02),(.04,.02),(.02,.03),(.02,.015),(.03,.015))]+[(1,t,.02,.02,0,False) for t in(78.,82.,84.)]+[(1,80.,.02,.02,d,False) for d in(3,5,7,14,30)]+[(0,80.,.02,.02,0,True),(1,80.,.02,.02,0,True)]
    with ProcessPoolExecutor(4,initializer=init3) as e:
        for c,r,y in e.map(jg,cf):print(f"{'filtre' if c[0] else 'app   '} {c[1]:.0f} % | +{100*c[2]:g} % haussier, +{100*c[3]:g} % baissier"+(f' | coupe {c[4]} j' if c[4] else '')+(' | gains réinvestis' if c[5] else ''),'|',f'{r[0]:+6.0f} || {r[1]:+6.0f} | 7 pires {r[2]:+6.0f} | ventes {r[3]:3.0f} | bloqué {r[4]:2.0f} % | '+' '.join(f'{v:+6.0f}' for v in y))
    init3();quality(0)
