# pistes neuves avec la règle actuelle (84 %, chute, ordre gardé 80-88) : regard toutes les 5 min, seuil qui baisse après des jours sans achat, objectif selon l'agitation, moitié-moitié, une seule crypto
from m1 import *
@nb.njit
def sx(O,H,L,C,Z,TH,ok,lk,G0,mo,nm,tg0,dec,dday,tmin,only,lohi):
    # Z : (nt,2,n) prix pour chaque chance TH ; seuil = max(tmin, tg0 − dec x (jours sans position / dday)) ; G0 : objectif par barre (2,n)
    n=O.shape[1];R=np.zeros(nm);cv=np.zeros(n//288);tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;g=.02;v=0;st=0;fr=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*(1+g)/F2
            if H[q,k]>=t:x=max(t,O[q,k])/f*F2-1;R[mo[k]]+=x;tot+=x;v+=1;q=-1;s0=-1;fr=k
            else:st+=1
        if q<0:
            if lk[k]:
                th=max(tmin,tg0-dec*np.floor((k-fr)/288/dday)) if dec>0 else tg0
                a=int(round((th-TH[0])/2));al=max(0,a-2);ah=min(len(TH)-1,a+2);b=-1;bd=9.
                for s in range(2):
                    if only>=0 and s!=only:continue
                    z=Z[a,s,k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                keep=False
                if lohi and s0>=0 and ok[s0,k]:
                    lo=Z[al,s0,k];hi=Z[ah,s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Z[a,s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Z[a,b,k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kl=k;g=G0[s0,k]
        if k%288==287:cv[k//288]=tot+(C[q,k]/f*F2-1 if q>=0 else 0.)
    return cv,R,v,st/n
def init2():
    init();T5,O,H,L,C,Z,hr,ag,bu=n1.D;global E
    d=pd.to_datetime(T5,unit='s');mo=((d.year-d.year[0])*12+d.month-d.month[0]).values.astype(np.int64);ZZ=np.stack([Z[t] for t in n1.TH]);V=[]
    for s in(0,1):x=pd.Series(np.diff(np.log(C[s]),prepend=np.log(C[s,0])));v=np.sqrt((x**2).rolling(288*7).mean()*288);V.append((v/v.rolling(288*365,min_periods=288*60).median()).shift(1).bfill().values)
    E=dict(mo=mo,ZZ=ZZ,TH=np.array(n1.TH),V=np.stack(V))
def j2(c):
    nm,sc,fl,tg0,dec,dday,tmin,only,gm,lohi,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if sc=='5 min':lk=np.random.default_rng(sd).random(len(T5))>.15
    else:hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15)
    G=np.full(O.shape,.02) if not gm else np.clip(.02*E['V']**gm,.01,.05);return sx(O,H,L,C,E['ZZ'],E['TH'],ag|bu,lk,G,E['mo'],E['mo'][-1]+1,tg0,dec,dday,tmin,only,lohi)
S='8h 12h 16h 20h 24h'
def pr2(CF,R,ND):
    rng=np.random.default_rng(0);V=[np.mean([x[0] for x in R[ND*i:ND*i+ND]],0) for i in range(len(CF))]
    for i,c in enumerate(CF):
        v=V[i];nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);d=(p-np.diff(V[0],prepend=0))[:nd//91*91].reshape(-1,91).sum(1);bs=np.array([d[rng.integers(0,len(d),len(d))].mean() for _ in range(2000)])*4;X=R[ND*i:ND*i+ND];M=100*np.array([x[1] for x in X])
        print(f"{c[0]:44s} {100*v[-1]/nd*30.4:+5.2f} %/mois | 20-22 {100*p[y<2023].mean()*30.4:+5.2f} 23-26 {100*p[y>=2023].mean()*30.4:+5.2f} | écart {100*d.mean()/3:+5.2f} ({100*np.quantile(bs,.05)/12:+.2f} à {100*np.quantile(bs,.95)/12:+.2f}) | mois ≥10 % {100*(M>=10).mean():2.0f} | ventes/mois {np.mean([x[2] for x in X])/nd*30.4:.1f} | placé {100*np.mean([x[3] for x in X]):2.0f} %",flush=True)
if __name__=='__main__':
    n1.TH[:]=[74.,76.,78.,80.,82.,84.,86.,88.,90.];B=(S,1,84.,0,1,84.,-1,0,1)
    m=lambda nm,**k:(nm,)+tuple(k.get(a,b) for a,b in zip(('sc','fl','tg','dec','dd','tmin','only','gm','lohi'),B))
    CF=[m('règle de l\'app, 5 regards'),m('chaque heure',sc='chaque heure'),m('toutes les 5 min (robot)',sc='5 min')]+[m(f'seuil −2 tous les {d} j sans achat, min {t:.0f}',dec=2,dd=d,tmin=t) for d in(5,10,20) for t in(80.,76.)]+[m(f'objectif selon l\'agitation, force {g}',gm=g) for g in(.5,1.,-.5)]+[m('BTC seul',only=0),m('ETH seul',only=1),m('86 %',tg=86.,tmin=86.)]
    ND=6
    with ProcessPoolExecutor(3,initializer=init2) as e:R=list(e.map(j2,[c+(d,) for c in CF for d in range(ND)],chunksize=4))
    i=[c[0] for c in CF].index('BTC seul');a,b=R[ND*i:ND*i+ND],R[ND*i+ND:ND*i+2*ND];R+=[((x[0]+z[0])/2,(x[1]+z[1])/2,(x[2]+z[2])/2,(x[3]+z[3])/2) for x,z in zip(a,b)];pr2(CF+[('moitié BTC, moitié ETH',)],R,ND)
