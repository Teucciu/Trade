# h1 corrigé (moyenne de toute la période, pas du mois) + méthodes de grands traders / mathématiciens + témoin : marchés au hasard
import sys;from h1 import *
import numba as nb
def big(b,tf):
    P={};o,h,l,c,v=b.o,b.h,b.l,b.c,b.v;n=len(b);A=(h-l).rolling(14).mean();r=np.log(c).diff();vz=v/v.rolling(50).mean();add=lambda n_,u,q:P.update({n_:(np.asarray(S(u).fillna(False),bool),np.asarray(S(q).fillna(False),bool))});F=lambda x:x.fillna(False).astype(bool)
    # Wyckoff : range étroit de 60 bougies après un mouvement, faux passage sous le support, puis signe de force
    H=h.shift(1).rolling(60).max();L=l.shift(1).rolling(60).min();w=(H-L)/c;rg=w<w.rolling(500,min_periods=200).quantile(.35);pre=np.log(c.shift(60)/c.shift(180))
    sp=rg&(pre<0)&(l<L)&(c>L);ut=rg&(pre>0)&(h>H)&(c<H);add('Wyckoff : spring d’accumulation',sp,ut)
    sp1=sp.rolling(20).max().shift(1)>0;ut1=ut.rolling(20).max().shift(1)>0;mid=(H+L)/2;add('Wyckoff : spring puis signe de force',sp1&(c>mid)&(c.shift(1)<=mid.shift(1))&(vz>1),ut1&(c<mid)&(c.shift(1)>=mid.shift(1))&(vz>1))
    add('Wyckoff : test à faible volume (LPS)',sp1&(l<L*1.0+.25*(H-L))&(vz<.7)&(c>o),ut1&(h>H-.25*(H-L))&(vz<.7)&(c<o))
    add('Wyckoff : effort sans résultat',(vz>2)&((c-o).abs()<.3*A)&(l<=L*1.002),(vz>2)&((c-o).abs()<.3*A)&(h>=H*.998));add('Wyckoff : climax de vente / d’achat',(vz>3)&((h-l)>2*A)&(l<L)&((c-l)/(h-l)>.5),(vz>3)&((h-l)>2*A)&(h>H)&((c-l)/(h-l)<.5))
    # traders
    H55=h.shift(1).rolling(55).max();L55=l.shift(1).rolling(55).min();add('Turtles : cassure 55 (Dennis)',(c>H55)&(c.shift(1)<=H55.shift(1)),(c<L55)&(c.shift(1)>=L55.shift(1)))
    m150=c.rolling(150).mean();m30=c.rolling(30).mean();add('Weinstein : entrée en stage 2 / 4',(c>m150)&(c.shift(1)<=m150.shift(1))&(m150>m150.shift(10))&(vz>1.5),(c<m150)&(c.shift(1)>=m150.shift(1))&(m150<m150.shift(10))&(vz>1.5))
    bx=(h.shift(1).rolling(10).max()-l.shift(1).rolling(10).min())<2.2*A.shift(1);add('Darvas : sortie de boîte',bx&(c>h.shift(1).rolling(10).max())&(vz>1.3),bx&(c<l.shift(1).rolling(10).min())&(vz>1.3))
    add('Larry Williams : cassure de volatilité',c>o+.6*(h-l).shift(1),c<o-.6*(h-l).shift(1));d=c.diff();u2=d.clip(lower=0).ewm(alpha=.5).mean();d2=(-d.clip(upper=0)).ewm(alpha=.5).mean();r2=100-100/(1+u2/d2);m200=c.rolling(200).mean();add('Connors RSI-2 dans la tendance',(r2<5)&(c>m200),(r2>95)&(c<m200))
    pv=S(np.where(h.shift(3)==h.rolling(7).max(),h.shift(3),np.nan)).ffill();pl=S(np.where(l.shift(3)==l.rolling(7).min(),l.shift(3),np.nan)).ffill();add('Livermore : point pivot cassé + volume',(c>pv)&(c.shift(1)<=pv.shift(1))&(c>m150)&(vz>1.5),(c<pl)&(c.shift(1)>=pl.shift(1))&(c<m150)&(vz>1.5))
    pvu=S(np.where(l.shift(3)==l.rolling(7).min(),l.shift(3),np.nan)).dropna();hl=(pvu>pvu.shift(1)).reindex(c.index).ffill().fillna(False).astype(bool);pvd=S(np.where(h.shift(3)==h.rolling(7).max(),h.shift(3),np.nan)).dropna();lh=(pvd<pvd.shift(1)).reindex(c.index).ffill().fillna(False).astype(bool);add('Dow : creux + sommets montants',hl&~lh&(c>pv)&(c.shift(1)<=pv.shift(1)),~hl&lh&(c<pl)&(c.shift(1)>=pl.shift(1)))
    for k in(20,60): z=np.log(c/c.shift(k))/(r.rolling(200).std()*np.sqrt(k));add(f'élan {k} (Moskowitz)',(z>1)&(z.shift(1)<=1),(z<-1)&(z.shift(1)>=-1))
    # mathématiciens
    q=8;vr=r.rolling(q).sum().rolling(300).var()/(q*r.rolling(300).var());rs=np.sign(r.rolling(q).sum());ex=r.rolling(q).sum().abs()>1.5*r.rolling(300).std()*np.sqrt(q)
    add('Hurst > ½ : suivre (Mandelbrot)',(vr>1.15)&ex&(rs>0),(vr>1.15)&ex&(rs<0));add('Hurst < ½ : retour (Mandelbrot)',(vr<.85)&ex&(rs<0),(vr<.85)&ex&(rs>0))
    x=np.log(c);mx,my=x.shift(1).rolling(200).mean(),x.rolling(200).mean();bt=((x*x.shift(1)).rolling(200).mean()-mx*my)/(x.shift(1).rolling(200).var(ddof=0));re=x-my-bt*(x.shift(1)-mx);so=re.rolling(200).std()/np.sqrt((1-bt**2).clip(lower=1e-6));zz=(x-my)/so;hv=np.log(2)/(-np.log(bt.clip(.01,.9999)));add('Ornstein-Uhlenbeck : 1,5 σ, demi-vie < 30',(zz<-1.5)&(hv<30),(zz>1.5)&(hv<30))
    k1,k2=kal(x.values);kv=S(k2/np.maximum(r.rolling(200).std().values,1e-9));add('Kalman : la pente change de signe',(kv>.05)&(kv.shift(1)<=.05),(kv<-.05)&(kv.shift(1)>=-.05))
    # chaînes de Markov : 3 états (baisse, calme, hausse) × agitation ; proba apprise sur le passé
    st=(np.digitize((r/r.rolling(200).std()).fillna(0),[-.5,.5])*3+np.digitize((r/r.rolling(200).std()).shift(1).fillna(0),[-.5,.5]));p=mk(st.astype(np.int64),r.fillna(0).values);ps=S(p)/r.rolling(200).std();add('Markov : états appris sur le passé',ps>ps.rolling(2000,min_periods=300).quantile(.95),ps<ps.rolling(2000,min_periods=300).quantile(.05))
    up=(r>0).astype(float).rolling(50).mean().clip(.01,.99);H_=-(up*np.log2(up)+(1-up)*np.log2(1-up));add('Shannon : entropie basse, suivre',(H_<H_.rolling(1000,min_periods=300).quantile(.05))&(up>.5),(H_<H_.rolling(1000,min_periods=300).quantile(.05))&(up<.5))
    rv=r.rolling(10).std()/r.rolling(200).std();add('Engle : volatilité écrasée, sens de la bougie',(rv<.4)&(c>o),(rv<.4)&(c<o))
    return P
