# moteur commun : un départ par mois (2020-07 à 2025-12), 1 an ; prix décalé, achats ratés ; masque d'achat et préférence BTC/ETH au choix
import sys,os;sys.path.insert(0,'../r33');from ha import *;import ha
HERE='../r35/';WS=pd.date_range('2020-07-01','2025-12-01',freq='MS');WY=np.array([w.year for w in WS]);RUNS=[(o,p,s) for o in(-1.,-.5,0.,.5,1.) for p in(0.,.3) for s in(0,)];G={}
@nb.njit
def s6(O,H,L,C,Zt,Zl,Zh,ok,lk,pen,pm,seed):
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;P=0.;s0=-1;v=0;st=0;no=-1;mx=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:tot+=max(t,O[q,k])/f*F2-1;v+=1;mx=max(mx,k-kl);q=-1;s0=-1
            else:st+=1
        if q<0:
            if lk[k]:
                b=-1;bd=9.
                for s in range(2):
                    z=Zt[s,k]
                    if ok[s,k] and z==z:
                        x=1-z/O[s,k]
                        if s==1:x+=pen[k]
                        if x<bd:bd=x;b=s
                keep=False
                if s0>=0 and ok[s0,k]:lo=Zl[s0,k];hi=Zh[s0,k];keep=lo==lo and P<=lo and (hi!=hi or P>=hi) and O[s0,k]>Zt[s0,k]
                if not keep:
                    s0=b
                    if b>=0:P=Zt[b,k]
            if s0>=0 and L[s0,k]<=P and k>no:
                if np.random.random()<pm:no=k+576;s0=-1
                else:q=s0;f=min(P,O[s0,k]);kl=k
    if q>=0:mx=max(mx,n-kl)
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,st/n,mx/288
def ini7():
    ini6();T5,O,H,L,C,Z,hr,ag,bu=n1.D;G['ZX']=MM.ZX;G['bu']=bu;G['age']={w:np.stack([n1.lowage(L[q],12*w) for q in(0,1)]) for w in(48,72,120,168,240,336)}
    G['MA']={}
    for m in(50,100,200):
        r=[]
        for s in('BTC','ETH'):d=pd.read_pickle(f'../r29/cb-{s}.pkl');c=pd.Series(d.c.values,index=d.t.values+86400);x=c/c.rolling(m).mean();j=np.searchsorted(x.index.values,T5,'right')-1;r.append(x.values[j])
        G['MA'][m]=np.stack(r)
    G['zero']=np.zeros(len(T5));hs=np.zeros(24,np.bool_);hs[[8,12,16,20,0]]=1;G['lk']=[looks(T5,hr,hs,s,.15) for s in range(3)];G['base']=(ag|bu)
def run(ok,pen=None,tb=81,te=83,kl=-4,kh=4,runs=RUNS):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;cl=lambda v:max(0,min(18,v));pen=G['zero'] if pen is None else pen;R=[]
    for o,p,s in runs:
        pk=lambda x:np.stack([G['ZX'][0,cl(tb-74+x)],G['ZX'][1,cl(te-74+x)]])*np.float32(1+o/100);z0,z1,z2=pk(0),pk(kl),pk(kh);lk=G['lk'][s];r=[]
        for w in WS:
            i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s6(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],pen[i:j],p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)   # runs, départs, 4
def table(names,X,base=0,top=99,srt=True):
    g=100*X[...,0].mean(1)/12;b=g[base];rows=[]
    for i,nm in enumerate(names):
        d=g[i]-b;rows.append((g[i].mean(),nm,g[i][WY<2023].mean(),g[i][WY>=2023].mean(),np.sort(g[i])[:7].mean(),(d>.01).mean()*100,(d<-.01).mean()*100,X[i][...,1].mean(),100*X[i][...,2].mean(),X[i][...,3].mean(),' '.join(f'{d[WY==y].mean():+.2f}' for y in range(2020,2026))))
    if srt:rows=[rows[base]]+sorted([r for k,r in enumerate(rows) if k!=base],key=lambda r:-r[0])[:top]
    for r in rows:print(f'{r[1]:46s} {r[0]:+.2f} | 20-22 {r[2]:+.2f} | 23-25 {r[3]:+.2f} | 7 pires {r[4]:+.2f} | mieux {r[5]:3.0f} % moins bien {r[6]:3.0f} % | ventes {r[7]:.0f} placé {r[8]:.0f} % attente max {r[9]:.0f} j | par an {r[10]}')
    A,B=g[:,WY<2023].mean(1),g[:,WY>=2023].mean(1);i=A.argmax();j=B.argmax();n=len(names)
    print(f'choisi sur 20-22 : {names[i]} → 23-25 {B[i]:+.2f} contre {B[base]:+.2f} (rang {1+(B>B[i]).sum()}/{n}) || choisi sur 23-25 : {names[j]} → 20-22 {A[j]:+.2f} contre {A[base]:+.2f} (rang {1+(A>A[j]).sum()}/{n})')
