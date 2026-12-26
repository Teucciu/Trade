# formules évoluées, 2e génération : N nouvelles graines (témoin de chance), B ce que la 1re génération n'explique pas, M plusieurs objectifs à la fois (+1,5 +2 +3 %), T durée d'attente avant la vente, W témoin (erreurs décalées)
import os,sys;os.environ.update(CUT='1704067200',FIN='1735689600',SEC='8');os.chdir('../r21');sys.path[:0]=['../r28','../r21','../r25']
import time,pickle,gcb;from gcb import *
ix_={k:i for i,k in enumerate(co)};YR=range(2022,2027);yr=pd.to_datetime(t,unit='s').year.values;sg=lambda z:1/(1+np.exp(-z));PW=np.where(app>=.70,1.,.15)
hit=lambda k,H=72:((A[:,ix_[k]]>=0)&(A[:,ix_[k]]<H)).astype(float)
S2=A[:,ix_['S2']];dur=np.log1p(np.where(S2>=0,np.minimum(S2,720),720.))
def cal(v,tr):   # valeur attendue selon la chance de l'app, apprise sur le passé (20 tranches)
    q=np.quantile(app[tr],np.linspace(0,1,21));b=np.clip(np.digitize(app,q[1:-1]),0,19);m=np.array([v[tr&(b==i)].mean() for i in range(20)]);return m[b]
UU={};RS={}
for a in YR:
    c=pd.Timestamp(f'{a}-01-01').timestamp();tr=ok&(t<c-80*3600);q=np.sort(V[np.random.default_rng(0).choice(np.flatnonzero(tr),4000)],0);U_=np.empty_like(V)
    for j in range(V.shape[1]):U_[:,j]=np.searchsorted(q[:,j],V[:,j])/2000-1
    UU[a]=U_;O=0
    for tg in('y','z'):
        F=pickle.load(open(f'../r28/gc-{tg}{a}.pkl','rb'))['fFalse']
        for s,f,_ in F:x=val(f,U_)*s;O=O+(x-x[tr].mean())/x[tr].std()
    O=O/O[tr].std();RS[a,'S1']=O;RS[a,'N']=(y-app)*PW;RS[a,'B']=(y-sg(lo_+.06*O))*PW
    RS[a,'M']=PW*sum((v-cal(v,tr))/np.sqrt((v[tr]).mean()*(1-v[tr].mean())) for v in(hit('S1.5'),hit('S2'),hit('S3')))/3;RS[a,'T']=-PW*(dur-cal(dur,tr));RS[a,'W']=RS[a,'N'];RS[a,'tr']=tr
SEC=8.;NS=12
def evo2(z):
    a,k,seed=z;tr=RS[a,'tr'];IT=np.flatnonzero(tr)[seed%2::2];UT=UU[a][IT];wk=np.unique(t[IT]//(14*86400),return_inverse=True)[1];nw=wk.max()+1;H1=np.arange(nw)<nw//2;rg=np.random.default_rng(1000*a+seed*10+'NBMTW'.index(k));r=RS[a,k][IT].astype(np.float32)
    if k=='W':r=np.roll(r,int(rg.integers(10000,22000)))
    r=r-r.mean();n=V.shape[1];new=lambda:(int(rg.integers(len(OPS))),int(rg.integers(n)),int(rg.integers(n)))
    def score(f):
        x=val(f,UT);x=x-x.mean();sd=x.std()
        if sd<1e-3:return 0.,0.
        g=np.bincount(wk,x*r/sd,nw);T1=g[H1].sum()/np.sqrt((g[H1]**2).sum()+1e-9);T2=g[~H1].sum()/np.sqrt((g[~H1]**2).sum()+1e-9);s=np.sign(T1+T2);return min(s*T1,s*T2),s
    def mut(f):
        q=rg.random()
        if isinstance(f,(int,np.integer)):return int(rg.integers(n)) if q<.7 else new()
        if q<.3:return(int(rg.integers(len(OPS))),f[1],f[2])
        return(f[0],mut(f[1]),f[2]) if q<.65 else (f[0],f[1],mut(f[2]))
    P_=[(score(f),f) for f in(new() for _ in range(250))];t0=time.time();cnt=250
    while time.time()-t0<SEC:
        P_.sort(key=lambda v:-v[0][0]);P_=P_[:60];ch=[]
        for _ in range(90):
            a_=P_[int(60*rg.random()**2)][1];b_=P_[int(60*rg.random()**2)][1];f=mut(a_) if rg.random()<.75 else (int(rg.integers(len(OPS))),a_,b_)
            if dep(f)<=3:ch.append(f)
        have={str(f) for _,f in P_};ch=[f for f in ch if str(f) not in have];P_+=[(score(f),f) for f in ch];cnt+=len(ch)
    P_.sort(key=lambda v:-v[0][0]);return z,cnt,[(s[1],f) for s,f in P_[:3]]
if __name__=='__main__':
    J=[(a,k,s) for s in range(NS) for k in 'NBMTW' for a in YR];F={};t0=time.time()
    with ProcessPoolExecutor(4) as e:
        for (a,k,s),c,B in e.map(evo2,J):F.setdefault((a,k),[]).extend(B)
    S={k:np.zeros(len(t)) for k in 'NBMTW'};S['1']=np.zeros(len(t))
    for a in YR:
        tr=RS[a,'tr'];w=ok&(yr==a)&(t>=pd.Timestamp(f'{a}-01-01').timestamp());S['1'][w]=RS[a,'S1'][w]
        for k in 'NBMTW':
            o=0
            for s,f in F[a,k]:x=val(f,UU[a])*s;o=o+(x-x[tr].mean())/x[tr].std()
            S[k][w]=(o/o[tr].std())[w]
    pickle.dump((F,S),open('../r40/f1.pkl','wb'));print(c,'formules par graine, durée',round(time.time()-t0))
