# Variables 5 min (connues à l'ouverture de la bougie i) et premier passage des niveaux
import numpy as np,pandas as pd,numba as nb,warnings;warnings.filterwarnings('ignore')
LV=np.array([.25,.5,.75,1,1.5,2,2.5,3,4,5,6,8.]);T=864
def load(s): a=np.fromfile(f'data/{s}USDT5m.bin').reshape(-1,8);return dict(zip(('t','o','h','l','c','v','tb','nt'),a.T.copy()))
@nb.njit(parallel=True,cache=True)
def hits(o,h,l,ix,lv,T):
    m=len(ix);k=len(lv);U=np.full((m,k),32000,np.int32);D=np.full((m,k),32000,np.int32);n=len(o)
    for a in nb.prange(m):
        i=ix[a];p=o[i];u=0;d=0
        for j in range(i,min(n,i+T)):
            while u<k and h[j]>=p*(1+lv[u]/100): U[a,u]=j-i;u+=1
            while d<k and l[j]<=p*(1-lv[d]/100): D[a,d]=j-i;d+=1
            if u==k and d==k: break
    return U,D
@nb.njit(cache=True)
def pivots(h,l,w):
    # sommets / creux confirmés w bougies après ; renvoie, à chaque i, distance (%) au sommet confirmé le plus proche au-dessus et au creux le plus proche en dessous (30 derniers)
    n=len(h);A=np.full(n,np.nan);B=np.full(n,np.nan);ph=np.zeros(30);pl=np.zeros(30);a=0;b=0
    for i in range(2*w+1,n):
        j=i-w-1;hh=True;ll=True   # bougies jusqu'à i-1 connues
        for q in range(j-w,j+w+1):
            if h[q]>h[j]: hh=False
            if l[q]<l[j]: ll=False
        if hh: ph[a%30]=h[j];a+=1
        if ll: pl[b%30]=l[j];b+=1
        A[i]=0;B[i]=0
        yield_=0
    return A,B
@nb.njit(cache=True)
def sr(h,l,o,w,K):
    n=len(h);up=np.full(n,20.);dn=np.full(n,20.);cu=np.zeros(n);cd=np.zeros(n);ph=np.zeros(K);pl=np.zeros(K);a=0;b=0
    for i in range(2*w+1,n):
        j=i-w-1;hh=True;ll=True
        for q in range(j-w,j+w+1):
            if h[q]>h[j]: hh=False
            if l[q]<l[j]: ll=False
        if hh: ph[a%K]=h[j];a+=1
        if ll: pl[b%K]=l[j];b+=1
        p=o[i]
        for z in range(K):
            for L in (ph[z],pl[z]):
                if L<=0: continue
                d=(L/p-1)*100
                if d>0:
                    if d<up[i]: up[i]=d
                    if d<2: cu[i]+=1
                else:
                    if -d<dn[i]: dn[i]=-d
                    if -d<2: cd[i]+=1
    return up,dn,cu,cd
@nb.njit(cache=True)
def vprof(c,v,o,W,step):
    # part du volume des W dernières bougies échangée entre 0 et 2 % au-dessus / en dessous, et distance au POC (tranches de 0,25 %)
    n=len(c);A=np.full(n,np.nan);B=np.full(n,np.nan);P=np.full(n,np.nan);H=np.zeros(6000);tot=0.;key=np.zeros(n,np.int64)
    for i in range(n): key[i]=int(np.log(c[i])/.0025)
    k0=key.min()
    for i in range(n):
        if i>=W and i%step==0:
            x=int(np.log(o[i])/.0025)-k0;P[i]=(H.argmax()-x)*.25;A[i]=H[x+1:x+9].sum()/tot;B[i]=H[max(0,x-8):x].sum()/tot
        H[key[i]-k0]+=v[i];tot+=v[i]
        if i>=W: H[key[i-W]-k0]-=v[i-W];tot-=v[i-W]
    return A,B,P
