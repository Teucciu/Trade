# laisser courir la vente quand l'équipe voit une hausse : achat = règle de l'app ; à chaque regard, si l'équipe ≥ on, objectif monté à tp2, et dès +2 % atteint un plancher à +fl ; sinon vente à +2 %
import eq1;from eq1 import *
@nb.njit
def simr(a,b,O,H,L,C,Z,ok,E,lk,on,tp2,fl,trail):
    cv=np.zeros((b-a)//288+1);q=-1;f=0.;kl=0;G=0.;n=0;P=np.full(2,np.nan);up=False;arm=False;nr=0;gr=0.;hi=0.;bz=0
    for k in range(a,b):
        if q>=0 and k>kl:
            bz+=1
            if lk[k]:
                up=E[q,k]>=on
            x=0.;t2=f*1.02/F2
            if arm:
                s=max(f*(1+fl)/F2,hi*(1-trail) if trail>0 else 0.);tt=f*(1+tp2)/F2
                if not up and lk[k]:x=O[q,k]
                elif L[q,k]<=s:x=min(O[q,k],s)
                elif H[q,k]>=tt:x=max(tt,O[q,k])
                hi=max(hi,H[q,k])
            elif H[q,k]>=t2:
                if up:arm=True;hi=H[q,k]
                else:x=max(t2,O[q,k])
            if x>0:
                v=x/f*F2-1;G+=v;n+=1
                if arm:nr+=1;gr+=v-.02
                q=-1;P[:]=np.nan;arm=False;up=False
        if q<0:
            if lk[k]:
                m=-1;bd=9.;P[:]=np.nan
                for s in range(2):
                    p=Z[s,k] if ok[s,k] else np.nan
                    if p==p and 1-p/O[s,k]<bd:bd=1-p/O[s,k];m=s
                if m>=0:P[m]=Z[m,k]
            for s in range(2):
                if P[s]==P[s] and L[s,k]<=P[s]:q=s;f=min(P[s],O[s,k]);kl=k;up=E[s,k]>=on;break
        if (k-a)%288==287:cv[(k-a)//288]=G+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return cv[:(b-a)//288],n,nr,gr,0,bz/(b-a)
def jr(c):
    nm,sc,sd=c;v=CR[nm];T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15);E=n1.E[v.get('m','base')]
    if v.get('shift'):E=np.roll(E,v['shift']*2016,1)
    r=simr(0,len(T5),O,H,L,C,n1.ZZ[84],ag|bu,np.nan_to_num(E),lk,v['on'],v['tp'],v['fl'],v.get('tr',0.));return c,r[0]*5500,r[1:]
CR={'vente à +2 % toujours':dict(on=9,tp=.02,fl=0.)}
for on in(-1,.5,.7,.8,.9,.93):
    for tp,fl,tr in((.04,.01,0.),(.06,.01,0.),(.1,.01,.02),(.1,.01,.03)):CR[f'≥{on} vers +{tp*100:.0f}, plancher +{fl*100:.0f}{f", suiveur {tr*100:.0f}" if tr else ""}']=dict(on=on,tp=tp,fl=fl,tr=tr)
if __name__=='__main__':
    for sc,sds in(('chaque heure',2),('8h 12h 16h 20h 24h',6)):
        with ProcessPoolExecutor(3,initializer=initE) as e:R=list(e.map(jr,[(n,sc,d) for n in CR for d in range(sds)],chunksize=4))
        print(sc);i=0
        for n in CR:
            X=R[i:i+sds];i+=sds;v=np.mean([x[1] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);q=np.mean([x[2] for x in X],0);print(f"  {n:42s} {p.sum()/6.47:+6.0f}/an | "+' '.join(f'{p[y==k].sum():+6.0f}' for k in ys)+f' | ventes/an {q[0]/6.47:.0f} dont laissées courir {q[1]/6.47:.0f} ({100*q[2]/max(q[1],1):+.2f} % de plus que +2 %)')