@nb.njit(cache=True)
def kal(x):
    n=len(x);a=x[0];b=0.;P00,P01,P11=1.,0.,1.;A=np.empty(n);B=np.empty(n);qa,qb,R=1.,.0005,3.
    for i in range(n):
        a+=b;P00,P01,P11=P00+2*P01+P11+qa,P01+P11,P11+qb;k0=P00/(P00+R);k1=P01/(P00+R);e=x[i]-a;a+=k0*e;b+=k1*e;P11-=k1*P01;P01*=1-k0;P00*=1-k0;A[i]=a;B[i]=b
    return A,B
@nb.njit(cache=True)
def mk(s,r):
    n=len(r);S0=np.zeros(9);N=np.full(9,50.);p=np.zeros(n)
    for i in range(1,n): S0[s[i-1]]+=r[i];N[s[i-1]]+=1;p[i]=S0[s[i]]/N[s[i]]
    return p
def job(a):
    tf,seed=a;R=[];C=pd.Timestamp('2024-01-01').timestamp()
    for s in('BTC','ETH'):
        d=load(s)
        if seed:   # témoin : on tire au hasard des semaines entières et leur sens ; le lien passé/futur au-delà d'une semaine disparaît, dans la semaine le sens est tiré par heure
            g=np.random.default_rng(seed);n=len(d['t']);sg=np.repeat(g.choice([-1.,1.],n//12+1),12)[:n];lc=np.log(d['c']);lo_=np.log(d['o']);pr=np.r_[lo_[0],lc[:-1]];oo,hh,ll,cc=lo_-pr,np.log(d['h'])-pr,np.log(d['l'])-pr,lc-pr;hn=np.where(sg>0,hh,-ll);ln=np.where(sg>0,ll,-hh);b0=np.r_[0,np.cumsum(cc*sg)[:-1]]+10;d=dict(d,o=np.exp(b0+oo*sg),h=np.exp(b0+hn),l=np.exp(b0+ln),c=np.exp(b0+cc*sg),tb=np.where(sg>0,d['tb'],d['v']-d['tb']))
        b=bars(d,TF[tf]);u=bars(d,TF[UPT[tf]]);w=TF[UPT[tf]]*300;tr=S(trend(u),index=u.t+w).reindex(b.t+TF[tf]*300,method='ffill').fillna(0).values;P={**pats(b,tf),**big(b,tf)};lo=np.log(b.o.values);n=len(b);te=b.t.values>=C;wk=(b.t.values//604800).astype(int)
        for H in(4,12,24):
            f=np.full(n,np.nan);f[:n-H-1]=(lo[H+1:]-lo[1:n-H])*100;f[:250]=np.nan
            for z in(te,~te): f[z]-=np.nanmean(f[z])
            for nm,(pu,pd_) in P.items():
                for side,m in((1,pu),(-1,pd_)):
                    for fl,g_ in(('',True),('unité sup. d’accord',tr==side),('unité sup. contraire',tr==-side)):
                        i=np.where(m&g_&~np.isnan(f))[0];R.append((tf,nm,side,fl,H,f[i]*side,wk[i]//(4 if tf=='1j' else 1),te[i]))
    Z={}
    for *k,x,w,e in R: Z.setdefault(tuple(k),[]).append((x,w,e))
    out=[]
    for k,L in Z.items():
        x=np.concatenate([a for a,_,_ in L]);w=np.concatenate([a for _,a,_ in L]);e=np.concatenate([a for _,_,a in L]);q=[]
        for z in(~e,e):
            if z.sum()<30: q+=[0,np.nan,np.nan];continue
            g=np.bincount(w[z]-w[z].min(),x[z]);q+=[int(z.sum()),x[z].mean(),g.sum()/np.sqrt((g**2).sum())]
        out.append((seed,*k,*q))
    return out
if __name__=='__main__':
    NS=12
    with ProcessPoolExecutor(4) as ex: O=sum(ex.map(job,[(tf,s) for s in range(NS+1) for tf in TF]),[])
    T=pd.DataFrame(O,columns=['g','tf','methode','sens','filtre','H','n1','m1','t1','n2','m2','t2']);T.to_pickle('data/h2.pkl');T=T.dropna();pd.set_option('display.width',220,'display.max_rows',200,'display.max_colwidth',48)
    r=T.groupby('g').apply(lambda V:pd.Series(dict(regles=len(V),bonnes=(V.t1>2).sum(),tiennent=((V.t1>2)&(V.m2>0)).sum(),confirmees=((V.t1>2)&(V.t2>2)).sum(),achats_conf=((V.t1>2)&(V.t2>2)&(V.sens==1)).sum(),corr=V.t1.corr(V.t2))),include_groups=False);print('VRAI MARCHÉ :',r.loc[0].round(2).to_dict());print('HASARD (moyenne, max) :',r.loc[1:].mean().round(1).to_dict(),'| max confirmées',r.loc[1:].confirmees.max(),'achats',r.loc[1:].achats_conf.max())
    V=T[T.g==0];B=V[V.sens==1];print('\nAchats, t1>2 en recherche puis t2 :');print(B[(B.t1>2)&(B.t2>1)].sort_values('t2',ascending=False).drop(columns='g').head(20).round(2).to_string(index=False));print('\nVentes / risques de baisse :');W=V[V.sens==-1];print(W[(W.t1>2)&(W.t2>1)].sort_values('t2',ascending=False).drop(columns='g').head(12).round(2).to_string(index=False))
    nm=set(big(bars(load('BTC'),288),'1j'));print('\nGrands traders / mathématiciens, achats, meilleur filtre en recherche → vérification :');Q=B[B.methode.isin(nm)];Q=Q.loc[Q.groupby('methode').t1.idxmax()];print(Q.drop(columns=['g','sens']).sort_values('t2',ascending=False).round(2).to_string(index=False))
