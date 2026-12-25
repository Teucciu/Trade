# filtre « couteau qui tombe » : âge du plus bas (fenêtre w), voisins, combinaisons, seuils ; compte continu par année ; témoins = le même filtre décalé dans le temps
import s2;from s2 import *;from s4 import path
def low_age(T5,w):
    o=[]
    for s in('BTC','ETH'):
        h=h1(s);t=h['t']+3600;ll=h['l'];n=len(ll);v=np.lib.stride_tricks.sliding_window_view(ll,w);a=np.full(n,np.nan);a[w-1:]=w-1-(w-1-np.argmin(v[:,::-1],1));j=np.searchsorted(t,T5,'right')-1;o.append(a[j])
    return np.array(o)
@nb.njit
def simf(a,b,O,H,L,C,Z,ok,g,N,miss,day):
    R=np.zeros((N,4));cv=np.zeros((b-a)//288+1)
    for p_ in range(N):
        np.random.seed(1000+p_);q=-1;f=0.;kl=0;bl=0;G=0.;n=0;st=0
        for k in range(a,b):
            if q>=0 and k>kl:
                t=f*(1+g)/F2
                if H[q,k]>=t:G+=max(t,O[q,k])/f*F2-1;n+=1;q=-1
                else:st+=k-kl>8640
            if q<0 and k>=bl:
                for s in range(2):
                    z=Z[s,k]
                    if z==z and L[s,k]<=z and ok[s,k]:
                        if np.random.random()<miss:bl=k+72
                        else:q=s;f=min(z,O[s,k]);kl=k
                        break
            if day and (k-a)%288==287:cv[(k-a)//288]+=(G+(C[q,k]/f*F2-1 if q>=0 else 0.))/N
        R[p_]=np.array([G+(C[q,b-1]/f*F2-1 if q>=0 else 0.),G,n,st/(b-a)])
    return R,cv[:(b-a)//288]
def init3():
    init();T5=s2.D[0];s2.A={w:low_age(T5,w) for w in(24,48,72,120,168)}
def okm(c):
    T5,F=s2.D[0],s2.D[6];o=np.ones((2,len(T5)),bool)
    if c.get('w'):o&=s2.A[c['w']]>=c['a']
    if c.get('reg'):o&=F[c['reg']]
    if c.get('ou'):o|=F[c['ou']]
    if c.get('shift'):o=np.roll(o,c['shift']*2016,1)
    return o
def job(c):
    T5,O,H,L,C,Z=s2.D[:6];ok=okm(c);z=Z[c.get('th',80.)];v=np.array([simf(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,z,ok,.02,8,.25,False)[0].mean(0) for w in W]);x=5000*v[:,0]
    r,cv=simf(0,len(T5),O,H,L,C,z,ok,.02,16,.25,True);y=pd.date_range('2020-07-01',periods=len(cv)).year.values;p=np.diff(cv*5000,prepend=0);touch=np.nansum((L<=z)&~ok)/max(1,np.nansum(L<=z))
    return c,(x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),v[:,2].mean(),100*v[:,3].mean(),100*touch),[p[y==q].sum() for q in range(2020,2027)]
f=lambda r,y:f'{r[0]:+6.0f} || {r[1]:+6.0f} | 7 pires {r[2]:+6.0f} | ventes {r[3]:3.0f} | bloqué {r[4]:2.0f} % | refusé {r[5]:2.0f} % | '+' '.join(f'{v:+6.0f}' for v in y)+f' = {sum(y)/6.45:+.0f}/an'
if __name__=='__main__':
    cf=[{}]+[dict(w=w,a=a) for w,as_ in((24,(3,6,12,18)),(48,(6,12,18,24,36)),(72,(6,12,18,21,24,27,30,36,48)),(120,(12,24,36,48)),(168,(12,24,48,72))) for a in as_]+[dict(w=72,a=24,ou='mom28'),dict(w=72,a=24,reg='mom28'),dict(w=72,a=24,ou='mm20')]+[dict(w=72,a=24,th=t) for t in(75.,78.,82.,84.)]
    sh=[dict(w=72,a=24,shift=int(s)) for s in np.random.default_rng(2).integers(4,330,40)]
    with ProcessPoolExecutor(4,initializer=init3) as e:R=list(e.map(job,cf+sh))
    for c,r,y in R[:len(cf)]:print((' '.join(f'{k}={v}' for k,v in c.items()) or 'app').ljust(24),f(r,y))
    t=[(r,y) for c,r,y in R[len(cf):]];b=next((r,y) for c,r,y in R if c==dict(w=72,a=24));a=R[0]
    for n,g in(('2020-22',lambda r,y:r[0]),('2024-26',lambda r,y:r[1]),('7 pires',lambda r,y:r[2]),('compte continu par an',lambda r,y:sum(y)/6.45)):q=np.array([g(*x) for x in t]);print(f'témoins décalés, {n:22s}: vrai {g(*b):+.0f}, app {g(a[1],a[2]):+.0f}, témoins {np.median(q):+.0f} (de {q.min():+.0f} à {q.max():+.0f}), rang {1+(q>g(*b)).sum()} sur {len(q)+1}')