def feats(s,D):
    d=D[s];b=D['ETH' if s=='BTC' else 'BTC'];S=pd.Series;o,h,l,c,v,tb,nt=[S(d[k]) for k in('o','h','l','c','v','tb','nt')];r=np.log(c).diff();F={}
    e2=lambda w:np.sqrt((r**2).rolling(w).mean()*12)*100   # vol horaire en %
    sg=e2(288).clip(lower=.05);F['sg']=np.log(sg);F['v1']=np.log(e2(12).clip(lower=.02)/sg);F['v6']=np.log(e2(72)/sg);F['v7d']=np.log(e2(2016)/sg);F['v30']=np.log(e2(8640)/sg)
    N={5:1,15:3,30:6,60:12,120:24,240:48,720:144,1440:288,4320:864,10080:2016,43200:8640}
    for m,k in N.items(): F[f'r{m}']=np.log(c/c.shift(k))*100/(sg*np.sqrt(k/12))
    dl=2*tb-v
    for m in(5,15,60,240,1440,4320): k=N[m];F[f'im{m}']=dl.rolling(k).sum()/v.rolling(k).sum().clip(lower=1e-9)
    vb=v.rolling(2016).mean()
    for m in(5,60,240,1440): F[f'vr{m}']=np.log((v.rolling(N[m]).mean()/vb).clip(lower=.01))
    F['ntr']=np.log((v.rolling(12).sum()/nt.rolling(12).sum())/(v.rolling(2016).sum()/nt.rolling(2016).sum()));F['div60']=F['im60']*5-F['r60'];F['div240']=F['im240']*5-F['r240']
    F['up5']=((c-l)/(h-l).replace(0,np.nan)).fillna(.5).rolling(12).mean()
    for nm,k in(('6h',72),('24h',288),('3d',864),('7d',2016),('30d',8640)):
        H=h.rolling(k).max();L=l.rolling(k).min();F[f'hi{nm}']=np.log(H/c)*100/sg;F[f'lo{nm}']=np.log(c/L)*100/sg;F[f'po{nm}']=(c-L)/(H-L)
        if nm in('24h','3d','7d'):
            ih=h.rolling(k).apply(lambda x:x.argmax(),raw=True,engine='numba');il=l.rolling(k).apply(lambda x:x.argmin(),raw=True,engine='numba');upw=(il<ih)
            q=np.where(upw,(H-c)/(H-L),(c-L)/(H-L));F[f'fq{nm}']=q;F[f'fd{nm}']=upw*1.   # retracement du dernier mouvement
            for tag,LV_ in(('fib',(.382,.5,.618,.786)),('pla',(.33,.44,.56,.70))): F[f'{tag}{nm}']=np.abs(np.subtract.outer(q,LV_)).min(1)*np.log(H/L)*100/sg
    for nm,k in(('24h',288),('7d',2016)): F[f'vw{nm}']=np.log(c/((c*v).rolling(k).sum()/v.rolling(k).sum()))*100/sg
    d1=c.shift(0);
    for dd in(20,50,200): F[f'ma{dd}']=np.log(c/c.rolling(dd*288,min_periods=dd*144).mean())*100/sg/5
    F={k:S(np.asarray(x,float)).shift(1) for k,x in F.items()}
    bc=np.log(S(b['c'],index=b['t'])).reindex(d['t']).ffill().values;bs=sg.shift(1).values
    for m in(5,15,60,240,1440): k=N[m];F[f'x{m}']=S(bc-np.roll(bc,k)).shift(1)*100/(bs*np.sqrt(k/12))
    bi=S(2*b['tb']-b['v'],index=b['t']).reindex(d['t']).fillna(0).reset_index(drop=True);bv=S(b['v'],index=b['t']).reindex(d['t']).fillna(0).reset_index(drop=True)
    for m in(15,60): k=N[m];F[f'xi{m}']=(bi.rolling(k).sum()/bv.rolling(k).sum().clip(lower=1e-9)).shift(1)
    for w,nm in((12,'a'),(96,'b')):
        u,dn,cu,cd=sr(d['h'],d['l'],d['o'],w,40);F['su'+nm]=S(u)/bs;F['sd'+nm]=S(dn)/bs;F['cu'+nm]=S(cu);F['cd'+nm]=S(cd)
    A,B,P=vprof(d['c'],d['v'],d['o'],2016,6);F['va']=S(A);F['vb']=S(B);F['poc']=S(P)/bs
    hr=(d['t']//3600)%24+(d['t']%3600)/3600;F['hs']=S(np.sin(hr*np.pi/12));F['hc']=S(np.cos(hr*np.pi/12));F['we']=S(((d['t']//86400+4)%7).astype(int)).isin([0,6])*1.;F['eth']=S(np.full(len(o),1.*(s=='ETH')))
    return pd.DataFrame(F).replace([np.inf,-np.inf],np.nan).astype(np.float32),np.exp(F['sg'].values)
if __name__=='__main__':
    import pickle;D={s:load(s) for s in('BTC','ETH')};R={}
    for s in D:
        F,sg=feats(s,D);n=len(F);ix=np.arange(60000//6*6,n,6);U,Dn=hits(D[s]['o'],D[s]['h'],D[s]['l'],ix,LV,T);R[s]=dict(F=F.iloc[ix].reset_index(drop=True),ix=ix,U=U,D=Dn,t=D[s]['t'][ix],sg=sg[ix],last=n-ix);print(s,n,len(ix),F.shape,F.iloc[ix].isna().mean().sort_values().tail(3).to_dict(),flush=True)
    pickle.dump(R,open('data/f.pkl','wb'))
