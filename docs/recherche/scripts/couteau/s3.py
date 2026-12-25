# réglages différents selon le marché (haussier / baissier) : seuil, objectif, durée max ; tirage au hasard de réglages, choix sur 2020-22, jugement sur 2024-26
import s2;from s2 import *
@nb.njit
def sim3(a,b,O,H,L,C,Z1,Z0,B,g1,g0,t1,t0,xb,N,miss,out):
    # Z1/Z0 : zone en marché haussier / baissier (NaN = pas d'achat) ; g, t : objectif et durée max selon le marché à l'achat ; xb : coupe si le marché passe de haussier à baissier
    R=np.zeros((N,5));ne=0
    for p_ in range(N):
        np.random.seed(1000+p_);q=-1;f=0.;kl=0;bl=0;G=0.;n=0;st=0;pk=0.;dd=0.;u=False
        for k in range(a,b):
            if q>=0 and k>kl:
                x=0.;g=g1 if u else g0;ts=t1 if u else t0;t=f*(1+g)/F2
                if H[q,k]>=t:x=max(t,O[q,k])
                elif ts>0 and k-kl>=ts:x=O[q,k]
                elif xb and u and not B[q,k]:x=O[q,k]
                if x>0:
                    G+=x/f*F2-1;n+=1
                    if p_==0 and ne<len(out):out[ne,0]=q;out[ne,1]=kl;out[ne,2]=k;out[ne,3]=x/f*F2-1;ne+=1
                    q=-1
                else:st+=k-kl>8640
            if q<0 and k>=bl:
                for s in range(2):
                    z=Z1[s,k] if B[s,k] else Z0[s,k]
                    if z==z and L[s,k]<=z:
                        if np.random.random()<miss:bl=k+72
                        else:q=s;f=min(z,O[s,k]);kl=k;u=B[s,k]
                        break
            if k%288==0:
                v=G+(C[q,k]/f*F2-1 if q>=0 else 0.);pk=max(pk,v);dd=min(dd,v-pk)
        R[p_]=np.array([G+(C[q,b-1]/f*F2-1 if q>=0 else 0.),G,n,st/(b-a),dd])
    return R,ne
NONE=None
def run3(c):
    n,reg,th1,th0,g1,g0,t1,t0,xb=c;T5,O,H,L,C,Z,F=s2.D;B=F[reg];Zn=np.full_like(O,np.nan);buf=np.zeros((1,4))
    v=np.array([sim3(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z[th1] if th1 else Zn,Z[th0] if th0 else Zn,B,g1,g0,int(t1*288),int(t0*288),xb,10,.25,buf)[0].mean(0) for w in W]);return c,v
if __name__=='__main__':
    rng=np.random.default_rng(1);cf=[('app','mom28',80.,80.,.02,.02,0,0,False)]
    for i in range(700):cf.append((str(i),str(rng.choice(['mm20','mm50','mm100','mm200','mom28'])),float(rng.choice(THS)),rng.choice([None,80.,82.,84.]),float(rng.choice([.01,.015,.02,.03,.04,.06])),float(rng.choice([.01,.015,.02,.03,.04])),float(rng.choice([0,2,3,5,7,14,30])),float(rng.choice([0,2,3,5,7,14,30])),bool(rng.random()<.25)))
    with ProcessPoolExecutor(4,initializer=init) as e:R=list(e.map(run3,cf,chunksize=8))
    a=np.array([5000*r[1][wy<2023,0].mean() for r in R]);b=np.array([5000*r[1][wy>=2024,0].mean() for r in R]);w=np.array([5000*np.sort(r[1][:,0])[:7].mean() for r in R]);w1=np.array([5000*np.sort(r[1][wy<2023,0])[:5].mean() for r in R]);w2=np.array([5000*np.sort(r[1][wy>=2024,0])[:4].mean() for r in R])
    print('lien entre les deux périodes : gain',round(np.corrcoef(a,b)[0,1],2),'| app',a[0].round(),b[0].round(),w[0].round(),'| part des réglages qui battent l app : 2020-22',(a>a[0]).mean().round(2),'2024-26',(b>b[0]).mean().round(2))
    d=lambda r:f"{r[1]:6s} haussier {r[2]:.0f} % / +{100*r[4]:g} % / {r[6]:g} j | baissier "+(f"{r[3]:.0f} % / +{100*r[5]:g} % / {r[7]:g} j" if r[3] else 'rien')+(' | coupe si retournement' if r[8] else '')
    for lab,sc in(('choisis sur 2020-22 (gain + pires départs)',a+w1),('meilleurs des deux périodes (pour comprendre)',np.minimum(a/a[0],b/b[0])*2000+w)):
        print(lab)
        for i in np.argsort(-sc)[:12]:print(f'  {a[i]:+5.0f} || {b[i]:+5.0f} | 7 pires {w[i]:+5.0f} | {d(R[i][0])}')
    top=np.argsort(-(a+w1))[:35];print('moyenne des 35 choisis sur 2020-22 : 2024-26',b[top].mean().round(),'pires 2024-26',w2[top].mean().round(),'| app',b[0].round(),w2[0].round(),'| tous',b.mean().round(),w2.mean().round())
    import collections
    for nm,j in(('tendance',1),('seuil haussier',2),('seuil baissier',3),('objectif haussier',4),('objectif baissier',5),('durée haussier',6),('durée baissier',7),('retournement',8)):
        o=collections.defaultdict(list);[o[str(r[0][j])].append(i) for i,r in enumerate(R) if i];print(f'{nm:18s}',' | '.join(f'{k}: {a[v].mean():+.0f} / {b[v].mean():+.0f} / {w[v].mean():+.0f}' for k,v in sorted(o.items(),key=lambda x:(len(x[0]),x[0]))))
