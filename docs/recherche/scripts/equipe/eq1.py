# compte : règle ALL IN de l'app (84 % + pas de chute) seule, avec l'équipe en plus, et l'équipe seule ; bougies 5 min, frais, regards en retard
import os,sys
sys.path.insert(0,'../r29');os.chdir('../r29');import p1,n1,n2;from p1 import *
import b3x
def initE():
    p1.initz();T5=n1.D[0];os.chdir('.');n1.E={}
    D=b3x.D
    for c in('base','profond','souches'):
        M=b3x.rk((b3x.rk(D[f'scanner|Y1|{c}'])+b3x.rk(D[f'graphique|Y1|{c}']))/2);o=[]
        for i in b3x.I:tt=D.t.values[i]+3600;j=np.searchsorted(tt,T5,'right')-1;o.append(np.where(T5-tt[j]<3600,M[i][j],np.nan))
        n1.E[c]=np.array(o)
@nb.njit
def simt(a,b,O,H,L,C,Z,ok,mk,no,lk,tp,sl,hold):
    # Z,ok : ordre limite de l'app ; mk : achat au marché quand l'équipe dit oui (au regard) ; no : l'équipe interdit ; sl 0 = jamais à perte (achats de l'équipe seulement) ; hold : sortie après x barres
    cv=np.zeros((b-a)//288+1);q=-1;f=0.;kl=0;G=0.;n=0;P=np.full(2,np.nan);kd=0;ne=0;ge=0.;we=0;bz=0
    for k in range(a,b):
        if q>=0 and k>kl:
            bz+=1;g=tp if kd else .02;t=f*(1+g)/F2;x=0.
            if kd and sl>0 and L[q,k]<=f*(1-sl):x=min(O[q,k],f*(1-sl))
            elif H[q,k]>=t:x=max(t,O[q,k])
            elif kd and hold and k-kl>=hold:x=C[q,k]
            if x>0:
                v=x/f*F2-1;G+=v;n+=1
                if kd:ge+=v;ne+=1;we+=v>0
                q=-1;P[:]=np.nan
        if q<0:
            if lk[k]:
                m=-1;bd=9.;P[:]=np.nan
                for s in range(2):
                    if mk[s,k] and q<0:q=s;f=O[s,k];kl=k;kd=1
                if q<0:
                    for s in range(2):
                        p=Z[s,k] if ok[s,k] and not no[s,k] else np.nan
                        if p==p and 1-p/O[s,k]<bd:bd=1-p/O[s,k];m=s
                    if m>=0:P[m]=Z[m,k]
            if q<0:
                for s in range(2):
                    if P[s]==P[s] and L[s,k]<=P[s]:q=s;f=min(P[s],O[s,k]);kl=k;kd=0;break
        if (k-a)%288==287:cv[(k-a)//288]=G+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return cv[:(b-a)//288],n,ne,ge,we,bz/(b-a)
def jb(c):
    nm,sc,sd=c;v=CF[nm];T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15);kn=ag|bu;E=n1.E[v.get('m','base')]
    if v.get('shift'):E=np.roll(E,v['shift']*2016,1)
    mk=(E>=v['on']) if v.get('on') else np.zeros_like(kn)
    if v.get('nofall'):mk=mk&kn
    if v.get('bull'):mk=mk&bu
    no=(E<=v['off']) if v.get('off') else np.zeros_like(kn)
    Zz=n1.ZZ[84]
    if v.get('low'):Zz=np.where(E>=v['lo'],n1.ZZ[v['low']],Zz)
    ok=kn if not v.get('alone') else np.zeros_like(kn)
    r=simt(0,len(T5),O,H,L,C,Zz,ok,mk,no,lk,v.get('tp',.02),v.get('sl',0.),v.get('hold',0));return c,r[0]*5500,r[1:]
CF={'app seule':{}}
for on in(.93,.97):
    for tp,sl in((.02,.02),(.03,.02),(.04,.03),(.06,.04)):CF[f'équipe seule ≥{on} +{tp*100:.0f}/−{sl*100:.0f}']=dict(alone=1,on=on,tp=tp,sl=sl)
    CF[f'équipe seule ≥{on} jamais à perte']=dict(alone=1,on=on)
    CF[f'app + équipe ≥{on} jamais à perte']=dict(on=on);CF[f'app + équipe ≥{on} hors chute']=dict(on=on,nofall=1);CF[f'app + équipe ≥{on} +4/−3']=dict(on=on,tp=.04,sl=.03);CF[f'app + équipe ≥{on} marché haussier']=dict(on=on,bull=1)
for off in(.07,.2,.4):CF[f'app, équipe interdit ≤{off}']=dict(off=off)
for lw in(75,78,80):CF[f'app, zone {lw} si équipe ≥.8']=dict(low=lw,lo=.8)
def show(CFn,S,sds):
    J=[(n,s,d) for s in S for n in CFn for d in range(sds)]
    with ProcessPoolExecutor(3,initializer=initE) as e:R=list(e.map(jb,J,chunksize=4))
    i=0
    for s in S:
        print(s)
        for n in CFn:
            X=R[i:i+sds];i+=sds;v=np.mean([x[1] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);w=np.array([[x[1][j+182]-x[1][j] for j in range(0,nd-182,7)] for x in X]).ravel();q=np.mean([x[2] for x in X],0)
            print(f"  {n:40s} {p.sum()/6.47:+6.0f}/an | "+' '.join(f'{p[y==k].sum():+6.0f}' for k in ys)+f' | 6 mois perdants {100*(w<0).mean():2.0f} %, 5 % pires {np.quantile(w,.05):+6.0f} | ventes/an {q[0]/6.47:.0f}, équipe {q[1]/6.47:.0f} ({100*q[3]/max(q[1],1):.0f} % gagnants, {100*q[2]/max(q[1],1):+.2f} % par achat), placé {100*q[4]:.0f} %',flush=True)
if __name__=='__main__':show(CF,['chaque heure'],3)
