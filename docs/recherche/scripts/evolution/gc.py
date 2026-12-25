# formules créées par évolution : combinaisons des 213 mesures, sélection sur 2020-23 (corrélation avec l'erreur de l'app), jugées sur 2024-26 ; témoin : erreurs décalées dans le temps
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
import time
import re
LONG=re.compile(r'^(lo|hi|vw|rng|eff|buy|vol|al|ah)(1440|2160|4320|8760)(_l)?$')
CO=[i for i,k in enumerate(co) if k not in('t','D','W','S1','S1.5','S2','S3','S5','app') and not LONG.match(k)];ok=np.isfinite(app);cut=1704067200
V=np.nan_to_num(A[:,CO]).astype(np.float32);cut=float(os.environ['CUT']);fin_=float(os.environ['FIN']);tr=ok&(t<cut-80*3600);te=ok&(t>=cut)&(t<fin_);s_=np.random.default_rng(0).choice(np.flatnonzero(tr),4000);q=np.sort(V[s_],0)
U=np.empty_like(V)
for j in range(V.shape[1]):U[:,j]=np.searchsorted(q[:,j],V[:,j])/2000-1   # rang entre -1 et 1, appris sur le passé
PW=np.where(app>=.70,1.,.15);res=((y-app)*PW).astype(np.float32);IT=np.flatnonzero(tr);IE=np.flatnonzero(te);UT=U[IT];wk=np.unique(t[IT]//(14*86400),return_inverse=True)[1];nw=wk.max()+1
OPS=[lambda a,b:a*b,lambda a,b:np.maximum(a,b),lambda a,b:np.minimum(a,b),lambda a,b:np.abs(a-b),lambda a,b:a+b,lambda a,b:a-b,lambda a,b:np.where(b>0,a,-a),lambda a,b:a*(b>.5),lambda a,b:np.sin(3*a+b),lambda a,b:np.exp(-4*(a*a+b*b)),lambda a,b:np.tanh(3*a)*np.tanh(3*b)]
NM=['×','max','min','|−|','+','−','signe','si haut','sin','cloche','tanh']
def val(f,M):return M[:,f] if isinstance(f,(int,np.integer)) else OPS[f[0]](val(f[1],M),val(f[2],M))
def txt(f):return co[CO[f]] if isinstance(f,(int,np.integer)) else f'({txt(f[1])} {NM[f[0]]} {txt(f[2])})'
def dep(f):return 0 if isinstance(f,(int,np.integer)) else 1+max(dep(f[1]),dep(f[2]))
def score(f,r):
    x=val(f,UT);x=x-x.mean();sd=x.std()
    if sd<1e-3:return 0.,0.
    g=np.bincount(wk,x*r/sd,nw);T1=g[H1].sum()/np.sqrt((g[H1]**2).sum()+1e-9);T2=g[~H1].sum()/np.sqrt((g[~H1]**2).sum()+1e-9);s=np.sign(T1+T2);return min(s*T1,s*T2),s    # la plus faible des deux moitiés du passé
H1=np.arange(nw)<nw//2
def evo(a):
    seed,wit=a;rg=np.random.default_rng(seed);r=res[IT]
    if wit:   # témoin : erreurs décalées de 200 à 900 jours à crypto égale
        k=int(rg.integers(20000,45000));r=np.roll(r,k)
    r=r-r.mean();n=V.shape[1];new=lambda:(int(rg.integers(len(OPS))),int(rg.integers(n)),int(rg.integers(n)));P_=[(score(f,r),f) for f in(new() for _ in range(250))];cnt=250;t0=time.time()
    def mut(f):
        z=rg.random()
        if isinstance(f,(int,np.integer)):return int(rg.integers(n)) if z<.7 else new()
        if z<.3:return(int(rg.integers(len(OPS))),f[1],f[2])
        return(f[0],mut(f[1]),f[2]) if z<.65 else (f[0],f[1],mut(f[2]))
    while time.time()-t0<float(os.environ['SEC']):
        P_.sort(key=lambda v:-v[0][0]);P_=P_[:60];ch=[]
        for _ in range(90):
            a_=P_[int(60*rg.random()**2)][1];b_=P_[int(60*rg.random()**2)][1];f=mut(a_) if rg.random()<.75 else (int(rg.integers(len(OPS))),a_,b_)
            if dep(f)<=3:ch.append(f)
        have={txt(f) for _,f in P_};ch=[f for f in ch if txt(f) not in have];P_+=[(score(f,r),f) for f in ch];cnt+=len(ch)
    P_.sort(key=lambda v:-v[0][0]);return seed,wit,cnt,[(s[0],s[1],f) for s,f in P_[:6]]

if __name__=='__main__':
    ns=int(os.environ['NS']);import pickle
    with ProcessPoolExecutor(4) as e:L=list(e.map(evo,[(1000+i,i>=ns*2//3) for i in range(ns)]))
    O={}
    for wit in(False,True):
        S=np.zeros(len(t));tt=[];n=0;ff=[]
        for sd,w,c,B in L:
            if w!=wit:continue
            n+=c
            for s,sg_,f in B[:3]:x=val(f,U)*sg_;x=(x-x[IT].mean())/x[IT].std();S+=x;z=x[IE]*res[IE];tt.append(z.mean()/se(z,t[IE]));ff.append((sg_,f,txt(f)))
        S/=S[IT].std();O[wit]=np.where(te,S,0.);z=S[IE]*res[IE];print(('témoin' if wit else 'vrai  '),f'{n} formules, {len(tt)} gardées, t hors du passé : moyen {np.mean(tt):+.2f}, positives {np.mean(np.array(tt)>0):.0%}, ensemble {z.mean()/se(z,t[IE]):+.2f}',flush=True);O[f'f{wit}']=ff
    pickle.dump(O,open(f"../r28/gc-{os.environ['TAG']}.pkl",'wb'));print('fin')
